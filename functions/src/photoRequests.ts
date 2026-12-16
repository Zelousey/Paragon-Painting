import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { createHash, randomBytes } from 'node:crypto';
import { db, bucket, FieldValue } from './admin';
import { takeDailyQuota } from './rateLimit';
import { dashboardLink, notify, sendTo } from './mail';
import { MAX_PHOTOS, MAX_PHOTO_MB, PHOTO_TYPES } from '../../shared/estimateValidation';

// Photos after the estimate (owner's brief 2026-12-16, "Remind Me Later"): every request gets a private
// link for adding photos later. Customers who skipped photos get reminders, at most `maxReminders`,
// every `everyDays` days, until they send photos or stop them. Texts need an SMS provider, which isn't
// set up: text-reminder requests are recorded (with consent) and reminded by email meanwhile, and the
// dashboard says so.

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export type PhotoReminderSettings = { enabled: boolean; everyDays: number; maxReminders: number };
export const DEFAULT_PHOTO_REMINDERS: PhotoReminderSettings = { enabled: true, everyDays: 2, maxReminders: 3 };

export async function reminderSettings(): Promise<PhotoReminderSettings> {
  const d = (await db.doc('settings/photoReminders').get()).data() ?? {};
  const n = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : dflt);
  return {
    enabled: typeof d.enabled === 'boolean' ? d.enabled : DEFAULT_PHOTO_REMINDERS.enabled,
    everyDays: n(d.everyDays, 1, 14, DEFAULT_PHOTO_REMINDERS.everyDays),
    maxReminders: n(d.maxReminders, 0, 5, DEFAULT_PHOTO_REMINDERS.maxReminders),
  };
}

/** A new private key for a request's photo link: the link carries the key, the request keeps its hash. */
export function newPhotoKey() {
  const key = randomBytes(24).toString('hex');
  return { key, hash: sha(key) };
}
export const photoLink = (id: string, key: string, stop = false) => dashboardLink(`/estimate/photos?id=${id}&k=${key}${stop ? '&stop=1' : ''}`);

export function reminderText(first: string, ref: string, id: string, key: string, n: number) {
  return [
    `Hi ${first || 'there'},`,
    '',
    n === 0
      ? `Thanks for your estimate request (${ref}). When you have a minute, please send a few photos of the project: they help us give you an accurate price.`
      : `A quick reminder about your Paragon Painting estimate (${ref}): photos of the project help us give you an accurate price.`,
    '',
    `Add photos here (no sign-in needed): ${photoLink(id, key)}`,
    '',
    'One wide shot of each wall or side of the house, plus close-ups of any damage, is perfect.',
    '',
    `Don't want reminders? ${photoLink(id, key, true)}`,
    '',
    'Paragon Painting · (774) 452-5245',
  ].join('\n');
}

/** The scheduled reminder pass: emails the customer an upload link. Returns whether an email went out. */
async function sendReminder(id: string, data: FirebaseFirestore.DocumentData, key: string | null): Promise<boolean> {
  const cust = data.customerId ? (await db.doc(`customers/${data.customerId}`).get()).data() : undefined;
  const email = (cust?.email as string | undefined) ?? '';
  if (!email || !key) return false;
  const first = String(data.customerName ?? '').split(' ')[0];
  return sendTo(email, `Photos for your Paragon Painting estimate (${data.ref})`, reminderText(first, data.ref, id, key, data.photoRequest?.sent ?? 0));
}

// The request (which staff can read) keeps only the key's hash. The key itself, which reminders need
// for their link, is kept on a server-only document (photoKeys/{requestId}) that no browser can read.
export async function storeReminderKey(id: string, key: string) {
  await db.doc(`photoKeys/${id}`).set({ key, createdAt: FieldValue.serverTimestamp() });
}

/** One reminder pass: emails every customer whose next reminder is due. */
export async function reminderPass() {
  const s = await reminderSettings();
  if (!s.enabled) return 0;
  const now = Date.now();
  let sent = 0;
  const snap = await db.collection('estimateRequests').where('photoStatus', '==', 'awaiting').limit(200).get();
  for (const d of snap.docs) {
    const pr = d.get('photoRequest') as { stopped?: boolean; sent?: number; lastAt?: unknown; nextAt?: { toMillis(): number } } | undefined;
    if (!pr || pr.stopped) continue;
    if ((pr.sent ?? 0) >= s.maxReminders) { await d.ref.update({ 'photoRequest.stopped': true, 'photoRequest.stoppedBy': 'limit' }); continue; }
    if (pr.nextAt && pr.nextAt.toMillis() > now) continue;
    const key = (await db.doc(`photoKeys/${d.id}`).get()).get('key') as string | undefined;
    const ok = await sendReminder(d.id, d.data(), key ?? null).catch((e) => { logger.warn('photo reminder failed', { id: d.id, e: String(e) }); return false; });
    if (ok) sent++;
    await d.ref.update({
      'photoRequest.sent': FieldValue.increment(ok ? 1 : 0),
      'photoRequest.lastAt': ok ? FieldValue.serverTimestamp() : pr.lastAt ?? null,
      'photoRequest.lastError': ok ? null : 'Email not sent (mailbox not set up, or no email)',
      'photoRequest.nextAt': new Date(now + s.everyDays * 86400000),
    });
  }
  return sent;
}

