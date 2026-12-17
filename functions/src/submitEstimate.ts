import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineBoolean } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { db, bucket, FieldValue } from './admin';
import { addAudit } from './audit';
import { takeDailyQuota } from './rateLimit';
import { validateEstimate, MAX_PHOTOS, MAX_PHOTO_MB, PHOTO_TYPES, SMS_CONSENT_TEXT_V1, PHOTO_REMINDER_SMS_TEXT_V1, type EstimateSubmission } from '../../shared/estimateValidation';
import { estimatePrice, mergePricing, type PreliminaryEstimate } from '../../shared/pricing';
import { branchTitles } from '../../shared/estimateQuestions';
import { recommendations } from '../../shared/recommend';
import { cleanPriority, priorityOffered } from '../../shared/priority';
import { townBySlug } from '../../shared/towns';
import { dashboardLink, notify, sendTo } from './mail';
import { newPhotoKey, photoLink, reminderSettings, reminderText, storeReminderKey } from './photoRequests';

const STAFF = ['owner', 'admin', 'estimator', 'crew'];
const money = (n: number) => `$${n.toLocaleString('en-US')}`;
export const rangeText = (e: PreliminaryEstimate) => (e.priced ? `${money(e.low)} – ${money(e.high)}` : 'priced after a visit');

/** The owner's saved pricing (dashboard → Pricing) on top of the defaults. */
export async function pricing() {
  return mergePricing((await db.doc('settings/pricing').get()).get('config'));
}

/** Priority as the owner set it (Settings → Priority service): whether it's offered now, and its %. */
export async function priorityNow() {
  const [p, a] = await Promise.all([db.doc('settings/priority').get(), db.doc('settings/availability').get()]);
  const settings = cleanPriority(p.data());
  return { offered: priorityOffered(settings, a.get('status') as string | undefined), pct: settings.pct };
}

type Mail = { subject: string; text: string };

/** The email to the office about a new request. */
function ownerMail(s: EstimateSubmission, ref: string, estimate: PreliminaryEstimate, photoCount: number, link: string): Mail {
  const types = s.projectTypes.map((t) => branchTitles[t]).join(', ');
  const town = townBySlug(s.contact.town)?.name ?? 'other town';
  const phone = s.contact.phone.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3');
  const later = s.photosLater ? ` (customer will send them later: reminders by ${s.photosLater.channel === 'sms' ? 'text (texting isn’t set up yet, so by email meanwhile)' : 'email'})` : '';
  return {
    subject: `New estimate request ${ref}: ${types}, ${town}`,
    text: [
      `New estimate request ${ref}`,
      '',
      `Customer: ${s.contact.name}`,
      `Phone: ${phone}`,
      `Email: ${s.contact.email}`,
      `Prefers: ${s.contact.contactPref}`,
      `Address: ${s.contact.address}, ${town}`,
      `Project: ${types}`,
      `When: ${s.contact.timeline}${s.priority ? ' (priority requested)' : ''}`,
      `Photos: ${photoCount}${later}`,
      `Preliminary estimate shown to the customer: ${rangeText(estimate)}`,
      ...(estimate.needsVisit.length ? [`Needs a visit: ${estimate.needsVisit.join(' ')}`] : []),
      ...recommendations(s.projectTypes, s.answers).map((r) => `Recommended for ${r.area.toLowerCase()}: ${r.product}`),
      ...(s.notes ? ['', `Notes: ${s.notes}`] : []),
      '',
      `Open it on the dashboard: ${link}`,
    ].join('\n'),
  };
}

