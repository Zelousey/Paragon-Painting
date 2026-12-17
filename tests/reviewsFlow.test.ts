// Ratings and reviews end to end against the emulators.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInAnonymously, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

let app: FirebaseApp;
let env: RulesTestEnvironment;
const fns = () => getFunctions(app, 'us-east1');
const call = <T,>(name: string, data: unknown) => httpsCallable<unknown, T>(fns(), name)(data).then((r) => r.data);

async function signInAs(role: string) {
  const auth = getAuth(app);
  await signOut(auth);
  const email = `${role}${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const { user } = await createUserWithEmailAndPassword(auth, email, 'password123');
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-paragon/accounts:update', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: user.uid, customAttributes: JSON.stringify({ role }) }),
  });
  await signOut(auth);
  await signInWithEmailAndPassword(auth, email, 'password123');
}
async function linkFor(email: string) {
  let link = '';
  await env.withSecurityRulesDisabled(async (c) => {
    const mail = await getDocs(query(collection(c.firestore(), 'testOutbox'), where('to', '==', email)));
    const text = String(mail.docs[0]?.data().text ?? '');
    link = text.match(/review\?t=([A-Za-z0-9_-]+)/)?.[1] ?? '';
  });
  return link;
}

beforeAll(async () => {
  app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-paragon' }, 'reviews');
  connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFunctionsEmulator(fns(), '127.0.0.1', 5001);
  env = await initializeTestEnvironment({ projectId: 'demo-paragon', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
});
afterAll(async () => { await deleteApp(app); await env?.cleanup(); });

describe('ratings and reviews', () => {
  let token = '';
  it('a rating on a staff tablet; the opt-in emails a private link', async () => {
    await signInAs('crew');
    const r = await call<{ emailed: boolean }>('submitRating', { rating: 5, name: 'Dana Lee', email: 'dana.review@example.com', followUp: true });
    expect(r.emailed).toBe(true);
    token = await linkFor('dana.review@example.com');
    expect(token.length).toBeGreaterThan(30);
    // stars only, no email: nothing sent
    expect((await call<{ emailed: boolean }>('submitRating', { rating: 4 })).emailed).toBe(false);
  });
  it('ratings can’t be sent from outside a staff tablet', async () => {
    await signOut(getAuth(app));
    await expect(call('submitRating', { rating: 1 })).rejects.toThrow(/Paragon tablet/);
    await signInAnonymously(getAuth(app));
    await expect(call('submitRating', { rating: 1 })).rejects.toThrow(/Paragon tablet/);
  });
  it('the link opens the review with no account; a wrong link is refused', async () => {
    await signOut(getAuth(app));
    expect(await call('reviewInfo', { token })).toMatchObject({ rating: 5, name: 'Dana Lee', sent: false });
    await expect(call('reviewInfo', { token: 'x'.repeat(40) })).rejects.toThrow(/expired or isn’t valid/);
    await expect(call('submitReview', { token, rating: 5, text: 'Great work on our living room.', name: 'Dana Lee', town: 'Holland', consent: false })).resolves.toEqual({ ok: true });
  });
  it('without the customer’s OK it can’t go on the website; with it, an owner can approve and hide it', async () => {
    let id = '';
    await env.withSecurityRulesDisabled(async (c) => {
      const s = await getDocs(query(collection(c.firestore(), 'reviews'), where('name', '==', 'Dana Lee')));
      id = s.docs[0].id;
      expect(s.docs[0].data()).toMatchObject({ status: 'pending', text: 'Great work on our living room.', consent: false });
    });
    await signInAs('owner');
    await expect(call('moderateReview', { id, action: 'approve' })).rejects.toThrow(/didn’t agree/);
    await signOut(getAuth(app));
    await call('submitReview', { token, rating: 5, text: 'Great work on our living room.', name: 'Dana Lee', town: 'Holland', consent: true });
    await signInAs('estimator');
    await expect(call('moderateReview', { id, action: 'approve' })).rejects.toThrow(/Only an owner/);
    await signInAs('owner');
    await call('moderateReview', { id, action: 'approve' });
    const pub = await getDoc(doc(env.unauthenticatedContext().firestore(), 'publicReviews', id));
    expect(pub.data()).toMatchObject({ name: 'Dana L.', town: 'Holland', rating: 5, text: 'Great work on our living room.' });
    expect(Object.keys(pub.data()!).sort()).toEqual(['approvedAt', 'name', 'rating', 'text', 'town']); // no email
    // editing after approval takes it off the site until approved again
    await signOut(getAuth(app));
    await call('submitReview', { token, rating: 4, text: 'Changed my mind a bit.', name: 'Dana Lee', town: 'Holland', consent: true });
    expect((await getDoc(doc(env.unauthenticatedContext().firestore(), 'publicReviews', id))).exists()).toBe(false);
    await signInAs('owner');
    await call('moderateReview', { id, action: 'approve' });
    await call('moderateReview', { id, action: 'hide' });
    expect((await getDoc(doc(env.unauthenticatedContext().firestore(), 'publicReviews', id))).exists()).toBe(false);
  });
  it('private reviews (with emails) are office only; nobody writes reviews from a browser', async () => {
    const tok = (role: string) => ({ role, firebase: { sign_in_provider: 'password' } }) as unknown as TokenOptions;
    await assertSucceeds(getDocs(collection(env.authenticatedContext('o', tok('owner')).firestore(), 'reviews')));
    await assertFails(getDocs(collection(env.authenticatedContext('c', tok('crew')).firestore(), 'reviews')));
    await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), 'reviews')));
    await assertSucceeds(getDocs(collection(env.unauthenticatedContext().firestore(), 'publicReviews')));
    const { setDoc } = await import('firebase/firestore');
    await assertFails(setDoc(doc(env.authenticatedContext('o', tok('owner')).firestore(), 'publicReviews/fake'), { name: 'Fake', rating: 5, text: 'x' }));
  });
});
