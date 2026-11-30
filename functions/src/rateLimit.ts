import { createHash } from 'node:crypto';
import { HttpsError } from 'firebase-functions/v2/https';
import { db } from './admin';

const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 32);

/**
 * Counts an action against several keys (e.g. visitor id and phone number) for the current
 * day (Eastern time) and refuses it when any key is over its limit. Keys are hashed, so the
 * rate-limit records hold no phone numbers or emails.
 */
export async function takeDailyQuota(scope: string, keys: string[], limit: number, now = new Date()) {
  const day = now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const refs = keys.map((k) => db.collection('rateLimits').doc(`${scope}_${day}_${hash(k)}`));
  await db.runTransaction(async (tx) => {
    const snaps = await Promise.all(refs.map((r) => tx.get(r)));
    if (snaps.some((s) => (s.get('count') ?? 0) >= limit)) {
      throw new HttpsError('resource-exhausted', 'We have already received several requests from you today. Please call us instead.');
    }
    // expireAt: add a Firestore TTL policy on this field to clean these up automatically
    const expireAt = new Date(now.getTime() + 3 * 86400000);
    snaps.forEach((s, i) => tx.set(refs[i], { count: (s.get('count') ?? 0) + 1, day, expireAt }, { merge: true }));
  });
}
