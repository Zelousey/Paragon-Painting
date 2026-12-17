// "Remind me later" (no photos now, a private link to add them later, reminders) and staff
// invitations, end to end against the emulators. Emails land in testOutbox in the emulators.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getStorage, connectStorageEmulator, ref, uploadBytes } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

let app: FirebaseApp;
let env: RulesTestEnvironment;
const img = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const fns = () => getFunctions(app, 'us-east1');
const call = <T,>(name: string, data: unknown) => httpsCallable<unknown, T>(fns(), name)(data).then((r) => r.data);
const stamp = () => String(Date.now()).slice(-6);
const body = (draftId: string, extra: Record<string, unknown> = {}) => ({
  draftId, projectTypes: ['other'], built: 'unsure',
  answers: { fence_material: 'Wood', fence_length: '50–100 ft', fence_finish: 'Solid stain' },
  notes: '', contact: { name: 'Robin Later', email: `robin${stamp()}@example.com`, phone: `7745${stamp()}`, address: '3 Elm St', town: 'holland', contactPref: 'Text message', timeline: 'Flexible', heard: '' },
  smsConsent: false, source: null, priority: false, ...extra,
});

async function asOwner(email = `boss${stamp()}@example.com`, role = 'owner') {
  const auth = getAuth(app);
  await signOut(auth);
  const { user } = await createUserWithEmailAndPassword(auth, email, 'password123');
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-paragon/accounts:update', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: user.uid, customAttributes: JSON.stringify({ role }) }),
  });
  await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), `users/${user.uid}`), { email, role }); });
  await signOut(auth);
  return (await signInWithEmailAndPassword(auth, email, 'password123')).user;
}
async function outbox(to: string) {
  let texts: string[] = [];
  await env.withSecurityRulesDisabled(async (c) => {
    texts = (await getDocs(query(collection(c.firestore(), 'testOutbox'), where('to', '==', to)))).docs.map((d) => `${d.get('subject')}\n${d.get('text')}`);
  });
  return texts;
}
async function request(id: string) {
  let d: Record<string, unknown> = {};
  await env.withSecurityRulesDisabled(async (c) => { d = (await getDoc(doc(c.firestore(), `estimateRequests/${id}`))).data()!; });
  return d as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

beforeAll(async () => {
  app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-paragon', storageBucket: 'demo-paragon.appspot.com' }, 'later');
  connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true });
  connectStorageEmulator(getStorage(app), '127.0.0.1', 9199);
  connectFunctionsEmulator(fns(), '127.0.0.1', 5001);
  env = await initializeTestEnvironment({ projectId: 'demo-paragon', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
});
afterAll(async () => { await deleteApp(app); await env?.cleanup(); });

describe('remind me later', () => {
  let id = '', link = '', key = '', email = '';
  it('no photos is fine with "remind me later": the lead is marked awaiting photos and the customer gets the link', async () => {
    await signOut(getAuth(app));
    await signInAnonymously(getAuth(app));
    await expect(call('submitEstimate', body('draft-later-00'))).rejects.toThrow(/photos did not arrive/i);
    await expect(call('submitEstimate', body('draft-later-01', { photosLater: { channel: 'sms', smsConsent: false } }))).rejects.toThrow(/agree to text/i);
    const b = body('draft-later-02', { photosLater: { channel: 'sms', smsConsent: true } });
    email = b.contact.email;
    const r = await call<{ id: string; photoUrl: string; estimate: { priced: boolean; needsVisit: string[] } }>('submitEstimate', b);
    id = r.id; link = r.photoUrl;
    key = new URL(link).searchParams.get('k')!;
    expect(r.estimate.priced).toBe(true); // Central Mass starting rates for fences
    const d = await request(id);
    expect(d.photoStatus).toBe('awaiting');
    expect(d.photoRequest.channel).toBe('sms');
    expect(d.photoRequest.smsConsent.granted).toBe(true);
    expect(d.photoRequest.sent).toBe(1); // the confirmation email asked for photos
    expect(d.photoKeyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(d)).not.toContain(key); // only the hash is on the request
    const mail = (await outbox(email)).join('\n');
    expect(mail).toContain('please send a few photos');
    expect(mail).toContain(`k=${key}`);
  });

  it('the private link shows the request, adds photos, and stops reminders; a wrong key does nothing', async () => {
    await expect(call('photoRequestAction', { id, key: 'f'.repeat(48), action: 'info' })).rejects.toThrow(/doesn.t work/i);
    const info = await call<{ ref: string; firstName: string; photoCount: number }>('photoRequestAction', { id, key, action: 'info' });
    expect(info.firstName).toBe('Robin');
    expect(info.photoCount).toBe(0);
    await signOut(getAuth(app));
    const { user } = await signInAnonymously(getAuth(app)); // maybe on another phone
    await uploadBytes(ref(getStorage(app), `estimate-uploads/${user.uid}/draft-later-03/1-side.jpg`), img, { contentType: 'image/jpeg' });
    await uploadBytes(ref(getStorage(app), `estimate-uploads/${user.uid}/draft-later-03/2-back.jpg`), img, { contentType: 'image/jpeg' });
    await expect(call('addEstimatePhotos', { id, key: 'a'.repeat(48), draftId: 'draft-later-03' })).rejects.toThrow();
    const r = await call<{ added: number }>('addEstimatePhotos', { id, key, draftId: 'draft-later-03' });
    expect(r.added).toBe(2);
    const d = await request(id);
    expect(d.photoStatus).toBe('received');
    expect(d.photoCount).toBe(2);
    expect(d.photoRequest.stopped).toBe(true);
    expect(d.photos.every((p: { path: string }) => p.path.startsWith(`estimates/${id}/originals/`))).toBe(true);
  });

  it('customers can stop reminders; staff can stop and resume them', async () => {
    await signOut(getAuth(app));
    await signInAnonymously(getAuth(app));
    const r = await call<{ id: string; photoUrl: string }>('submitEstimate', body('draft-later-04', { photosLater: { channel: 'email', smsConsent: false } }));
    const k = new URL(r.photoUrl).searchParams.get('k')!;
    await call('photoRequestAction', { id: r.id, key: k, action: 'stop' });
    expect((await request(r.id)).photoRequest.stoppedBy).toBe('customer');
    await expect(call('photoRequestAction', { id: r.id, action: 'resume' })).rejects.toThrow(); // a visitor without the key
    await asOwner();
    await call('photoRequestAction', { id: r.id, action: 'resume' });
    expect((await request(r.id)).photoRequest.stopped).toBe(false);
  });

  it('the dashboard sends due reminders, at most once every 20 hours; visitors cannot', async () => {
    await signOut(getAuth(app));
    await signInAnonymously(getAuth(app));
    const r = await call<{ id: string }>('submitEstimate', body('draft-later-05', { photosLater: { channel: 'email', smsConsent: false } }));
    await expect(call('runPhotoReminders', {})).rejects.toThrow(/Office staff only/);
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'settings/photoReminders'), { enabled: true, everyDays: 2, maxReminders: 3 });
      const { updateDoc } = await import('firebase/firestore');
      await updateDoc(doc(c.firestore(), `estimateRequests/${r.id}`), { 'photoRequest.nextAt': new Date(Date.now() - 1000) });
    });
    await asOwner();
    const first = await call<{ ran: boolean; sent: number }>('runPhotoReminders', { force: true });
    expect(first.ran).toBe(true);
    expect(first.sent).toBeGreaterThanOrEqual(1);
    expect((await request(r.id)).photoRequest.sent).toBe(2); // confirmation + this reminder
    expect((await call<{ ran: boolean }>('runPhotoReminders', {})).ran).toBe(false); // not again so soon
  });

  it('rules: the keys are unreachable; reminder settings are owner-only with sane values', async () => {
    const tok = (role: string) => ({ role, firebase: { sign_in_provider: 'password' } }) as unknown as TokenOptions;
    const own = env.authenticatedContext('o1', tok('owner')).firestore();
    await assertFails(getDoc(doc(own, `photoKeys/${id}`)));
    await assertFails(getDoc(doc(own, 'invites/x')));
    const ok = { enabled: true, everyDays: 3, maxReminders: 2, updatedAt: serverTimestamp(), updatedBy: 'o1' };
    await assertSucceeds(setDoc(doc(own, 'settings/photoReminders'), ok));
    await assertFails(setDoc(doc(own, 'settings/photoReminders'), { ...ok, maxReminders: 50 }));
    await assertFails(setDoc(doc(env.authenticatedContext('c1', tok('crew')).firestore(), 'settings/photoReminders'), { ...ok, updatedBy: 'c1' }));
    // Website theme: anyone reads it, owners set it, only plain colors get in.
    const th = { preset: 'logo', colors: { background: '#f4f8fc', cards: '#ffffff', text: '#0f1d33', dark: '#133a6b', blue: '#347ac4' }, updatedAt: serverTimestamp(), updatedBy: 'o1' };
    await assertSucceeds(setDoc(doc(own, 'settings/theme'), th));
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'settings/theme')));
    await assertFails(setDoc(doc(own, 'settings/theme'), { ...th, colors: { ...th.colors, blue: 'red;}body{display:none' } }));
    await assertFails(setDoc(doc(own, 'settings/theme'), { ...th, colors: { ...th.colors, extra: '#000000' } }));
    await assertFails(setDoc(doc(env.authenticatedContext('c1', tok('crew')).firestore(), 'settings/theme'), { ...th, updatedBy: 'c1' }));
  });
});

