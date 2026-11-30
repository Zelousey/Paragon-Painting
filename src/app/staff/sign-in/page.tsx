'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { signInWithEmailAndPassword, getMultiFactorResolver, TotpMultiFactorGenerator, type MultiFactorResolver, type MultiFactorError } from 'firebase/auth';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import styles from '../staff.module.css';

export default function StaffSignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [resolver, setResolver] = useState<MultiFactorResolver | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await signInWithEmailAndPassword(firebase().auth, email.trim(), password);
      router.push('/admin'); // signed in without two-step: the dashboard will ask them to set it up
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
            <p className="muted" style={{ fontSize: '0.9rem' }}>Staff accounts are created by the owner. Customers don’t need an account: <Link href="/estimate">get an estimate</Link>.</p>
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
