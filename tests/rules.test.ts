// Firestore and Storage security rules, run against the local emulators.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, collection, getDocs } from 'firebase/firestore';
import { ref, uploadBytes, getBytes } from 'firebase/storage';

let env: RulesTestEnvironment;
// The token type only lists the common fields; the rules read sign_in_second_factor too.
const staffToken = (role: string, twoStep = true) => ({ role, firebase: { sign_in_provider: 'password', ...(twoStep ? { sign_in_second_factor: 'totp' } : {}) } }) as unknown as TokenOptions;
const anonToken = { firebase: { sign_in_provider: 'anonymous' } } as unknown as TokenOptions;
const img = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-paragon',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'estimateRequests/r1'), { ref: 'EST-2026-0001', status: 'new' });
    await setDoc(doc(c.firestore(), 'customers/c1'), { name: 'Pat', phone: '4135550123' });
    await setDoc(doc(c.firestore(), 'properties/p1'), { address: '1 Main St' });
    await setDoc(doc(c.firestore(), 'auditLog/a1'), { action: 'x' });
    await setDoc(doc(c.firestore(), 'publicProjects/x1'), { title: 'Kitchen' });
    await uploadBytes(ref(c.storage(), 'estimates/r1/originals/01-a.jpg'), img, { contentType: 'image/jpeg' });
  });
});

describe('Firestore: private records', () => {
  for (const path of ['estimateRequests/r1', 'customers/c1', 'properties/p1']) {
    it(`${path}: nobody without a staff role and two-step sign-in can read`, async () => {
      await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), path)));
      await assertFails(getDoc(doc(env.authenticatedContext('visitor', anonToken).firestore(), path)));
      await assertFails(getDoc(doc(env.authenticatedContext('crew1', staffToken('crew_member')).firestore(), path)));
      await assertFails(getDoc(doc(env.authenticatedContext('est1', staffToken('estimator', false)).firestore(), path)));
    });
    it(`${path}: staff with two-step sign-in can read`, async () => {
      await assertSucceeds(getDoc(doc(env.authenticatedContext('est1', staffToken('estimator')).firestore(), path)));
      await assertSucceeds(getDoc(doc(env.authenticatedContext('own1', staffToken('owner')).firestore(), path)));
    });
    it(`${path}: nobody can write from a browser, not even the owner`, async () => {
      await assertFails(setDoc(doc(env.authenticatedContext('own1', staffToken('owner')).firestore(), path), { status: 'accepted' }));
      await assertFails(setDoc(doc(env.authenticatedContext('visitor', anonToken).firestore(), path), { status: 'accepted' }));
    });
  }

  it('visitors cannot create estimate requests directly (must go through the function)', async () => {
    await assertFails(setDoc(doc(env.authenticatedContext('visitor', anonToken).firestore(), 'estimateRequests/new1'), { status: 'new' }));
  });

  it('listing leads: staff yes, visitors no', async () => {
    await assertFails(getDocs(collection(env.authenticatedContext('visitor', anonToken).firestore(), 'estimateRequests')));
    await assertSucceeds(getDocs(collection(env.authenticatedContext('est1', staffToken('estimator')).firestore(), 'estimateRequests')));
  });

  it('audit log: owner only, read only', async () => {
    await assertFails(getDoc(doc(env.authenticatedContext('adm1', staffToken('admin')).firestore(), 'auditLog/a1')));
    await assertSucceeds(getDoc(doc(env.authenticatedContext('own1', staffToken('owner')).firestore(), 'auditLog/a1')));
    await assertFails(setDoc(doc(env.authenticatedContext('own1', staffToken('owner')).firestore(), 'auditLog/a2'), { action: 'fake' }));
  });

  it('users: you read your own profile; a role cannot be self-assigned', async () => {
    await assertSucceeds(getDoc(doc(env.authenticatedContext('u1', anonToken).firestore(), 'users/u1')));
    await assertFails(getDoc(doc(env.authenticatedContext('u1', anonToken).firestore(), 'users/u2')));
    await assertFails(setDoc(doc(env.authenticatedContext('u1', anonToken).firestore(), 'users/u1'), { role: 'owner' }));
  });

  it('public portfolio is readable by anyone, writable by no browser', async () => {
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'publicProjects/x1')));
    await assertFails(setDoc(doc(env.authenticatedContext('own1', staffToken('owner')).firestore(), 'publicProjects/x2'), { title: 'x' }));
  });

  it('counters and rate limits are server-only', async () => {
    await assertFails(getDoc(doc(env.authenticatedContext('own1', staffToken('owner')).firestore(), 'counters/estimateRequests-2026')));
    await assertFails(setDoc(doc(env.authenticatedContext('v', anonToken).firestore(), 'rateLimits/x'), { count: 0 }));
  });
});

describe('Storage: estimate photo uploads', () => {
  const up = (uid: string | null, path: string, type = 'image/jpeg', data: Uint8Array = img) => {
    const ctx = uid ? env.authenticatedContext(uid, anonToken) : env.unauthenticatedContext();
    return uploadBytes(ref(ctx.storage(), path), data, { contentType: type });
  };

  it('a visitor can upload a photo into their own draft folder', async () => {
    await assertSucceeds(up('v1', 'estimate-uploads/v1/draft-12345/1-kitchen.jpg'));
  });
  it('but not into someone else\'s folder, nor signed out', async () => {
    await assertFails(up('v1', 'estimate-uploads/v2/draft-12345/1-kitchen.jpg'));
    await assertFails(up(null, 'estimate-uploads/v1/draft-12345/1-kitchen.jpg'));
  });
  it('only images, with safe names', async () => {
    await assertFails(up('v1', 'estimate-uploads/v1/draft-12345/1-page.html', 'text/html'));
    await assertFails(up('v1', 'estimate-uploads/v1/draft-12345/1-x.svg', 'image/svg+xml'));
    await assertFails(up('v1', 'estimate-uploads/v1/draft-12345/../../x.jpg'));
    await assertFails(up('v1', 'estimate-uploads/v1/bad/1-x.jpg'));
  });
  it('no overwriting and no reading back uploads', async () => {
    await assertSucceeds(up('v1', 'estimate-uploads/v1/draft-12345/2-a.jpg'));
    await assertFails(up('v1', 'estimate-uploads/v1/draft-12345/2-a.jpg'));
    await assertFails(getBytes(ref(env.authenticatedContext('v1', anonToken).storage(), 'estimate-uploads/v1/draft-12345/2-a.jpg')));
  });
  it('originals: staff with two-step sign-in read; nobody writes', async () => {
    const p = 'estimates/r1/originals/01-a.jpg';
    await assertFails(getBytes(ref(env.authenticatedContext('v1', anonToken).storage(), p)));
    await assertFails(getBytes(ref(env.authenticatedContext('e1', staffToken('estimator', false)).storage(), p)));
    await assertSucceeds(getBytes(ref(env.authenticatedContext('e1', staffToken('estimator')).storage(), p)));
    await assertFails(uploadBytes(ref(env.authenticatedContext('o1', staffToken('owner')).storage(), p), img, { contentType: 'image/jpeg' }));
  });
});
