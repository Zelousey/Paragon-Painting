import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { defineString } from 'firebase-functions/params';
import { getAuth } from 'firebase-admin/auth';
import { db, FieldValue } from './admin';
import { addAudit } from './audit';

// Who may make themselves the owner: a comma-separated list of sign-in emails, set per
// project in functions/.env.<project> (never a password, just the account's email).
const OWNER_EMAILS = defineString('OWNER_EMAILS', { default: '' });

export const STAFF_ROLES = ['owner', 'admin', 'estimator'] as const;
const ASSIGNABLE = ['admin', 'estimator'] as const;

function twoStep(req: CallableRequest) {
  return Boolean((req.auth?.token.firebase as { sign_in_second_factor?: string } | undefined)?.sign_in_second_factor);
}

/**
 * The owner's first step after signing in with two-step: grants the `owner` role to an account
 * whose email is on the OWNER_EMAILS list. Requires two-step sign-in, so a stolen password alone
 * is not enough.
 */
export const claimOwner = onCall({ region: 'us-east1', maxInstances: 2 }, async (req) => {
  const uid = req.auth?.uid;
  const email = String(req.auth?.token.email ?? '').toLowerCase();
  if (!uid || !email) throw new HttpsError('unauthenticated', 'Sign in with your staff email first.');
  const allowed = OWNER_EMAILS.value().split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(email)) throw new HttpsError('permission-denied', 'This account is not on the owner list.');
  if (!twoStep(req)) throw new HttpsError('failed-precondition', 'Set up two-step sign-in, sign out and back in, then try again.');

  await getAuth().setCustomUserClaims(uid, { role: 'owner' });
  const batch = db.batch();
  batch.set(db.collection('users').doc(uid), { email, role: 'owner', updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  addAudit(batch, { action: 'role.claimedOwner', entity: 'users', entityId: uid, actor: { uid, role: null, anonymous: false } });
  await batch.commit();
  return { role: 'owner' };
});

/** Owner only: give an existing account the admin or estimator role, or remove its role. */
export const setStaffRole = onCall({ region: 'us-east1', maxInstances: 2 }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid || req.auth?.token.role !== 'owner' || !twoStep(req)) throw new HttpsError('permission-denied', 'Only the owner can change staff roles.');
  const email = typeof req.data?.email === 'string' ? req.data.email.trim().toLowerCase() : '';
  const role = req.data?.role;
  if (!email || !(role === 'none' || (ASSIGNABLE as readonly string[]).includes(role))) {
    throw new HttpsError('invalid-argument', 'Give an email and a role (admin, estimator or none).');
  }
  let target;
  try { target = await getAuth().getUserByEmail(email); } catch { throw new HttpsError('not-found', 'No account with that email. Create it in Firebase Authentication first.'); }
  if (target.uid === uid) throw new HttpsError('failed-precondition', 'You cannot change your own role.');

  await getAuth().setCustomUserClaims(target.uid, role === 'none' ? {} : { role });
  if (role === 'none') await getAuth().revokeRefreshTokens(target.uid); // signs them out everywhere
  const batch = db.batch();
  batch.set(db.collection('users').doc(target.uid), { email, role: role === 'none' ? null : role, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  addAudit(batch, { action: 'role.changed', entity: 'users', entityId: target.uid, actor: { uid, role: 'owner', anonymous: false }, details: { email, role } });
  await batch.commit();
  return { email, role };
});
