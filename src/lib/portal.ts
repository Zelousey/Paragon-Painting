'use client';

import { useEffect, useState } from 'react';
import { onIdTokenChanged, signInWithCustomToken, signOut } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { firebase, firebaseConfigured } from './firebase';

export type PortalState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'staff' }
  | { status: 'ready'; uid: string; email: string; name: string };

/** The customer's portal session (started by typing an emailed 6-digit code, see `portalSignIn`). */
export function usePortal(): [PortalState] {
  const [state, setState] = useState<PortalState>({ status: 'loading' });
  useEffect(() => {
    if (!firebaseConfigured) return setState({ status: 'signed-out' });
    return onIdTokenChanged(firebase().auth, async (u) => {
      if (!u || u.isAnonymous) return setState({ status: 'signed-out' });
      const t = await u.getIdTokenResult();
      if (t.claims.role) return setState({ status: 'staff' });
      // Only sessions started from an emailed code carry `portal` (functions/src/signInCode.ts).
      if (t.claims.portal === true && u.email) return setState({ status: 'ready', uid: u.uid, email: u.email.toLowerCase(), name: u.displayName ?? '' });
      setState({ status: 'signed-out' });
    });
  }, []);
  return [state];
}

const clean = (email: string) => email.trim().toLowerCase();

/** Emails a 6-digit code (it stays on the website: no link to open). */
export async function sendCode(email: string) {
  await httpsCallable(firebase().functions, 'sendSignInCode')({ email: clean(email) });
}

/** Checks the code and signs in to the customer portal. */
export async function portalSignIn(email: string, code: string) {
  const r = await httpsCallable<unknown, { signInToken: string }>(firebase().functions, 'verifySignInCode')({ email: clean(email), code, portal: true });
  await signInWithCustomToken(firebase().auth, r.data.signInToken);
}

/** A readable message from a failed callable. */
export function codeError(e: unknown, fallback: string) {
  const m = ((e as { message?: string }).message ?? '').replace(/\s*\[\d{3}\]$/, '');
  return m && !/^internal$/i.test(m.trim()) ? m : fallback;
}

export const portalSignOut = () => signOut(firebase().auth);

export const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
