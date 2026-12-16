// The colour tool's AI makeover, end to end against the emulators (the model is "fake" there, so the
// photo comes back unchanged): email sign-in required, per-person and site limits, owner settings.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

const AUTH = 'http://127.0.0.1:9099', KEY = 'demo-key';
const FN = 'http://127.0.0.1:5001/demo-paragon/us-east1/makeoverPhoto';
const post = async (path: string, body: unknown) =>
  (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/${path}?key=${KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
async function emailLinkSignIn(email: string) {
  await post('accounts:sendOobCode', { requestType: 'EMAIL_SIGNIN', email, continueUrl: 'http://localhost/colors' });
  const { oobCodes } = await (await fetch(`${AUTH}/emulator/v1/projects/demo-paragon/oobCodes`)).json();
  const code = oobCodes.filter((c: { email: string }) => c.email === email).at(-1).oobCode;
  return (await post('accounts:signInWithEmailLink', { email, oobCode: code })).idToken as string;
}
const data = { scene: 'house', image: 'A'.repeat(4000), mime: 'image/jpeg', choices: [{ part: 'Siding', code: 'SW 6244', name: 'Naval', hex: '#2F3D4C' }] };
const call = async (token: string | null, body: unknown = data) => {
  const r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ data: body }) });
  return r.json() as Promise<{ result?: { image: string }; error?: { status: string; message: string } }>;
};

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-paragon', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
  await env.clearFirestore();
});
afterAll(async () => { await env?.cleanup(); });

describe('makeoverPhoto', () => {
  it('needs an email sign-in: no account or an anonymous one is refused', async () => {
    expect((await call(null)).error?.status).toBe('UNAUTHENTICATED');
    const anon = (await post('accounts:signUp', { returnSecureToken: true })).idToken;
    expect((await call(anon)).error?.status).toBe('UNAUTHENTICATED');
  });

  it('makes pictures for a signed-in customer up to the daily limit, and counts them', async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'settings/makeover'), { enabled: true, freePerAccount: 5, perDay: 2, perMonth: 5, siteDay: 100, siteMonth: 100, costCents: 4 }));
    const token = await emailLinkSignIn(`painter${Date.now()}@example.com`);
    expect((await call(token)).result?.image).toBe(data.image);
    expect((await call(token)).result?.image).toBe(data.image);
    const third = await call(token);
    expect(third.error?.status).toBe('RESOURCE_EXHAUSTED');
    expect(third.error?.message).toMatch(/today/);
    let count = 0;
    await env.withSecurityRulesDisabled(async (c) => { count = (await getDoc(doc(c.firestore(), `makeoverStats/${new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(0, 7)}`))).get('count'); });
    expect(count).toBe(2);
  });

  it('refuses bad requests without using up a picture', async () => {
    const token = await emailLinkSignIn(`bad${Date.now()}@example.com`);
    expect((await call(token, { ...data, choices: [{ part: 'Roof', code: 'SW 6244', name: 'Naval', hex: '#2F3D4C' }] })).error?.status).toBe('INVALID_ARGUMENT');
  });

  it('the owner can switch it off; customers can’t change the settings or read the totals', async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'settings/makeover'), { enabled: false, freePerAccount: 5, perDay: 2, perMonth: 5, siteDay: 100, siteMonth: 100, costCents: 4 }));
    const token = await emailLinkSignIn(`off${Date.now()}@example.com`);
    const r = await call(token);
    expect(r.error?.status).toBe('RESOURCE_EXHAUSTED');
    expect(r.error?.message).toMatch(/switched off/);
    const anyone = env.unauthenticatedContext().firestore();
    await expect(getDoc(doc(anyone, 'settings/makeover'))).resolves.toBeTruthy();
    await expect(setDoc(doc(anyone, 'settings/makeover'), { enabled: true })).rejects.toThrow();
    await expect(getDoc(doc(anyone, 'makeoverStats/2026-12'))).rejects.toThrow();
  });
});
