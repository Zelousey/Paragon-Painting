'use client';

import Link from 'next/link';
import { useState } from 'react';
import { multiFactor, signOut, TotpMultiFactorGenerator, type TotpSecret } from 'firebase/auth';
import QRCode from 'qrcode';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, useStaff } from '@/lib/staff';
import styles from '../staff.module.css';

// Set up two-step sign-in with an authenticator app (Google Authenticator, Microsoft
// Authenticator, 1Password, etc.). Required before any customer data can be seen.
export default function TwoStepSetup() {
  const staff = useStaff();
  const [secret, setSecret] = useState<TotpSecret | null>(null);
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function start() {
    if (staff.status !== 'signed-in') return;
    setError(''); setBusy(true);
    try {
      const session = await multiFactor(staff.user).getSession();
      const s = await TotpMultiFactorGenerator.generateSecret(session);
      setSecret(s);
      setQr(await QRCode.toDataURL(s.generateQrCodeUrl(staff.email, 'Paragon Painting'), { margin: 1, width: 220 }));
    } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(false); }
  }

  async function finish(e: React.FormEvent) {
    e.preventDefault();
    if (staff.status !== 'signed-in' || !secret) return;
    setError(''); setBusy(true);
    try {
      await multiFactor(staff.user).enroll(TotpMultiFactorGenerator.assertionForEnrollment(secret, code.replace(/\s/g, '')), 'Authenticator app');
      setDone(true);
      await signOut(firebase().auth); // the next sign-in uses the code, which unlocks staff access
    } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(false); }
  }

  return (
    <section className="section">
      <div className={`wrap ${styles.card}`}>
        <p className="eyebrow">Staff · Security</p>
        <h1 className={styles.h}>Two-step sign-in</h1>
        {done ? (
          <div className="stack">
            <p>Done. From now on you’ll sign in with your password <strong>and</strong> a code from your app.</p>
            <Link className="btn btn-primary" href="/staff/sign-in">Sign in again</Link>
          </div>
        ) : staff.status === 'loading' ? (
          <p className="muted">Loading…</p>
        ) : staff.status === 'signed-out' ? (
          <p>Please <Link href="/staff/sign-in">sign in</Link> first.</p>
        ) : staff.enrolled ? (
          <p>Two-step sign-in is already set up for {staff.email}. <Link href="/admin">Go to the dashboard</Link>.</p>
        ) : !secret ? (
          <div className="stack">
            <p>Customer names, addresses and photos are only visible to staff who sign in with a code from an authenticator app on their phone (for example Google Authenticator or Microsoft Authenticator). Install one, then continue.</p>
            {error && <p className={styles.err} role="alert">{error}</p>}
            <button className="btn btn-primary" onClick={start} disabled={busy}>{busy ? 'Preparing…' : 'Set up my authenticator app'}</button>
          </div>
        ) : (
          <form onSubmit={finish} className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
            <p>1. In your authenticator app, add an account and scan this code:</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {qr && <img src={qr} width={220} height={220} alt="QR code for your authenticator app" className={styles.qr} />}
            <p className="muted" style={{ fontSize: '0.92rem' }}>Can’t scan? Enter this key instead: <code className={styles.key}>{secret.secretKey}</code></p>
            <div className="field"><label htmlFor="code">2. Enter the 6-digit code the app shows</label><input id="code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} style={{ maxWidth: 180, letterSpacing: '0.2em', fontSize: '1.3rem' }} /></div>
            {error && <p className={styles.err} role="alert">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Checking…' : 'Turn on two-step sign-in'}</button>
          </form>
        )}
      </div>
    </section>
  );
}