/** The customer's confirmation. When they chose "Remind me later" it also asks for the photos. */
function customerMail(s: EstimateSubmission, ref: string, estimate: PreliminaryEstimate, upload: string, stop: string): Mail {
  const first = s.contact.name.split(' ')[0];
  return {
    subject: `Your Paragon Painting estimate request (${ref})`,
    text: [
      `Hi ${first},`,
      '',
      `Thanks for your estimate request. Your reference number is ${ref}.`,
      '',
      estimate.priced ? `Your preliminary estimate: ${rangeText(estimate)}. This is an initial estimate, not a final price: it can change after we review your photos, the condition of the surfaces and the full scope of work.` : 'We’ll price this after reviewing your project.',
      ...(estimate.needsVisit.length ? ['', estimate.needsVisit.join(' ')] : []),
      '',
      `Next: someone from our team will review your project and get back to you by ${s.contact.contactPref.toLowerCase()}, usually within two business days.`,
      '',
      s.photosLater
        ? `When you have a minute, please send a few photos of the project. They help us give you an accurate price: ${upload}\n(Don’t want reminders? ${stop})`
        : `Want to add more photos? ${upload}`,
      '',
      'Paragon Painting · (774) 452-5245 · paragonpainting@yahoo.com',
    ].join('\n'),
  };
}

// Turn on once App Check (reCAPTCHA) is set up for the real site (docs/FIREBASE_SETUP.md).
const ENFORCE_APP_CHECK = defineBoolean('ENFORCE_APP_CHECK', { default: false });

export const SCHEMA_VERSION = 1;

/**
 * The website calls this once the visitor presses "Send my request". The visitor is signed in
 * anonymously and has already uploaded photos to estimate-uploads/{uid}/{draftId}/.
 * Everything the browser sent is validated again here; photos are checked from Storage
 * itself (not from what the browser says), then copied to a server-only folder.
 */
