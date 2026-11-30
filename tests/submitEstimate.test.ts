// End to end against the emulators: a visitor signs in anonymously, uploads photos, submits.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously, signOut } from 'firebase/auth';
import { getStorage, connectStorageEmulator, ref, uploadBytes } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

let app: FirebaseApp;
let env: RulesTestEnvironment;
const img = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

const request = (draftId: string, phone = '(413) 555-0199', email = 'sam@example.com') => ({
  draftId,
  projectTypes: ['interior', 'trim'],
  built: 'before-1978',
  answers: { int_rooms: '2', trim_doors: '4', int_color: 'Light to dark' },
  notes: 'Two bedrooms',
  contact: { name: 'Sam Test', email, phone, address: '9 Elm St', town: 'brimfield', contactPref: 'Phone call', timeline: 'Within a month', heard: '' },
  smsConsent: true,
  source: 'YS04',
});

beforeAll(async () => {
  app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-paragon', storageBucket: 'demo-paragon.appspot.com' }, 'e2e');
  connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true });
  connectStorageEmulator(getStorage(app), '127.0.0.1', 9199);
  connectFunctionsEmulator(getFunctions(app, 'us-east1'), '127.0.0.1', 5001);
  env = await initializeTestEnvironment({ projectId: 'demo-paragon', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
  await env.clearFirestore();
});
afterAll(async () => { await deleteApp(app); await env?.cleanup(); });

const submit = (data: unknown) => httpsCallable<unknown, { ref: string }>(getFunctions(app, 'us-east1'), 'submitEstimate')(data);

describe('submitEstimate', () => {
  it('stores the request, customer, property, photos and an audit line', async () => {
    const { user } = await signInAnonymously(getAuth(app));
    const draft = 'draft-e2e-0001';
    for (const [i, name] of ['bedroom.jpg', 'hall.png'].entries()) {
      await uploadBytes(ref(getStorage(app), `estimate-uploads/${user.uid}/${draft}/${i + 1}-${name}`), img, { contentType: name.endsWith('png') ? 'image/png' : 'image/jpeg' });
    }
    const res = await submit(request(draft));
    expect(res.data.ref).toMatch(/^EST-\d{4}-0001$/);

    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      const reqs = await getDocs(query(collection(db, 'estimateRequests'), where('ref', '==', res.data.ref)));
      expect(reqs.size).toBe(1);
      const r = reqs.docs[0].data();
      expect(r.status).toBe('new');
      expect(r.photoCount).toBe(2);
      expect(r.photos[0].path).toMatch(new RegExp(`^estimates/${reqs.docs[0].id}/originals/01-bedroom.jpg$`));
      expect(r.leadSafeFlag).toBe(true);
      expect(r.answers).toEqual({ int_rooms: '2', trim_doors: '4', int_color: 'Light to dark' });
      expect(r).not.toHaveProperty('address'); // the address lives only in properties
      const cust = (await getDocs(collection(db, 'customers'))).docs;
      expect(cust).toHaveLength(1);
      expect(cust[0].data().phone).toBe('4135550199');
      expect(cust[0].data().smsConsent.granted).toBe(true);
      const props = (await getDocs(collection(db, 'properties'))).docs;
      expect(props[0].data().address).toBe('9 Elm St');
      const audit = (await getDocs(collection(db, 'auditLog'))).docs.map((d) => d.data());
      expect(audit.some((a) => a.action === 'estimate.submitted' && a.details.ref === res.data.ref)).toBe(true);
    });
  });

  it('refuses a request with no photos', async () => {
    await signInAnonymously(getAuth(app));
    await expect(submit(request('draft-e2e-empty', '4135550111', 'a@example.com'))).rejects.toThrow(/photos did not arrive/);
  });

  it('refuses invalid input with a readable message', async () => {
    await expect(submit({ ...request('draft-e2e-0003'), contact: { name: '' } })).rejects.toThrow(/name/i);
  });

  it('refuses signed-out callers', async () => {
    await signOut(getAuth(app));
    await expect(submit(request('draft-e2e-0004'))).rejects.toThrow(/reload/i);
  });

  it('limits repeated submissions from the same phone number', async () => {
    const phone = '4135550177';
    for (let i = 0; i < 4; i++) {
      const { user } = await signInAnonymously(getAuth(app));
      const draft = `draft-limit-${i}0000`;
      await uploadBytes(ref(getStorage(app), `estimate-uploads/${user.uid}/${draft}/1-a.jpg`), img, { contentType: 'image/jpeg' });
      const p = submit(request(draft, phone, `limit${i}@example.com`));
      if (i < 3) await expect(p).resolves.toBeTruthy();
      else await expect(p).rejects.toThrow(/several requests/);
      await signOut(getAuth(app));
    }
  });
});
