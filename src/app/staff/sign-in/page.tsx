'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { sendPasswordResetEmail, signInWithEmailAndPassword, getMultiFactorResolver, TotpMultiFactorGenerator, type MultiFactorResolver, type MultiFactorError } from 'firebase/auth';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { friendlyAuthError, useStaff } from '@/lib/staff';
import styles from '../staff.module.css';

export default function StaffSignIn() {
  const router = useRouter();
  const staff = useStaff();
  // Already signed in on this device (sessions last until "Sign out"): go straight to the dashboard.
  useEffect(() => { if (staff.status === 'signed-in' && staff.role) router.replace('/admin'); }, [staff, router]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [resolver, setResolver] = useState<MultiFactorResolver | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState('');

  // Forgot password: Firebase emails a reset link (from Firebase, so it works without the mailbox
  // set up). For privacy it says the same thing whether or not the email has an account.
  async function forgot() {
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { setError('Type your email above first, then tap “Forgot your password?”.'); return; }
    setError(''); setBusy(true);
    try {
      await sendPasswordResetEmail(firebase().auth, e);
      setResetSent(e);
    } catch (err) {
      if ((err as { code?: string }).code === 'auth/user-not-found') setResetSent(e); else setError(friendlyAuthError(err));
    } finally { setBusy(false); }
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await signInWithEmailAndPassword(firebase().auth, email.trim(), password);
      router.push('/admin');
    } catch (err) {
      if ((err as { code?: string }).code === 'auth/multi-factor-auth-required') {
        setResolver(getMultiFactorResolver(firebase().auth, err as MultiFactorError));
      } else setError(friendlyAuthError(err));
    } finally { setBusy(false); }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!resolver) return;
    setError(''); setBusy(true);
    try {
      const hint = resolver.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID) ?? resolver.hints[0];
      await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code.replace(/\s/g, '')));
      router.push('/admin');
    } catch (err) { setError(friendlyAuthError(err)); } finally { setBusy(false); }
  }

  if (!firebaseConfigured) return <section className="section"><div className="wrap"><p>Staff sign-in is not available in draft mode.</p></div></section>;

  return (
    <section className="section">
      <div className={`wrap ${styles.card}`}>
        <p className="eyebrow">Staff</p>
        {!resolver ? (
          <form onSubmit={signIn} className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
            <h1 className={styles.h}>Sign in</h1>
            <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="field"><label htmlFor="pw">Password</label><input id="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            {error && <p className={styles.err} role="alert">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
            {resetSent
              ? <p className={styles.ok} role="status">If <strong>{resetSent}</strong> has a staff account, we’ve emailed it a link to set a new password (from Firebase; check spam). Then sign in here with the new password.</p>
              : <button type="button" className={styles.linkBtn} onClick={forgot} disabled={busy}>Forgot your password?</button>}
            <p className="muted" style={{ fontSize: '0.9rem' }}>You’ll stay signed in on this device until you choose Sign out. On a shared computer, sign out when you’re done.</p>
            <p className="muted" style={{ fontSize: '0.9rem' }}>Staff accounts are created by the owner. Customers: use the <Link href="/portal">customer portal</Link> (no password needed) or <Link href="/estimate">get an estimate</Link>.</p>
          </form>
        ) : (
          <form onSubmit={verify} className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
            <h1 className={styles.h}>Enter your code</h1>
            <p className="muted">Open your authenticator app and enter the 6-digit code for Paragon Painting.</p>
            <div className="field"><label htmlFor="code">6-digit code</label><input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required value={code} onChange={(e) => setCode(e.target.value)} style={{ maxWidth: 180, letterSpacing: '0.2em', fontSize: '1.3rem' }} /></div>
            {error && <p className={styles.err} role="alert">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Checking…' : 'Verify'}</button>
          </form>
        )}
      </div>
    </section>
  );
}
