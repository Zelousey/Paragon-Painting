import { createHash, randomBytes } from 'node:crypto';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { db, FieldValue } from './admin';
import { takeDailyQuota } from './rateLimit';
import { dashboardLink, notify, sendTo } from './mail';
import { addAudit } from './audit';
import { cleanRating, cleanReview, followUpEmail, publicName, REVIEW_LINK_DAYS } from '../../shared/reviews';

const STAFF = ['owner', 'admin', 'estimator', 'crew'];
/** An audit log line for a review action. */
function log(action: string, uid: string, role: string, id: string, details: Record<string, unknown> = {}) {
  const b = db.batch();
  addAudit(b, { action, entity: 'reviews', entityId: id, actor: { uid, role, anonymous: false }, details });
  return b.commit();
}
const hash = (t: string) => createHash('sha256').update(t).digest('hex');
type Tok = { role?: string; firebase?: { sign_in_provider?: string } } | undefined;
const isStaff = (t: Tok) => !!t && STAFF.includes(String(t.role ?? '')) && t.firebase?.sign_in_provider !== 'anonymous';

/**
 * The tablet's rating screen. Only works on a signed-in staff tablet (so strangers can't post ratings);
 * the customer gives stars and, if they want, an email for a link to write a review.
 */
export const submitRating = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 3 }, async (req) => {
  if (!req.auth?.uid || !isStaff(req.auth.token as Tok)) throw new HttpsError('permission-denied', 'Ratings are given on a Paragon tablet.');
  const v = cleanRating(req.data);
  if (!v.ok) throw new HttpsError('invalid-argument', v.error);
  const r = v.value;
  await takeDailyQuota('rating', [req.auth.uid], 200);
  let townSlug = '';
  if (r.jobId) townSlug = String((await db.doc(`jobs/${r.jobId}`).get()).get('townSlug') ?? '');
  const ref = db.collection('reviews').doc();
  let token = '';
  if (r.followUp && r.email) token = randomBytes(24).toString('base64url');
  await ref.set({
    rating: r.rating, name: r.name, email: r.email, followUp: r.followUp, jobId: r.jobId, townSlug,
    text: '', town: '', consent: false, status: 'pending', source: 'tablet',
    tokenHash: token ? hash(token) : null, tokenExpires: token ? new Date(Date.now() + REVIEW_LINK_DAYS * 86400000) : null,
    followUpSent: false, createdAt: FieldValue.serverTimestamp(), createdBy: req.auth.uid, reviewedAt: null,
  });
  let emailed = false;
  if (token && r.email) {
    const m = followUpEmail(r.name, dashboardLink(`/review?t=${token}`));
    emailed = await sendTo(r.email, m.subject, m.text);
    await ref.update({ followUpSent: emailed });
  }
  await log('review.rating', req.auth.uid, String((req.auth.token as Tok)?.role ?? ''), ref.id, { rating: r.rating, followUp: r.followUp }).catch(() => undefined);
  return { ok: true, emailed };
});

async function byToken(token: string) {
  const snap = await db.collection('reviews').where('tokenHash', '==', hash(token)).limit(1).get();
  const doc = snap.docs[0];
  const exp = doc?.get('tokenExpires')?.toDate?.() as Date | undefined;
  if (!doc || !exp || exp.getTime() < Date.now()) throw new HttpsError('not-found', 'This review link has expired or isn’t valid. You’re welcome to call or email us instead.');
  return doc;
}

/** The review page: what's already there for this link (to fill the form in). */
export const reviewInfo = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 3 }, async (req) => {
  const t = typeof req.data?.token === 'string' && /^[A-Za-z0-9_-]{30,80}$/.test(req.data.token) ? req.data.token : '';
  if (!t) throw new HttpsError('invalid-argument', 'This review link isn’t valid. Please use the link from your email.');
  const d = (await byToken(t)).data();
  return { rating: d.rating, name: d.name ?? '', town: d.town ?? '', text: d.text ?? '', consent: d.consent === true, sent: !!d.text };
});

/** The review page: the customer's review. Goes back to "waiting for approval" if changed after approval. */
export const submitReview = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 3 }, async (req) => {
  const v = cleanReview(req.data);
  if (!v.ok) throw new HttpsError('invalid-argument', v.error);
  const r = v.value;
  const doc = await byToken(r.token);
  await takeDailyQuota('review', [doc.id], 20);
  const wasApproved = doc.get('status') === 'approved';
  await doc.ref.update({ rating: r.rating, text: r.text, name: r.name || doc.get('name') || '', town: r.town, consent: r.consent, status: 'pending', submittedAt: FieldValue.serverTimestamp(), reviewedAt: null });
  if (wasApproved) await db.doc(`publicReviews/${doc.id}`).delete().catch(() => undefined);
  await notify(`New review (${r.rating}★) waiting for approval`, `A customer wrote a review:\n\n${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}\n“${r.text}”\n— ${r.name || 'no name given'}${r.town ? `, ${r.town}` : ''}\n\nMay show on the website: ${r.consent ? 'yes' : 'no'}\n\nApprove or hide it: ${dashboardLink('/admin/reviews')}`).catch(() => undefined);
  return { ok: true };
});

/** Owner moderation: approve (shown on the website, only with the customer's consent) or hide. */
export const moderateReview = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 2 }, async (req) => {
  const t = req.auth?.token as Tok;
  if (!req.auth?.uid || !t || !['owner', 'admin'].includes(String(t.role ?? '')) || t.firebase?.sign_in_provider === 'anonymous') {
    throw new HttpsError('permission-denied', 'Only an owner can approve reviews.');
  }
  const id = typeof req.data?.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(req.data.id) ? req.data.id : '';
  const action = req.data?.action === 'approve' ? 'approve' : req.data?.action === 'hide' ? 'hide' : '';
  if (!id || !action) throw new HttpsError('invalid-argument', 'Choose a review and approve or hide.');
  const ref = db.doc(`reviews/${id}`);
  const d = (await ref.get()).data();
  if (!d) throw new HttpsError('not-found', 'Review not found.');
  if (action === 'approve') {
    if (!d.consent) throw new HttpsError('failed-precondition', 'The customer didn’t agree to show this review on the website, so it stays private.');
    if (!d.text) throw new HttpsError('failed-precondition', 'There’s no written review to show yet (stars only).');
    const shown = typeof req.data?.displayName === 'string' && req.data.displayName.trim() ? req.data.displayName.trim().slice(0, 40) : publicName(d.name ?? '');
    await db.doc(`publicReviews/${id}`).set({ name: shown, town: String(d.town ?? '').slice(0, 60), rating: d.rating, text: d.text, approvedAt: FieldValue.serverTimestamp() });
    await ref.update({ status: 'approved', displayName: shown, reviewedAt: FieldValue.serverTimestamp(), reviewedBy: req.auth.uid });
  } else {
    await db.doc(`publicReviews/${id}`).delete().catch(() => undefined);
    await ref.update({ status: 'hidden', reviewedAt: FieldValue.serverTimestamp(), reviewedBy: req.auth.uid });
  }
  await log(`review.${action}`, req.auth.uid, String(t.role ?? ''), id).catch(() => undefined);
  logger.info('review moderated', { id, action });
  return { ok: true };
});
