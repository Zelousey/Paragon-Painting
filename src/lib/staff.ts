'use client';

import { useEffect, useState } from 'react';
import { onIdTokenChanged, multiFactor, type User } from 'firebase/auth';
import { firebase, firebaseConfigured } from './firebase';

export type StaffState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: User; email: string; role: string | null; twoStep: boolean; enrolled: boolean };

export const STAFF_ROLES = ['owner', 'admin', 'estimator'];

/** The signed-in staff member, their role and whether this session used two-step sign-in. */
export function useStaff(): StaffState {
  const [state, setState] = useState<StaffState>({ status: firebaseConfigured ? 'loading' : 'signed-out' });
  useEffect(() => {
    if (!firebaseConfigured) return;
    const { auth } = firebase();
    return onIdTokenChanged(auth, async (user) => {
      if (!user || user.isAnonymous) return setState({ status: 'signed-out' });
      const t = await user.getIdTokenResult();
      const fb = t.claims.firebase as { sign_in_second_factor?: string } | undefined;
      setState({
        status: 'signed-in',
        user,
        email: user.email ?? '',
        role: typeof t.claims.role === 'string' ? t.claims.role : null,
        twoStep: Boolean(fb?.sign_in_second_factor),
        enrolled: multiFactor(user).enrolledFactors.length > 0,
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
    'auth/operation-not-allowed': 'Two-step sign-in is not switched on for this project yet.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
  };
  if (map[code]) return map[code];
  const msg = e instanceof Error ? e.message : '';
  return msg && msg.length < 200 ? msg.replace(/^Firebase: /, '') : 'Something went wrong. Please try again.';
}
