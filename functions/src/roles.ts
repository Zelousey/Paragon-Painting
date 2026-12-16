import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { defineString } from 'firebase-functions/params';
import { getAuth } from 'firebase-admin/auth';
import { db, FieldValue } from './admin';
import { addAudit } from './audit';

// Who may make themselves the owner: a comma-separated list of sign-in emails, set per
// project in functions/.env.<project> (never a password, just the account's email).
const OWNER_EMAILS = defineString('OWNER_EMAILS', { default: '' });

export const STAFF_ROLES = ['owner', 'admin', 'estimator', 'crew'] as const;
// The business has two owners (owner and his dad, 2026-12-16) and one staff member: an owner can make
// one more owner, and give or remove staff access.
const ASSIGNABLE = ['owner', 'admin', 'estimator', 'crew'] as const;
const MAX_OWNERS = 2;

function emailSignIn(req: CallableRequest) {
  return (req.auth?.token.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider === 'password';
}

/**
 * The owner's first step after signing in: grants the `owner` role to an account whose email is
 * on the OWNER_EMAILS list. Works only once: when an owner already exists it refuses, so nobody
 * can claim it later. (Two-step sign-in was removed by the owner on 2026-11-30.)
 */
// invoker 'public': the website must be able to call these; each one checks the caller itself.
// Set explicitly so every deploy re-applies it (it was missing after the failed first deploys).
export const claimOwner = onCall({ region: 'us-east1', maxInstances: 2, invoker: 'public' }, async (req) => {
  const uid = req.auth?.uid;
  const email = String(req.auth?.token.email ?? '').toLowerCase();
  if (!uid || !email) throw new HttpsError('unauthenticated', 'Sign in with your staff email first.');
  const allowed = OWNER_EMAILS.value().split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(email)) throw new HttpsError('permission-denied', 'This account is not on the owner list.');
  if (!emailSignIn(req)) throw new HttpsError('failed-precondition', 'Sign in with your email and password first.');
  const existing = await db.collection('users').where('role', '==', 'owner').limit(1).get();
  if (!existing.empty && existing.docs[0].id !== uid) throw new HttpsError('already-exists', 'The owner account is already set up. Ask the owner for access.');

  try {
    await getAuth().setCustomUserClaims(uid, { role: 'owner' });
    const batch = db.batch();
    batch.set(db.collection('users').doc(uid), { email, role: 'owner', updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    addAudit(batch, { action: 'role.claimedOwner', entity: 'users', entityId: uid, actor: { uid, role: null, anonymous: false } });
    await batch.commit();
  } catch (e) {
    const code = (e as { code?: string }).code ?? 'unknown';
    logger.error('claimOwner failed', { uid, code, message: String((e as Error)?.message ?? e) });
    throw new HttpsError('internal', `Setting the owner role failed on the server (${code}). Send this message to Claude.`);
  }
  return { role: 'owner' };
});

/** Owner only: make an existing account an owner (at most two) or staff (crew), give it a display name, or remove its access. */
export const setStaffRole = onCall({ region: 'us-east1', maxInstances: 2, invoker: 'public' }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid || req.auth?.token.role !== 'owner' || !emailSignIn(req)) throw new HttpsError('permission-denied', 'Only the owner can change staff roles.');
  const email = typeof req.data?.email === 'string' ? req.data.email.trim().toLowerCase() : '';
  const role = req.data?.role;
  const name = typeof req.data?.name === 'string' ? req.data.name.trim().slice(0, 60) : '';
  if (!email || !(role === 'none' || (ASSIGNABLE as readonly string[]).includes(role))) {
    throw new HttpsError('invalid-argument', 'Give an email and a role (owner, crew or none).');
  }
  let target;
  try { target = await getAuth().getUserByEmail(email); } catch { throw new HttpsError('not-found', 'No account with that email. Create it in Firebase Authentication first.'); }
  if (target.uid === uid) throw new HttpsError('failed-precondition', 'You cannot change your own role.');
  if (role === 'owner') {
    const owners = await db.collection('users').where('role', '==', 'owner').get();
    if (owners.docs.filter((d) => d.id !== target.uid).length >= MAX_OWNERS) throw new HttpsError('failed-precondition', `There are already ${MAX_OWNERS} owners.`);
  }

  await getAuth().setCustomUserClaims(target.uid, role === 'none' ? {} : { role });
  if (role === 'none') await getAuth().revokeRefreshTokens(target.uid); // signs them out everywhere
  const batch = db.batch();
  batch.set(db.collection('users').doc(target.uid), { email, role: role === 'none' ? null : role, ...(name ? { name } : {}), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  addAudit(batch, { action: 'role.changed', entity: 'users', entityId: target.uid, actor: { uid, role: 'owner', anonymous: false }, details: { email, role } });
  await batch.commit();
  return { email, role };
});
