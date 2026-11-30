// Firestore and Storage security rules, run against the local emulators.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, query, where, serverTimestamp } from 'firebase/firestore';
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
    await setDoc(doc(c.firestore(), 'publicProjects/x1'), { title: 'Kitchen', published: true });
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

  it('published portfolio is readable by anyone; incomplete edits are refused even for the owner', async () => {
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

describe('Firestore: portfolio projects', () => {
  const project = (uid: string, extra: Record<string, unknown> = {}) => ({
    slug: 'lake-deck', title: 'Lake deck', type: 'exterior', services: ['decks-and-fences'], townSlug: 'sturbridge',
    completed: '2026-07', size: 'Large', summary: 'Deck repaint', photos: [{ src: '/projects/a.webp', kind: 'after', caption: '' }],
    published: true, featured: true, order: 1, updatedAt: serverTimestamp(), updatedBy: uid, ...extra,
  });
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'publicProjects/pub'), { title: 'Published', published: true });
      await setDoc(doc(c.firestore(), 'publicProjects/draft'), { title: 'Draft', published: false });
    });
  });

  it('anyone reads published projects; drafts only by editors', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anon, 'publicProjects/pub')));
    await assertFails(getDoc(doc(anon, 'publicProjects/draft')));
    await assertSucceeds(getDocs(query(collection(anon, 'publicProjects'), where('published', '==', true))));
    await assertFails(getDocs(collection(anon, 'publicProjects')));
    await assertSucceeds(getDoc(doc(env.authenticatedContext('o1', staffToken('owner')).firestore(), 'publicProjects/draft')));
    await assertSucceeds(getDoc(doc(env.authenticatedContext('e1', staffToken('estimator')).firestore(), 'publicProjects/draft')));
  });

  it('owner and admin with two-step can create, edit and delete', async () => {
    const own = env.authenticatedContext('o1', staffToken('owner')).firestore();
    await assertSucceeds(setDoc(doc(own, 'publicProjects/new1'), project('o1')));
    await assertSucceeds(setDoc(doc(own, 'publicProjects/new1'), project('o1', { townSlug: 'holland' })));
    const adm = env.authenticatedContext('a1', staffToken('admin')).firestore();
    await assertSucceeds(setDoc(doc(adm, 'publicProjects/new2'), project('a1', { townSlug: null, completed: '' })));
    await assertSucceeds(deleteDoc(doc(adm, 'publicProjects/new2')));
  });

  it('estimators, visitors and editors without two-step cannot edit', async () => {
    await assertFails(setDoc(doc(env.authenticatedContext('e1', staffToken('estimator')).firestore(), 'publicProjects/x'), project('e1')));
    await assertFails(setDoc(doc(env.authenticatedContext('o1', staffToken('owner', false)).firestore(), 'publicProjects/x'), project('o1')));
    await assertFails(setDoc(doc(env.authenticatedContext('v', anonToken).firestore(), 'publicProjects/x'), project('v')));
    await assertFails(deleteDoc(doc(env.authenticatedContext('v', anonToken).firestore(), 'publicProjects/pub')));
  });

  it('rejects bad data: unknown fields, bad slug/type/town, someone else as author', async () => {
    const own = env.authenticatedContext('o1', staffToken('owner')).firestore();
    await assertFails(setDoc(doc(own, 'publicProjects/x'), project('o1', { price: 5000 })));
    await assertFails(setDoc(doc(own, 'publicProjects/x'), project('o1', { slug: '../hack' })));
    await assertFails(setDoc(doc(own, 'publicProjects/x'), project('o1', { type: 'roofing' })));
    await assertFails(setDoc(doc(own, 'publicProjects/x'), project('o1', { townSlug: '12 Elm St, Holland' })));
    await assertFails(setDoc(doc(own, 'publicProjects/x'), project('o1', { completed: 'last summer' })));
    await assertFails(setDoc(doc(own, 'publicProjects/x'), project('someone-else')));
  });
});

describe('Storage: portfolio photos', () => {
  const put = (uid: string | null, token: TokenOptions | undefined, path: string, type = 'image/webp') => {
    const ctx = uid ? env.authenticatedContext(uid, token) : env.unauthenticatedContext();
    return uploadBytes(ref(ctx.storage(), path), img, { contentType: type });
  };
  it('owner/admin with two-step upload; anyone reads', async () => {
    await assertSucceeds(put('o1', staffToken('owner'), 'public/projects/p1/after-1.webp'));
    await assertSucceeds(getBytes(ref(env.unauthenticatedContext().storage(), 'public/projects/p1/after-1.webp')));
  });
  it('others cannot upload; no overwrite; images only', async () => {
    await assertFails(put('e1', staffToken('estimator'), 'public/projects/p1/a.webp'));
    await assertFails(put('o1', staffToken('owner', false), 'public/projects/p1/b.webp'));
    await assertFails(put('v', anonToken, 'public/projects/p1/c.webp'));
    await assertSucceeds(put('o1', staffToken('owner'), 'public/projects/p1/d.webp'));
    await assertFails(put('o1', staffToken('owner'), 'public/projects/p1/d.webp'));
    await assertFails(put('o1', staffToken('owner'), 'public/projects/p1/e.html', 'text/html'));
  });
});