// Reminders run when an owner or office user opens the dashboard (Today), at most every 20 hours.
// A Cloud Scheduler job would need permissions the deploy account doesn't have (2026-12-16).
export const runPhotoReminders = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 1, timeoutSeconds: 120 }, async (req) => {
  const role = String(req.auth?.token.role ?? '');
  const provider = (req.auth?.token.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
  if (!['owner', 'admin', 'estimator'].includes(role) || provider !== 'password') throw new HttpsError('permission-denied', 'Office staff only.');
  const lock = db.doc('system/photoReminders');
  const due = await db.runTransaction(async (tx) => {
    const last = ((await tx.get(lock)).get('lastRunAt') as { toMillis(): number } | undefined)?.toMillis() ?? 0;
    if (Date.now() - last < 20 * 3600000 && req.data?.force !== true) return false;
    tx.set(lock, { lastRunAt: FieldValue.serverTimestamp() }, { merge: true });
    return true;
  });
  return { ran: due, sent: due ? await reminderPass() : 0 };
});

async function requestByKey(id: unknown, key: unknown) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9]{10,40}$/.test(id) || typeof key !== 'string' || !/^[0-9a-f]{48}$/.test(key)) {
    throw new HttpsError('invalid-argument', 'This link is not complete. Please use the link from your email, or call us.');
  }
  const snap = await db.doc(`estimateRequests/${id}`).get();
  if (!snap.exists || snap.get('photoKeyHash') !== sha(key)) throw new HttpsError('permission-denied', 'This link doesn’t work any more. Please call us at (774) 452-5245.');
  return snap;
}

/**
 * The upload-later page: `info` (what to show), `stop` (no more reminders). Staff (office) can also
 * `stop` or `resume` reminders from the dashboard, without a key.
 */
export const photoRequestAction = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 3 }, async (req) => {
  const action = String(req.data?.action ?? '');
  const role = String(req.auth?.token.role ?? '');
  const provider = (req.auth?.token.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
  const office = ['owner', 'admin', 'estimator'].includes(role) && provider !== 'anonymous' && provider !== 'custom';
  if (office && (action === 'stop' || action === 'resume') && !req.data?.key) {
    const id = String(req.data?.id ?? '');
    if (!/^[A-Za-z0-9]{10,40}$/.test(id)) throw new HttpsError('invalid-argument', 'Missing request.');
    await db.doc(`estimateRequests/${id}`).update({ 'photoRequest.stopped': action === 'stop', 'photoRequest.stoppedBy': action === 'stop' ? 'staff' : null, ...(action === 'resume' ? { 'photoRequest.nextAt': new Date() } : {}) });
    return { ok: true };
  }
  const snap = await requestByKey(req.data?.id, req.data?.key);
  if (action === 'stop') {
    await snap.ref.update({ 'photoRequest.stopped': true, 'photoRequest.stoppedBy': 'customer' });
    return { ok: true };
  }
  if (action === 'info') {
    return { ref: snap.get('ref'), firstName: String(snap.get('customerName') ?? '').split(' ')[0], photoCount: snap.get('photoCount') ?? 0, max: MAX_PHOTOS, stopped: !!snap.get('photoRequest.stopped') };
  }
  throw new HttpsError('invalid-argument', 'Unknown action.');
});

/** Photos sent later, from the private link: moved next to the request's other photos. */
export const addEstimatePhotos = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 3, timeoutSeconds: 120, memory: '512MiB' }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Please reload the page and try again.');
  const draftId = typeof req.data?.draftId === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(req.data.draftId) ? req.data.draftId : '';
  if (!draftId) throw new HttpsError('invalid-argument', 'Missing upload.');
  const snap = await requestByKey(req.data?.id, req.data?.key);
  try { await takeDailyQuota('photos-later', [snap.id], 10); } catch { throw new HttpsError('resource-exhausted', 'That’s a lot of uploads today. Please call us.'); }
  const [files] = await bucket().getFiles({ prefix: `estimate-uploads/${uid}/${draftId}/` });
  const have = (snap.get('photoCount') as number | undefined) ?? 0;
  const ok = files
    .filter((f) => PHOTO_TYPES.includes(String(f.metadata.contentType)) && Number(f.metadata.size) <= MAX_PHOTO_MB * 1024 * 1024)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .slice(0, Math.max(0, MAX_PHOTOS - have));
  if (!ok.length) throw new HttpsError('failed-precondition', have >= MAX_PHOTOS ? `We already have ${MAX_PHOTOS} photos. Thank you!` : 'Your photos did not arrive. Please add them again.');
  const stored = [];
  for (const [i, f] of ok.entries()) {
    const base = f.name.split('/').pop()!.replace(/^[0-9]{1,2}-/, '');
    const dest = `estimates/${snap.id}/originals/${String(have + i + 1).padStart(2, '0')}-later-${base}`;
    await f.copy(bucket().file(dest));
    stored.push({ path: dest, contentType: f.metadata.contentType ?? null, size: Number(f.metadata.size), md5: f.metadata.md5Hash ?? null, uploadedAt: f.metadata.timeCreated ?? null, later: true });
  }
  await snap.ref.update({
    photos: FieldValue.arrayUnion(...stored),
    photoCount: have + stored.length,
    photoStatus: 'received',
    'photoRequest.stopped': true,
    'photoRequest.stoppedBy': 'photos received',
    statusHistory: FieldValue.arrayUnion({ to: `photos-added:${stored.length}`, at: new Date().toISOString(), by: 'customer' }),
  });
  await Promise.all(files.map((f) => f.delete({ ignoreNotFound: true }).catch(() => undefined)));
  await notify(`${snap.get('ref')}: ${stored.length} new photo${stored.length === 1 ? '' : 's'} from ${snap.get('customerName')}`,
    `${snap.get('customerName')} added ${stored.length} photo${stored.length === 1 ? '' : 's'} to ${snap.get('ref')}.\n\n${dashboardLink(`/admin/lead?id=${snap.id}`)}`);
  return { added: stored.length, total: have + stored.length };
});
