// The voice walk-through function against the emulators (model set to "fake": the text is read as JSON
// ops, so everything around the model is tested: who may call it, input limits, output checking).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInAnonymously, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

let app: FirebaseApp;
let env: RulesTestEnvironment;
const fns = () => getFunctions(app, 'us-east1');
const parse = (data: unknown) => httpsCallable<unknown, { ops: { action: string; surface: string; color: string }[] }>(fns(), 'walkthroughParse')(data).then((r) => r.data);

async function signInAs(role: string) {
  const auth = getAuth(app);
  await signOut(auth);
  const email = `${role}${Date.now()}@example.com`;
  const { user } = await createUserWithEmailAndPassword(auth, email, 'password123');
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-paragon/accounts:update', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: user.uid, customAttributes: JSON.stringify({ role }) }),
  });
  await signOut(auth);
  await signInWithEmailAndPassword(auth, email, 'password123');
}

beforeAll(async () => {
  app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-paragon' }, 'wtparse');
  connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFunctionsEmulator(fns(), '127.0.0.1', 5001);
  env = await initializeTestEnvironment({ projectId: 'demo-paragon', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
  await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'walkthroughs/wt1'), { title: 'Test', rooms: [] }); });
});
afterAll(async () => { await deleteApp(app); await env?.cleanup(); });

describe('walkthroughParse', () => {
  it('owner and office staff get checked ops back', async () => {
    await signInAs('estimator');
    const ops = JSON.stringify([{ action: 'update', spoken: 'kitchen', surface: 'walls', color: 'Sage' }, { action: 'drop_tables' }, { action: 'update', surface: 'roof' }]);
    const r = await parse({ id: 'wt1', text: ops, rooms: [{ id: 'k', name: 'Kitchen', aliases: ['<script>'], surfaces: { walls: { include: true, color: 'White' } } }] });
    expect(r.ops).toHaveLength(2);
    expect(r.ops[0]).toMatchObject({ action: 'update', surface: 'walls', color: 'Sage' });
    expect(r.ops[1].surface).toBe('');
  });
  it('plain words in test mode give no ops (no model here)', async () => {
    await signInAs('owner');
    expect((await parse({ id: 'wt1', text: 'kitchen walls sage' })).ops).toEqual([]);
  });
  it('refuses crew, visitors and signed-out callers', async () => {
    await signInAs('crew');
    await expect(parse({ id: 'wt1', text: 'hi' })).rejects.toThrow(/owner or office staff/);
    await signOut(getAuth(app));
    await signInAnonymously(getAuth(app));
    await expect(parse({ id: 'wt1', text: 'hi' })).rejects.toThrow(/owner or office staff/);
    await signOut(getAuth(app));
    await expect(parse({ id: 'wt1', text: 'hi' })).rejects.toThrow(/owner or office staff/);
  });
  it('refuses empty text, bad ids and unknown walk-throughs', async () => {
    await signInAs('owner');
    await expect(parse({ id: 'wt1', text: '   ' })).rejects.toThrow(/Nothing to understand/);
    await expect(parse({ id: '../users/x', text: 'hi' })).rejects.toThrow(/Nothing to understand/);
    await expect(parse({ id: 'nope', text: 'hi' })).rejects.toThrow(/not found/);
  });
});
