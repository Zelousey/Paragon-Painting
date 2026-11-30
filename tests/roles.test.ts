// claimOwner / setStaffRole refuse everything they should, against the emulators.
// (The success path needs a real two-step sign-in, which the Auth emulator can't produce for
// authenticator apps; it is checked by hand on the real project.)
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInAnonymously, signOut } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';

let app: FirebaseApp;
const call = (name: string, data?: unknown) => httpsCallable(getFunctions(app, 'us-east1'), name)(data);

beforeAll(() => {
  app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-paragon' }, 'roles');
  connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFunctionsEmulator(getFunctions(app, 'us-east1'), '127.0.0.1', 5001);
});
afterAll(async () => { await deleteApp(app); });

describe('claimOwner', () => {
  it('refuses signed-out and anonymous callers', async () => {
    await signOut(getAuth(app));
    await expect(call('claimOwner')).rejects.toThrow(/sign in/i);
    await signInAnonymously(getAuth(app));
    await expect(call('claimOwner')).rejects.toThrow(/sign in/i);
  });
  it('refuses an email that is not on the owner list', async () => {
    await createUserWithEmailAndPassword(getAuth(app), `intruder${Date.now()}@example.com`, 'pass-word-123');
    await expect(call('claimOwner')).rejects.toThrow(/not on the owner list/);
  });
  it('refuses the listed owner email without two-step sign-in', async () => {
    await createUserWithEmailAndPassword(getAuth(app), 'owner@example.com', 'pass-word-123');
    await expect(call('claimOwner')).rejects.toThrow(/two-step/);
  });
});

describe('setStaffRole', () => {
  it('refuses anyone who is not the owner', async () => {
    await createUserWithEmailAndPassword(getAuth(app), `staff${Date.now()}@example.com`, 'pass-word-123');
    await expect(call('setStaffRole', { email: 'owner@example.com', role: 'admin' })).rejects.toThrow(/Only the owner/);
  });
});
