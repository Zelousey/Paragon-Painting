// Colour tool sign-in by emailed code, against the emulators (emails land in testOutbox there).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

const FN = 'http://127.0.0.1:5001/demo-paragon/us-east1';
const call = async (name: string, data: unknown) =>
  (await fetch(`${FN}/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data }) })).json() as Promise<{ result?: Record<string, unknown>; error?: { status: string; message: string } }>;
const pic = { scene: 'house', image: 'A'.repeat(4000), mime: 'image/jpeg', choices: [{ part: 'Siding', code: 'SW 6244', name: 'Naval', hex: '#2F3D4C' }] };

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-paragon', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
  await env.clearFirestore();
});
afterAll(async () => { await env?.cleanup(); });

const AUTH = 'http://127.0.0.1:9099';
const authPost = async (path: string, body: unknown, admin = false) =>
  (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/${path}${admin ? '' : '?key=demo-key'}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(admin ? { authorization: 'Bearer owner' } : {}) }, body: JSON.stringify(body) })).json();
const claims = (t: string) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString('utf8'));

async function lastCode(email: string) {
  let code = '';
  await env.withSecurityRulesDisabled(async (c) => {
    const s = await getDocs(query(collection(c.firestore(), 'testOutbox'), where('to', '==', email)));
    const texts = s.docs.map((d) => d.get('subject') as string);
    code = texts.map((t) => /(\d{6})/.exec(t)?.[1] ?? '').filter(Boolean).at(-1) ?? '';
  });
  return code;
}

describe('colour tool code sign-in', () => {
  it('a right code gives a session that can make a picture; no session, no picture', async () => {
    const email = `code${Date.now()}@example.com`;
    expect((await call('makeoverPhoto', pic)).error?.status).toBe('UNAUTHENTICATED');
    expect((await call('sendSignInCode', { email })).result?.ok).toBe(true);
    const code = await lastCode(email);
    expect(code).toMatch(/^\d{6}$/);
    const v = await call('verifySignInCode', { email, code });
    const token = v.result?.token as string;
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    const r = await call('makeoverPhoto', { ...pic, session: token });
    expect(r.result?.image).toBe(pic.image);
    expect(typeof r.result?.left).toBe('number');
    // A code works once.
    expect((await call('verifySignInCode', { email, code })).error).toBeTruthy();
    // A made-up session does nothing.
    expect((await call('makeoverPhoto', { ...pic, session: 'f'.repeat(64) })).error?.status).toBe('UNAUTHENTICATED');
  });

  it('wrong codes are refused, and after 5 tries the code stops working', async () => {
    const email = `wrong${Date.now()}@example.com`;
    await call('sendSignInCode', { email });
    const code = await lastCode(email);
    const bad = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) expect((await call('verifySignInCode', { email, code: bad })).error?.status).toBe('PERMISSION_DENIED');
    expect((await call('verifySignInCode', { email, code })).error?.status).toBe('DEADLINE_EXCEEDED');
  });

  it('refuses a bad email and limits codes per email per day', async () => {
    expect((await call('sendSignInCode', { email: 'nope' })).error?.status).toBe('INVALID_ARGUMENT');
    const email = `many${Date.now()}@example.com`;
    for (let i = 0; i < 6; i++) await call('sendSignInCode', { email });
    expect((await call('sendSignInCode', { email })).error?.status).toBe('RESOURCE_EXHAUSTED');
  });

  it('portal: a right code signs the customer in with the portal mark, and the email verified', async () => {
    const email = `portal${Date.now()}@example.com`;
    await call('sendSignInCode', { email });
    const r = await call('verifySignInCode', { email, code: await lastCode(email), portal: true });
    const s = await authPost('accounts:signInWithCustomToken', { token: r.result?.signInToken, returnSecureToken: true });
    const c = claims(s.idToken);
    expect(c.portal).toBe(true);
    expect(c.email).toBe(email);
    expect(c.email_verified).toBe(true);
    expect(c.role).toBeUndefined();
  });

  it('portal: a password put on a customer’s email beforehand still never gets the mark', async () => {
    const email = `victim${Date.now()}@example.com`;
    await authPost('accounts:signUp', { email, password: 'stranger-pass', returnSecureToken: true });
    await call('sendSignInCode', { email });
    const r = await call('verifySignInCode', { email, code: await lastCode(email), portal: true });
    expect(claims((await authPost('accounts:signInWithCustomToken', { token: r.result?.signInToken, returnSecureToken: true })).idToken).portal).toBe(true);
    const stranger = await authPost('accounts:signInWithPassword', { email, password: 'stranger-pass', returnSecureToken: true });
    expect(claims(stranger.idToken).portal).toBeUndefined();
  });

  it('portal: a code never signs in to an owner or staff account', async () => {
    const email = `ownercode${Date.now()}@example.com`;
    const u = await authPost('accounts:signUp', { email, password: 'password123', returnSecureToken: true });
    await authPost('projects/demo-paragon/accounts:update', { localId: u.localId, customAttributes: JSON.stringify({ role: 'owner' }) }, true);
    await call('sendSignInCode', { email });
    const r = await call('verifySignInCode', { email, code: await lastCode(email), portal: true });
    expect(r.error?.status).toBe('FAILED_PRECONDITION');
    expect(r.result).toBeUndefined();
  });
});
