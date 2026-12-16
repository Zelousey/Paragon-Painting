import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { db, FieldValue } from './admin';
import { takeDailyQuota } from './rateLimit';
import { sendTo } from './mail';

// Email sign-in by code for the colour tool (owner, 2026-12-16: "you get a code and then type in the
// code"). The customer types their email, gets a 6-digit code by email, types it in, and gets a
// colour-tool session (a random token kept in their browser) for 60 days. Codes last 15 minutes and
// allow 5 tries. The customer portal uses the same code (owner, 2026-12-16: no leaving the website for
// an emailed link): with `portal: true` the reply also carries a Firebase sign-in token marked
// `portal`, for the customer account with that email. Never for an owner/staff account: the rules
// treat any non-anonymous session with a role as staff, so a code must not open the dashboard.

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const isEmail = (e: unknown): e is string => typeof e === 'string' && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const CODE_MINUTES = 15, MAX_TRIES = 5, SESSION_DAYS = 60;

export const sendSignInCode = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 3 }, async (req) => {
  const email = String(req.data?.email ?? '').trim().toLowerCase();
  if (!isEmail(email)) throw new HttpsError('invalid-argument', 'Please enter a valid email address.');
  const ip = req.rawRequest?.ip ?? '';
  try {
    await takeDailyQuota('code-email', [email], 6);
    if (ip) await takeDailyQuota('code-ip', [ip], 25);
  } catch {
    throw new HttpsError('resource-exhausted', 'Too many codes today. Please try again tomorrow, or call us.');
  }
  const code = String(randomInt(0, 1000000)).padStart(6, '0');
  const salt = randomBytes(16).toString('hex');
  await db.doc(`signInCodes/${sha(email)}`).set({ hash: sha(salt + code), salt, tries: 0, expiresAt: new Date(Date.now() + CODE_MINUTES * 60000), createdAt: FieldValue.serverTimestamp() });
  // Code first in the subject, so it shows in the phone's notification and the keyboard can offer it.
  const sent = await sendTo(email, `${code} is your Paragon Painting code`,
    [`Your code is ${code}`, '', `Type it on the Paragon Painting website. It works for ${CODE_MINUTES} minutes.`, '', 'If you didn’t ask for this, you can ignore this email.', '', 'Paragon Painting · (774) 452-5245'].join('\n'));
  if (!sent) {
    await db.doc(`signInCodes/${sha(email)}`).delete().catch(() => undefined);
    throw new HttpsError('failed-precondition', 'We can’t email codes right now. Please call us at (774) 452-5245 and we’ll help you choose colors.');
  }
  return { ok: true };
});

export const verifySignInCode = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 3 }, async (req) => {
  const email = String(req.data?.email ?? '').trim().toLowerCase();
  const code = String(req.data?.code ?? '').replace(/\D/g, '');
  if (!isEmail(email) || code.length !== 6) throw new HttpsError('invalid-argument', 'Enter the 6-digit code from the email.');
  const ref = db.doc(`signInCodes/${sha(email)}`);
  const ok = await db.runTransaction(async (tx) => {
    const d = await tx.get(ref);
    if (!d.exists) return 'missing';
    const exp = (d.get('expiresAt') as { toMillis(): number }).toMillis();
    const tries = (d.get('tries') as number) ?? 0;
    if (exp < Date.now() || tries >= MAX_TRIES) { tx.delete(ref); return 'expired'; }
    const a = Buffer.from(sha(d.get('salt') + code), 'hex'), b = Buffer.from(d.get('hash') as string, 'hex');
    if (a.length === b.length && timingSafeEqual(a, b)) { tx.delete(ref); return 'ok'; }
    tx.update(ref, { tries: tries + 1 });
    return 'wrong';
  });
  if (ok === 'missing' || ok === 'expired') throw new HttpsError('deadline-exceeded', 'That code has expired. Ask for a new one.');
  if (ok === 'wrong') throw new HttpsError('permission-denied', 'That code isn’t right. Check the email and try again.');
  if (req.data?.portal === true) return { email, signInToken: await portalToken(email) };
  const token = randomBytes(32).toString('hex');
  await db.doc(`colorSessions/${sha(token)}`).set({ email, createdAt: FieldValue.serverTimestamp(), expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000) });
  logger.info('colour tool sign-in by code');
  return { token, email };
});

/** A Firebase custom token for the customer account with this email (created if new), marked `portal`. */
async function portalToken(email: string): Promise<string> {
  const auth = getAuth();
  let user = await auth.getUserByEmail(email).catch(() => null);
  if (user?.customClaims?.role) {
    throw new HttpsError('failed-precondition', 'This email belongs to a Paragon staff account. Sign in to the dashboard instead (owners: View as → Customer shows the customer view).');
  }
  if (!user) user = await auth.createUser({ email, emailVerified: true });
  else if (!user.emailVerified) user = await auth.updateUser(user.uid, { emailVerified: true }); // they just proved it
  try {
    return await auth.createCustomToken(user.uid, { portal: true });
  } catch (e) {
    logger.error('portal sign-in token failed (the functions service account needs "Service Account Token Creator" on itself)', e);
    throw new HttpsError('internal', 'Sign-in isn’t working right now (SIGNIN-PERMISSION). Please call us at (774) 452-5245.');
  }
}

/** The email behind a colour-tool session token, or null. */
export async function sessionEmail(token: unknown): Promise<string | null> {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null;
  const d = await db.doc(`colorSessions/${sha(token)}`).get();
  if (!d.exists || (d.get('expiresAt') as { toMillis(): number }).toMillis() < Date.now()) return null;
  return d.get('email') as string;
}
export const emailKey = (email: string) => `e_${sha(email).slice(0, 32)}`;
