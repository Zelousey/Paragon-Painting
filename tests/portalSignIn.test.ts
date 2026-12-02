// The markPortalSession sign-in check, end to end against the Auth + Functions emulators:
// only email-link sessions get `portal`, even when a stranger put a password on the account first.
import { describe, expect, it } from 'vitest';

const AUTH = 'http://127.0.0.1:9099';
const KEY = 'demo-key';
const post = async (path: string, body: unknown) =>
  (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/${path}?key=${KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
const claims = (t: string) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString('utf8'));

async function emailLinkSignIn(email: string) {
  await post('accounts:sendOobCode', { requestType: 'EMAIL_SIGNIN', email, continueUrl: 'http://localhost/portal' });
  const { oobCodes } = await (await fetch(`${AUTH}/emulator/v1/projects/demo-paragon/oobCodes`)).json();
  const code = oobCodes.filter((c: { email: string }) => c.email === email).at(-1).oobCode;
  return post('accounts:signInWithEmailLink', { email, oobCode: code });
}

describe('portal sign-in marking', () => {
  it('an email-link sign-in gets the portal mark, and keeps it when the session refreshes', async () => {
    const r = await emailLinkSignIn(`new${Date.now()}@example.com`);
    expect(claims(r.idToken).portal).toBe(true);
    const refreshed = await (await fetch(`${AUTH}/securetoken.googleapis.com/v1/token?key=${KEY}`, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=refresh_token&refresh_token=${r.refreshToken}`,
    })).json();
    expect(claims(refreshed.id_token).portal).toBe(true);
  });

  it('a password put on a customer’s email beforehand never gets the mark', async () => {
    const email = `victim${Date.now()}@example.com`;
    const anon = await post('accounts:signUp', { returnSecureToken: true });
    expect(claims(anon.idToken).portal).toBeUndefined(); // anonymous sessions (estimate form) still work, unmarked
    await post('accounts:update', { idToken: anon.idToken, email, password: 'stranger-pass', returnSecureToken: true });
    const victim = await emailLinkSignIn(email);
    expect(claims(victim.idToken).portal).toBe(true);
    const stranger = await post('accounts:signInWithPassword', { email, password: 'stranger-pass', returnSecureToken: true });
    expect(claims(stranger.idToken).email_verified).toBe(true); // the email is verified now…
    expect(claims(stranger.idToken).portal).toBeUndefined(); // …but the password session can't use the portal
  });
});
