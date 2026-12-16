import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { getAuth } from 'firebase-admin/auth';
import { createHash, randomBytes } from 'node:crypto';
import { db, FieldValue } from './admin';
import { addAudit } from './audit';
import { dashboardLink, sendTo } from './mail';

// Staff invitations (owner's brief 2026-12-16): the owner enters an email and a role, the person
// opens the link, picks a password and is ready. Links last 7 days and work once. Only an owner can
// invite, and the owner limit is checked again when the link is used, so a link can never create a
// third owner. The link carries a random token; only its hash is stored.

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const ROLES = { owner: 'Owner', crew: 'Staff' } as const;
type InviteRole = keyof typeof ROLES;
const DAYS = 7;
const MAX_OWNERS = 2;
const isEmail = (e: string) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

function requireOwner(req: CallableRequest) {
  const provider = (req.auth?.token.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
  if (!req.auth?.uid || req.auth.token.role !== 'owner' || provider !== 'password') throw new HttpsError('permission-denied', 'Only an owner can invite people.');
  return req.auth.uid;
}

async function ownerCount(exceptUid?: string) {
  const owners = await db.collection('users').where('role', '==', 'owner').get();
  return owners.docs.filter((d) => d.id !== exceptUid).length;
}

/** Owner: create, list or cancel invitations. */
export const staffInvites = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 2 }, async (req) => {
  const uid = requireOwner(req);
  const action = String(req.data?.action ?? '');
  if (action === 'list') {
    const snap = await db.collection('invites').where('usedAt', '==', null).limit(20).get();
    const now = Date.now();
    return {
      invites: snap.docs
        .map((d) => ({ id: d.id, email: d.get('email'), role: d.get('role'), name: d.get('name') ?? '', expires: (d.get('expiresAt') as { toMillis(): number }).toMillis() }))
        .filter((i) => i.expires > now)
        .sort((a, b) => b.expires - a.expires),
    };
  }
  if (action === 'cancel') {
    const id = String(req.data?.id ?? '');
    if (!/^[0-9a-f]{64}$/.test(id)) throw new HttpsError('invalid-argument', 'Unknown invitation.');
    await db.doc(`invites/${id}`).delete();
    return { ok: true };
  }
  if (action !== 'create') throw new HttpsError('invalid-argument', 'Unknown action.');

  const email = String(req.data?.email ?? '').trim().toLowerCase();
  const role = String(req.data?.role ?? '') as InviteRole;
  const name = String(req.data?.name ?? '').trim().slice(0, 60);
  if (!isEmail(email)) throw new HttpsError('invalid-argument', 'Enter their email address.');
  if (!(role in ROLES)) throw new HttpsError('invalid-argument', 'Choose Owner or Staff.');
  const existing = await getAuth().getUserByEmail(email).catch(() => null);
  if (existing?.customClaims?.role) throw new HttpsError('already-exists', `${email} already has access (${existing.customClaims.role === 'owner' ? 'owner' : 'staff'}).`);
  if (role === 'owner' && (await ownerCount()) >= MAX_OWNERS) throw new HttpsError('failed-precondition', `There are already ${MAX_OWNERS} owners.`);

  const token = randomBytes(24).toString('hex');
  const id = sha(token);
  const batch = db.batch();
  batch.set(db.doc(`invites/${id}`), { email, role, name, createdBy: uid, createdAt: FieldValue.serverTimestamp(), expiresAt: new Date(Date.now() + DAYS * 86400000), usedAt: null });
  addAudit(batch, { action: 'invite.created', entity: 'invites', entityId: id, actor: { uid, role: 'owner', anonymous: false }, details: { email, role } });
  await batch.commit();
  const link = dashboardLink(`/join?t=${token}`);
  const emailed = await sendTo(email, `You're invited to the Paragon Painting dashboard`,
    [`Hi${name ? ` ${name.split(' ')[0]}` : ''},`, '', `You've been invited to the Paragon Painting dashboard as ${ROLES[role] === 'Owner' ? 'an owner' : 'staff'}.`, '',
      `Open this link and choose a password (it works once, for ${DAYS} days):`, link, '', 'Paragon Painting'].join('\n')).catch(() => false);
  return { link, emailed, expiresInDays: DAYS };
});

/** Public: the invitation page. `info` shows who it's for; `accept` creates the account. */
export const acceptInvite = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 2 }, async (req) => {
  const token = String(req.data?.token ?? '');
  if (!/^[0-9a-f]{48}$/.test(token)) throw new HttpsError('invalid-argument', 'This invitation link is not complete. Ask for a new one.');
  const ref = db.doc(`invites/${sha(token)}`);
  const snap = await ref.get();
  const exp = snap.exists ? (snap.get('expiresAt') as { toMillis(): number }).toMillis() : 0;
  if (!snap.exists || snap.get('usedAt') || exp < Date.now()) throw new HttpsError('not-found', 'This invitation has expired or was already used. Ask the owner for a new one.');
  const email = snap.get('email') as string, role = snap.get('role') as InviteRole;
  if (req.data?.action === 'info') return { email, role, roleLabel: ROLES[role], name: snap.get('name') ?? '' };

  const name = String(req.data?.name ?? '').trim().slice(0, 60);
  const password = String(req.data?.password ?? '');
  if (!name) throw new HttpsError('invalid-argument', 'Enter your name.');
  if (password.length < 8) throw new HttpsError('invalid-argument', 'Choose a password of at least 8 characters.');

  const auth = getAuth();
  let user = await auth.getUserByEmail(email).catch(() => null);
  if (user?.customClaims?.role) throw new HttpsError('already-exists', 'This email already has access. Sign in on the staff page.');
  if (role === 'owner' && (await ownerCount(user?.uid)) >= MAX_OWNERS) throw new HttpsError('failed-precondition', `There are already ${MAX_OWNERS} owners. Ask the owner.`);
  // Use it once: mark it before anything is created, so a second click can't use it again.
  await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (s.get('usedAt')) throw new HttpsError('not-found', 'This invitation was already used.');
    tx.update(ref, { usedAt: FieldValue.serverTimestamp() });
  });
  try {
    user = user
      ? await auth.updateUser(user.uid, { password, displayName: name, emailVerified: true })
      : await auth.createUser({ email, password, displayName: name, emailVerified: true });
    await auth.setCustomUserClaims(user.uid, { role });
    const batch = db.batch();
    batch.set(db.doc(`users/${user.uid}`), { email, role, name, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    addAudit(batch, { action: 'invite.accepted', entity: 'users', entityId: user.uid, actor: { uid: user.uid, role, anonymous: false }, details: { email, role } });
    await batch.commit();
  } catch (e) {
    await ref.update({ usedAt: null }).catch(() => undefined);
    logger.error('acceptInvite failed', { email, e: String(e) });
    const code = (e as { code?: string }).code ?? '';
    throw new HttpsError('internal', code.includes('password') ? 'That password isn’t allowed. Try a longer one.' : 'Setting up your account failed. Ask the owner to send a new invitation.');
  }
  return { email };
});
