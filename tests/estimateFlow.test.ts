// Preliminary estimates end to end against the emulators: the price is calculated and stored, the
// customer's follow-up choice is recorded, staff test mode stays out of real leads, and staff can
// record their quote and the accepted price (accuracy tracking).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getStorage, connectStorageEmulator, ref, uploadBytes } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

let app: FirebaseApp;
let env: RulesTestEnvironment;
const img = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
type Res = { ref: string; id: string; test?: boolean; estimate: { low: number; high: number; priced: boolean; lines: unknown[] } };

const body = (draftId: string, extra: Record<string, unknown> = {}) => ({
  draftId, projectTypes: ['interior'], built: '1978-or-later',
  answers: { int_rooms: '3', int_size: 'Medium (bedroom)', int_surfaces: ['Walls', 'Ceilings'], int_condition: 'Needs sanding' },
  notes: '', contact: { name: 'Lee Test', email: `lee${Date.now()}@example.com`, phone: `774555${String(Date.now()).slice(-4)}`, address: '2 Oak St', town: 'holland', contactPref: 'Email', timeline: 'Flexible', heard: '' },
  smsConsent: false, source: null, priority: true, ...extra,
});
const fns = () => getFunctions(app, 'us-east1');
const call = <T,>(name: string, data: unknown) => httpsCallable<unknown, T>(fns(), name)(data).then((r) => r.data);