export const submitEstimate = onCall(
  { region: 'us-east1', invoker: 'public', enforceAppCheck: ENFORCE_APP_CHECK, maxInstances: 5, timeoutSeconds: 120, memory: '512MiB' },
  async (req) => {
    const uid = req.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Please reload the page and try again.');

    const v = validateEstimate(req.data);
    if (!v.ok) throw new HttpsError('invalid-argument', v.errors.join(' '));
    const s = v.value;
    // Never trust the browser: priority counts only when the owner offers it, at the owner's %.
    const [cfg, pr] = await Promise.all([pricing(), priorityNow()]);
    s.priority = s.priority && pr.offered;
    cfg.priorityPct = pr.pct;
    const estimate = estimatePrice(s.projectTypes, s.answers, s.priority, cfg);

    // Staff sandbox: a test submission is stored apart from real leads, creates no customer,
    // sends no email and uses no daily limit. Only signed-in staff may send one.
    if (s.test) {
      const provider = (req.auth?.token.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
      if (provider === 'anonymous' || !STAFF.includes(String(req.auth?.token.role ?? ''))) throw new HttpsError('permission-denied', 'Test mode is for signed-in staff only.');
      const [drafts] = await bucket().getFiles({ prefix: `estimate-uploads/${uid}/${s.draftId}/` });
      const doc = db.collection('testEstimates').doc();
      const testRef = `TEST-${doc.id.slice(0, 6).toUpperCase()}`;
      await doc.set({
        ref: testRef, test: true, projectTypes: s.projectTypes, built: s.built, answers: s.answers, notes: s.notes,
        priority: s.priority, timeline: s.contact.timeline, townSlug: s.contact.town, contactName: s.contact.name, photoCount: drafts.length,
        photosLater: s.photosLater, estimate, createdBy: uid, createdAt: FieldValue.serverTimestamp(),
      });
      // The test's photos aren't kept.
      await Promise.all(drafts.map((f) => f.delete({ ignoreNotFound: true }).catch(() => undefined)));
      // Nothing is sent in test mode: the emails are shown on the result screen instead.
      const demo = '(the customer’s private link)';
      const rs = await reminderSettings();
      const preview = [
        { to: 'Office (notification list)', ...ownerMail(s, testRef, estimate, drafts.length, dashboardLink('/admin/estimates')) },
        { to: `Customer (${s.contact.email})`, ...customerMail(s, testRef, estimate, demo, demo) },
        ...(s.photosLater && rs.enabled && rs.maxReminders > 0
          ? [{ to: `Customer, photo reminder (every ${rs.everyDays} day${rs.everyDays === 1 ? '' : 's'}, up to ${rs.maxReminders})${s.photosLater.channel === 'sms' ? ' – by email until texting is set up' : ''}`, subject: `Photos for your Paragon Painting estimate (${testRef})`, text: reminderText(s.contact.name.split(' ')[0], testRef, 'ID', 'KEY', 1).replace(/https?:\S+/g, demo) }]
          : []),
      ];
      return { ref: testRef, id: doc.id, estimate, test: true, preview };
    }

    await takeDailyQuota('estimate', [`uid:${uid}`, `phone:${s.contact.phone}`, `email:${s.contact.email}`], 3);

    // Photos: read what is actually in the visitor's draft folder.
    const prefix = `estimate-uploads/${uid}/${s.draftId}/`;
    const [files] = await bucket().getFiles({ prefix });
    const photos = files
      .filter((f) => PHOTO_TYPES.includes(String(f.metadata.contentType)) && Number(f.metadata.size) <= MAX_PHOTO_MB * 1024 * 1024)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .slice(0, MAX_PHOTOS);
    const onlyCommercial = s.projectTypes.every((t) => t === 'commercial');
    if (!photos.length && !onlyCommercial && !s.photosLater) throw new HttpsError('failed-precondition', 'Your photos did not arrive. Please add them again.');

    // Reference number EST-<year>-<0001>, counted per year.
    const year = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(0, 4);
    const counterRef = db.collection('counters').doc(`estimateRequests-${year}`);
    const n = await db.runTransaction(async (tx) => {
      const c = ((await tx.get(counterRef)).get('next') as number | undefined) ?? 1;
      tx.set(counterRef, { next: c + 1 });
      return c;
    });
    const ref = `EST-${year}-${String(n).padStart(4, '0')}`;
    const requestRef = db.collection('estimateRequests').doc();

    // Copy originals to the server-only folder (never overwritten), then remove the uploads.
    const stored = [];
    for (const [i, f] of photos.entries()) {
      const base = f.name.split('/').pop()!;
      const dest = `estimates/${requestRef.id}/originals/${String(i + 1).padStart(2, '0')}-${base.replace(/^[0-9]{1,2}-/, '')}`;
      await f.copy(bucket().file(dest));
      stored.push({ path: dest, contentType: f.metadata.contentType ?? null, size: Number(f.metadata.size), md5: f.metadata.md5Hash ?? null, uploadedAt: f.metadata.timeCreated ?? null });
    }

    // Customer: reuse an existing record with the same phone or email.
    const existing =
      (await db.collection('customers').where('phone', '==', s.contact.phone).limit(1).get()).docs[0] ??
      (await db.collection('customers').where('email', '==', s.contact.email).limit(1).get()).docs[0];
    const customerRef = existing?.ref ?? db.collection('customers').doc();
    const propertyRef = db.collection('properties').doc();
    const now = FieldValue.serverTimestamp();
    const photoKey = newPhotoKey();
    const rs = await reminderSettings();

    const batch = db.batch();
    batch.set(
      customerRef,
      {
        name: s.contact.name,
        email: s.contact.email,
        phone: s.contact.phone,
        contactPref: s.contact.contactPref,
        ...(existing ? {} : { createdAt: now, firstSource: s.source ?? s.contact.heard ?? null }),
        updatedAt: now,
        ...(s.smsConsent ? { smsConsent: { granted: true, at: now, text: SMS_CONSENT_TEXT_V1, via: 'estimate-form' } } : {}),
      },
      { merge: true },
    );
    batch.set(propertyRef, {
      customerId: customerRef.id,
      address: s.contact.address, // private: never copied to public collections
      townSlug: s.contact.town,
      built: s.built,
      createdAt: now,
    });
    batch.set(requestRef, {
      ref,
      status: 'new',
      schemaVersion: SCHEMA_VERSION,
      projectTypes: s.projectTypes,
      built: s.built,
      leadSafeFlag: s.built !== '1978-or-later',
      answers: s.answers,
      notes: s.notes,
      timeline: s.contact.timeline,
      contactPref: s.contact.contactPref,
      townSlug: s.contact.town,
      customerId: customerRef.id,
      customerName: s.contact.name, // shown in the leads list without a second read
      propertyId: propertyRef.id,
      photos: stored,
      photoCount: stored.length,
      source: s.source,
      heard: s.contact.heard || null,
      priority: s.priority,
      estimate, // the automatic preliminary range shown to the customer (accuracy tracking compares it with staffQuote / acceptedPrice)
      photoKeyHash: photoKey.hash, // the customer's private "add photos" link (functions/src/photoRequests.ts)
      photoStatus: stored.length ? 'received' : s.photosLater ? 'awaiting' : 'none',
      photoRequest: s.photosLater
        ? {
            channel: s.photosLater.channel,
            ...(s.photosLater.channel === 'sms' ? { smsConsent: { granted: true, at: new Date().toISOString(), text: PHOTO_REMINDER_SMS_TEXT_V1 } } : {}),
            sent: 0, stopped: !rs.enabled || rs.maxReminders === 0, stoppedBy: null, lastAt: null, lastError: null,
            nextAt: new Date(Date.now() + rs.everyDays * 86400000),
          }
        : null,
      submittedBy: uid,
      createdAt: now,
      statusHistory: [{ to: 'new', at: new Date().toISOString(), by: 'customer' }],
    });
    addAudit(batch, {
      action: 'estimate.submitted',
      entity: 'estimateRequests',
      entityId: requestRef.id,
      actor: { uid, role: null, anonymous: req.auth?.token.firebase?.sign_in_provider === 'anonymous' },
      details: { ref, photoCount: stored.length, projectTypes: s.projectTypes, source: s.source },
    });
    await batch.commit();

    await Promise.all(files.map((f) => f.delete({ ignoreNotFound: true }).catch((e) => logger.warn('upload cleanup failed', { name: f.name, e: String(e) }))));
    logger.info('estimate submitted', { ref, id: requestRef.id, photos: stored.length });

    await storeReminderKey(requestRef.id, photoKey.key);
    const upload = photoLink(requestRef.id, photoKey.key), stop = photoLink(requestRef.id, photoKey.key, true);
    const om = ownerMail(s, ref, estimate, stored.length, dashboardLink(`/admin/lead?id=${requestRef.id}`));
    await notify(om.subject, om.text);
    // The customer's confirmation (also the first photo reminder when they chose "Remind me later").
    const cm = customerMail(s, ref, estimate, upload, stop);
    const sent = await sendTo(s.contact.email, cm.subject, cm.text).catch(() => false);
    if (s.photosLater) await requestRef.update({ 'photoRequest.sent': sent ? 1 : 0, 'photoRequest.lastAt': sent ? FieldValue.serverTimestamp() : null, 'photoRequest.lastError': sent ? null : 'Email not sent (mailbox not set up)' });
    return { ref, id: requestRef.id, estimate, photoUrl: upload };
  },
);

/**
 * After seeing their preliminary estimate, the customer can ask for a more accurate estimate or
 * an in-person inspection. Only the visitor who sent the request can do this.
 */
export const estimateFollowUp = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 5 }, async (req) => {
  const uid = req.auth?.uid;
  const d = (req.data ?? {}) as { id?: unknown; choice?: unknown; note?: unknown };
  if (!uid) throw new HttpsError('unauthenticated', 'Please reload the page and try again.');
  if (typeof d.id !== 'string' || !/^[A-Za-z0-9]{10,40}$/.test(d.id) || !['more_accurate', 'inspection'].includes(String(d.choice))) {
    throw new HttpsError('invalid-argument', 'Something was missing. Please call us instead.');
  }
  const note = typeof d.note === 'string' ? d.note.trim().slice(0, 500) : '';
  const r = db.collection('estimateRequests').doc(d.id);
  const snap = await r.get();
  if (!snap.exists || snap.get('submittedBy') !== uid) throw new HttpsError('permission-denied', 'We could not find your request. Please call us.');
  const label = d.choice === 'inspection' ? 'an in-person inspection' : 'a more accurate estimate';
  await r.update({
    followUp: { choice: d.choice, note, at: FieldValue.serverTimestamp() },
    statusHistory: FieldValue.arrayUnion({ to: `follow-up:${d.choice}`, at: new Date().toISOString(), by: 'customer' }),
  });
  await notify(`${snap.get('ref')}: customer asked for ${label}`, `${snap.get('customerName')} asked for ${label}.${note ? `\n\nNote: ${note}` : ''}\n\n${dashboardLink(`/admin/lead?id=${d.id}`)}`);
  return { ok: true };
});