describe('staff invitations', () => {
  it('an owner invites someone as staff; the link creates the account once, with that role', async () => {
    await asOwner();
    const email = `brother${stamp()}@example.com`;
    const r = await call<{ link: string; emailed: boolean }>('staffInvites', { action: 'create', email, name: 'Sam', role: 'crew' });
    expect(r.emailed).toBe(true); // emulators: kept in testOutbox
    expect((await outbox(email)).join('\n')).toContain(r.link);
    const token = new URL(r.link).searchParams.get('t')!;
    const list = await call<{ invites: { email: string }[] }>('staffInvites', { action: 'list' });
    expect(list.invites.some((i) => i.email === email)).toBe(true);
    await signOut(getAuth(app));
    expect((await call<{ roleLabel: string }>('acceptInvite', { token, action: 'info' })).roleLabel).toBe('Staff');
    await expect(call('acceptInvite', { token, action: 'accept', name: 'Sam', password: 'short' })).rejects.toThrow(/8 characters/);
    await call('acceptInvite', { token, action: 'accept', name: 'Sam', password: 'a-good-password' });
    const u = await signInWithEmailAndPassword(getAuth(app), email, 'a-good-password');
    expect((await u.user.getIdTokenResult()).claims.role).toBe('crew');
    await expect(call('acceptInvite', { token, action: 'accept', name: 'Sam', password: 'another-password' })).rejects.toThrow(/expired or was already used/);
  });

  it('only owners can invite, and never a third owner', async () => {
    await asOwner(`crewish${stamp()}@example.com`, 'crew');
    await expect(call('staffInvites', { action: 'create', email: 'x@example.com', role: 'owner' })).rejects.toThrow(/Only an owner/);
    await signOut(getAuth(app));
    await expect(call('staffInvites', { action: 'list' })).rejects.toThrow(/Only an owner/);
    await env.withSecurityRulesDisabled(async (c) => {
      const owners = (await getDocs(query(collection(c.firestore(), 'users'), where('role', '==', 'owner')))).size;
      expect(owners).toBeGreaterThanOrEqual(2); // two owners were made in these tests
    });
    await asOwner(); // a third owner record now exists in this test project, so owner invites are refused
    await expect(call('staffInvites', { action: 'create', email: `dad${stamp()}@example.com`, role: 'owner' })).rejects.toThrow(/already 2 owners/);
  });
});