async function upload(uid: string, draft: string) {
  await uploadBytes(ref(getStorage(app), `estimate-uploads/${uid}/${draft}/1-room.jpg`), img, { contentType: 'image/jpeg' });
}
async function staffSignIn(role: string) {
  const auth = getAuth(app);
  const email = `${role}${Date.now()}@example.com`;
  const { user } = await createUserWithEmailAndPassword(auth, email, 'password123');
  await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-paragon/accounts:update`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: user.uid, customAttributes: JSON.stringify({ role }) }),
  });
  await signOut(auth);
  return (await signInWithEmailAndPassword(auth, email, 'password123')).user;
}

beforeAll(async () => {
  app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-paragon', storageBucket: 'demo-paragon.appspot.com' }, 'estflow');
  connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true });
  connectStorageEmulator(getStorage(app), '127.0.0.1', 9199);
  connectFunctionsEmulator(fns(), '127.0.0.1', 5001);
  env = await initializeTestEnvironment({ projectId: 'demo-paragon', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
});
afterAll(async () => { await deleteApp(app); await env?.cleanup(); });

describe('preliminary estimates', () => {
  let realId = '';
  it('a real request gets a price range, stored with the request', async () => {
    await signOut(getAuth(app));
    const { user } = await signInAnonymously(getAuth(app));
    await upload(user.uid, 'draft-est-real-01');
    const r = await call<Res>('submitEstimate', body('draft-est-real-01'));
    realId = r.id;
    // 3 × (475 + 125) = 1800, +5% sanding = 1890, +10% priority = 2079 → ±12% → range 1800–2350
    expect(r.estimate.priced).toBe(true);
    expect(r.estimate.low).toBe(1800);
    expect(r.estimate.high).toBe(2350);
    await env.withSecurityRulesDisabled(async (c) => {
      const all = await getDocs(collection(c.firestore(), 'estimateRequests'));
      const d = all.docs.find((x) => x.id === r.id)!.data();
      expect(d.estimate.low).toBe(1800);
      expect(d.priority).toBe(true);
    });
  });

  it('only the customer who sent it can ask for a more accurate estimate or an inspection', async () => {
    await expect(call('estimateFollowUp', { id: realId, choice: 'inspection', note: 'Weekdays after 3' })).resolves.toEqual({ ok: true });
    await signOut(getAuth(app));
    await signInAnonymously(getAuth(app)); // someone else
    await expect(call('estimateFollowUp', { id: realId, choice: 'more_accurate' })).rejects.toThrow(/could not find/i);
    await env.withSecurityRulesDisabled(async (c) => {
      const d = (await getDocs(collection(c.firestore(), 'estimateRequests'))).docs.find((x) => x.id === realId)!.data();
      expect(d.followUp.choice).toBe('inspection');
      expect(d.followUp.note).toBe('Weekdays after 3');
    });
  });

  it('test mode: refused for visitors, and staff tests never become leads', async () => {
    await signOut(getAuth(app));
    const anon = await signInAnonymously(getAuth(app));
    await upload(anon.user.uid, 'draft-est-test-01');
    await expect(call('submitEstimate', body('draft-est-test-01', { test: true }))).rejects.toThrow(/staff only/i);

    let before = -1;
    await env.withSecurityRulesDisabled(async (c) => { before = (await getDocs(collection(c.firestore(), 'estimateRequests'))).size; });
    expect(before).toBeGreaterThan(0);
    await signOut(getAuth(app));
    await staffSignIn('estimator');
    const r = await call<Res>('submitEstimate', body('draft-est-test-02', { test: true })); // no photos needed in test mode
    expect(r.test).toBe(true);
    expect(r.ref).toMatch(/^TEST-/);
    expect(r.estimate.priced).toBe(true);
    await env.withSecurityRulesDisabled(async (c) => {
      expect((await getDocs(collection(c.firestore(), 'estimateRequests'))).size).toBe(before);
      expect((await getDocs(collection(c.firestore(), 'testEstimates'))).docs.some((d) => d.id === r.id)).toBe(true);
    });
  });
});

describe('rules: staff review of a request', () => {
  const tok = (role: string) => ({ role, firebase: { sign_in_provider: 'password' } }) as unknown as TokenOptions;
  const review = (uid: string, extra: Record<string, unknown> = {}) => ({ status: 'quote_sent', staffQuote: 4200, acceptedPrice: null, staffNote: 'Walked it', updatedAt: serverTimestamp(), updatedBy: uid, ...extra });
  it('office staff record status, quote and accepted price; nothing else changes; crew cannot', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'estimateRequests/rv1'), { ref: 'EST-2026-0900', status: 'new', estimate: { low: 1000, high: 1300 } });
      await setDoc(doc(c.firestore(), 'testEstimates/t1'), { ref: 'TEST-1' });
    });
    const est = env.authenticatedContext('est1', tok('estimator')).firestore();
    await assertSucceeds(updateDoc(doc(est, 'estimateRequests/rv1'), review('est1')));
    await assertSucceeds(updateDoc(doc(est, 'estimateRequests/rv1'), review('est1', { status: 'accepted', acceptedPrice: 4000 })));
    await assertFails(updateDoc(doc(est, 'estimateRequests/rv1'), review('est1', { estimate: { low: 1, high: 2 } })));
    await assertFails(updateDoc(doc(est, 'estimateRequests/rv1'), review('est1', { staffQuote: 'lots' })));
    await assertFails(updateDoc(doc(est, 'estimateRequests/rv1'), review('est1', { status: 'whatever' })));
    const crew = env.authenticatedContext('crew1', tok('crew')).firestore();
    await assertFails(updateDoc(doc(crew, 'estimateRequests/rv1'), review('crew1')));
    await assertSucceeds(getDocs(collection(crew, 'testEstimates')));
    await assertFails(setDoc(doc(est, 'testEstimates/t2'), { ref: 'fake' }));
  });
  it('pricing: owner/admin edit it; anyone can read it (quick estimate); the mail password is unreachable', async () => {
    const own = env.authenticatedContext('own1', tok('owner')).firestore();
    await assertSucceeds(setDoc(doc(own, 'settings/pricing'), { config: { minimum: 600 }, updatedAt: serverTimestamp(), updatedBy: 'own1' }));
    const est = env.authenticatedContext('est1', tok('estimator')).firestore();
    await assertFails(setDoc(doc(est, 'settings/pricing'), { config: { minimum: 1 }, updatedAt: serverTimestamp(), updatedBy: 'est1' }));
    await assertSucceeds(getDoc(doc(est, 'settings/pricing')));
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'settings/pricing')));
    await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'settings/pricing'), { config: {}, updatedAt: serverTimestamp(), updatedBy: 'x' }));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'settings/notifications')));
    await assertFails(setDoc(doc(own, 'privateSettings/mail'), { pass: 'x' }));
    // Schedule availability: office staff set it, everyone reads it, nothing odd gets in.
    const av = (uid: string, extra: Record<string, unknown> = {}) => ({ status: 'busy', weeksMin: 4, weeksMax: 6, note: '', updatedAt: serverTimestamp(), updatedBy: uid, ...extra });
    await assertSucceeds(setDoc(doc(est, 'settings/availability'), av('est1')));
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'settings/availability')));
    await assertFails(setDoc(doc(est, 'settings/availability'), av('est1', { status: 'on vacation' })));
    await assertFails(setDoc(doc(est, 'settings/availability'), av('est1', { weeksMin: 6, weeksMax: 2 })));
    await assertFails(setDoc(doc(est, 'settings/availability'), av('est1', { weeksMax: 2.5 })));
    await assertFails(setDoc(doc(est, 'settings/availability'), av('est1', { extra: true })));
    await assertFails(setDoc(doc(env.authenticatedContext('crew1', tok('crew')).firestore(), 'settings/availability'), av('crew1')));
    await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'settings/availability'), av('anon')));
    await assertFails(getDocs(collection(own, 'privateSettings')));
  });
  it('priority follows the owner setting, checked on the server', async () => {
    const setPriority = (v: Record<string, unknown> | null) => env.withSecurityRulesDisabled(async (c) => {
      const d = doc(c.firestore(), 'settings/priority');
      if (v) await setDoc(d, v); else await setDoc(d, { enabled: true, pct: 10, note: '', hideWhenFull: true });
    });
    const send = async (draft: string) => {
      await signOut(getAuth(app));
      const { user } = await signInAnonymously(getAuth(app));
      await upload(user.uid, draft);
      return call<Res>('submitEstimate', body(draft));
    };
    // Off: a request that still says "priority" is priced and stored without it.
    await setPriority({ enabled: false, pct: 10, note: '', hideWhenFull: true });
    const off = await send('draft-est-prio-off');
    expect(off.estimate.low).toBe(1650); // 1890 × 0.88 = 1663 → 1650: no priority charge
    // On at 20%: the owner's % is used.
    await setPriority({ enabled: true, pct: 20, note: '', hideWhenFull: true });
    const on = await send('draft-est-prio-20');
    await env.withSecurityRulesDisabled(async (c) => {
      const all = (await getDocs(collection(c.firestore(), 'estimateRequests'))).docs;
      expect(all.find((x) => x.id === off.id)!.data().priority).toBe(false);
      expect(all.find((x) => x.id === on.id)!.data().priority).toBe(true);
    });
    expect(on.estimate.high).toBe(2550); // 1890 × 1.2 = 2268 × 1.12 = 2540 → 2550
    await setPriority(null);
  });
});
