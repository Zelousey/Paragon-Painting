'use client';

import { useEffect, useState } from 'react';
import { isSignInWithEmailLink, onIdTokenChanged, sendSignInLinkToEmail, signInWithEmailLink, signOut } from 'firebase/auth';
import { firebase, firebaseConfigured } from './firebase';

export type PortalState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'need-email' } // opened the link on a different device/browser: ask which email it was sent to
  | { status: 'staff' }
  | { status: 'ready'; uid: string; email: string; name: string };

const KEY = 'paragon.portalEmail';
const store = {
  get: () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } },
  set: (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } },
  clear: () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } },
};

/** The customer's portal session. Finishes an emailed sign-in link if the page was opened from one. */
export function usePortal(): [PortalState, (email: string) => Promise<void>] {
  const [state, setState] = useState<PortalState>({ status: 'loading' });

  async function finish(email: string) {
    const { auth } = firebase();
    await signInWithEmailLink(auth, email.trim().toLowerCase(), window.location.href);
    store.clear();
    window.history.replaceState(null, '', window.location.pathname);
  }

  useEffect(() => {
    if (!firebaseConfigured) return setState({ status: 'signed-out' });
    const { auth } = firebase();
    let finishing = false;
    if (isSignInWithEmailLink(auth, window.location.href)) {
      const saved = store.get();
      if (saved) { finishing = true; finish(saved).catch(() => setState({ status: 'need-email' })); }
      else setState({ status: 'need-email' });
    }
    return onIdTokenChanged(auth, async (u) => {
      if (!u || u.isAnonymous) return finishing ? undefined : setState((s) => (s.status === 'need-email' ? s : { status: 'signed-out' }));
      const t = await u.getIdTokenResult();
      if (t.claims.role) return setState({ status: 'staff' });
      // Only sessions started from an emailed link carry `portal` (see functions/src/authBlocking.ts).
      if (t.claims.portal === true && u.email) return setState({ status: 'ready', uid: u.uid, email: u.email.toLowerCase(), name: u.displayName ?? '' });
      setState({ status: 'signed-out' });
    });
  }, []);

  return [state, finish];
}

/** Emails a sign-in link. `path` is where the link opens (the portal, or the colour tool). */
export async function sendPortalLink(email: string, path = '/portal') {
  const clean = email.trim().toLowerCase();
  await sendSignInLinkToEmail(firebase().auth, clean, { url: `${window.location.origin}${path}`, handleCodeInApp: true });
  store.set(clean);
}

export const portalSignOut = () => signOut(firebase().auth);

export const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
