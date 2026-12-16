'use client';

import { useEffect, useState } from 'react';
import { onIdTokenChanged, type User } from 'firebase/auth';
import { firebase, firebaseConfigured } from './firebase';

export type StaffState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: User; email: string; role: string | null };

export const STAFF_ROLES = ['owner', 'admin', 'estimator', 'crew'];
export const OFFICE_ROLES = ['owner', 'admin', 'estimator'];
export const isOfficeRole = (r: string | null) => !!r && OFFICE_ROLES.includes(r);
// Owner = running the business (leads, estimates, pricing, staff). "admin" accounts count as owners.
export const isOwnerRole = (r: string | null) => r === 'owner' || r === 'admin';
/** What people see for a role: Owner or Staff. */
export const roleLabel = (r: string | null) => (isOwnerRole(r) ? 'Owner' : r === 'crew' ? 'Staff' : r === 'estimator' ? 'Estimator' : 'No access');

/** The signed-in staff member and their role. */
export function useStaff(): StaffState {
  const [state, setState] = useState<StaffState>({ status: firebaseConfigured ? 'loading' : 'signed-out' });
  useEffect(() => {
    if (!firebaseConfigured) return;
    const { auth } = firebase();
    return onIdTokenChanged(auth, async (user) => {
      if (!user || user.isAnonymous) return setState({ status: 'signed-out' });
      const t = await user.getIdTokenResult();
      setState({
        status: 'signed-in',
        user,
        email: user.email ?? '',
        role: typeof t.claims.role === 'string' ? t.claims.role : null,
      });
    });
  }, []);
  return state;
}

export function friendlyAuthError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-credential': 'Email or password is not right.',
    'auth/wrong-password': 'Email or password is not right.',
    'auth/user-not-found': 'Email or password is not right.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/invalid-verification-code': 'That code is not right. Use the current 6-digit code from your app.',
    'auth/requires-recent-login': 'For safety, sign out and sign back in, then try again.',
    'auth/operation-not-allowed': 'This sign-in method is not switched on in Firebase.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/unauthorized-continue-uri': 'This website’s address isn’t on Firebase’s list of allowed sites yet (Firebase → Authentication → Settings → Authorized domains).',
    'auth/unauthorized-domain': 'This website’s address isn’t on Firebase’s list of allowed sites yet (Firebase → Authentication → Settings → Authorized domains).',
  };
  if (map[code]) return map[code];
  const msg = e instanceof Error ? e.message : '';
  return msg && msg.length < 200 ? msg.replace(/^Firebase: /, '') : 'Something went wrong. Please try again.';
}
