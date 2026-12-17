// Customer ratings and reviews. A rating is given on the tablet at the end of a job (never required);
// a customer who opts in gets an email link to write a review, with no account. Nothing appears on the
// website until the owner approves it, and only if the customer agreed (first name, last initial, town).

export type ReviewStatus = 'pending' | 'approved' | 'hidden';

/** What the public pages show (publicReviews/{id}). */
export type PublicReview = { id: string; name: string; town: string; rating: number; text: string; approvedAt: string };

const S = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max) : '');
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;
const ID = /^[A-Za-z0-9_-]{1,40}$/;

type Ok<T> = { ok: true; value: T } | { ok: false; error: string };

export type RatingInput = { rating: number; name: string; email: string | null; followUp: boolean; jobId: string | null };
/** The tablet's rating form. */
export function cleanRating(d: unknown): Ok<RatingInput> {
  const o = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>;
  const rating = Number(o.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: 'Tap a star rating first.' };
  const email = S(o.email, 254).toLowerCase();
  if (email && !EMAIL.test(email)) return { ok: false, error: 'That email address doesn’t look right.' };
  const jobId = typeof o.jobId === 'string' && ID.test(o.jobId) ? o.jobId : null;
  return { ok: true, value: { rating, name: S(o.name, 60), email: email || null, followUp: o.followUp === true && !!email, jobId } };
}

export type ReviewInput = { token: string; rating: number; text: string; name: string; town: string; consent: boolean };
/** The emailed review page. */
export function cleanReview(d: unknown): Ok<ReviewInput> {
  const o = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>;
  const token = typeof o.token === 'string' && /^[A-Za-z0-9_-]{30,80}$/.test(o.token) ? o.token : '';
  if (!token) return { ok: false, error: 'This review link isn’t valid. Please use the link from your email.' };
  const rating = Number(o.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: 'Choose a star rating.' };
  const text = S(o.text, 1500);
  if (text.length < 3) return { ok: false, error: 'Write a few words about your project.' };
  return { ok: true, value: { token, rating, text, name: S(o.name, 60), town: S(o.town, 60), consent: o.consent === true } };
}

/** "Dana Lee" → "Dana L." (first name, last initial); nothing given → "A Paragon customer". */
export function publicName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'A Paragon customer';
  const first = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  return parts.length > 1 ? `${first} ${parts[parts.length - 1].charAt(0).toUpperCase()}.` : first;
}

export const averageRating = (rs: { rating: number }[]) => (rs.length ? Math.round((rs.reduce((s, r) => s + r.rating, 0) / rs.length) * 10) / 10 : 0);

export const REVIEW_LINK_DAYS = 60;

export function followUpEmail(name: string, link: string) {
  const hi = name.trim().split(/\s+/)[0];
  return {
    subject: 'Thank you from Paragon Painting',
    text: `${hi ? `Hi ${hi},` : 'Hello,'}

Thank you for rating your project with Paragon Painting.

If you have a minute, you can tell us more about it here:
${link}

It’s completely optional, there’s no account to create, and the link works for ${REVIEW_LINK_DAYS} days. We only show a review on our website if you say we may.

Thank you again,
Paragon Painting
(774) 452-5245 · paragonpainting@yahoo.com`,
  };
}
