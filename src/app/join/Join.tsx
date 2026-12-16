'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { RollerLoader } from '@/components/RollerLoader';
import styles from '../staff/staff.module.css';

// The invitation link (functions/src/invites.ts): pick a name and password, and you're in.
type Info = { email: string; role: string; roleLabel: string; name: string };
const msg = (e: unknown) => {
  const m = ((e as { message?: string }).message ?? '').replace(/\s*\[\d{3}\]$/, '');
  return m && !/^internal$/i.test(m) ? m : 'Something went wrong. Ask the owner to send a new invitation.';
};

export function Join() {
  const token = useSearchParams().get('t') ?? '';
  const router = useRouter();
  const [info, setInfo] = useState<Info | null>(null);
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'busy' | 'bad'>('loading');

  useEffect(() => {
    if (!firebaseConfigured) { setState('bad'); setError('Not available in draft mode.'); return; }
    httpsCallable<unknown, Info>(firebase().functions, 'acceptInvite')({ token, action: 'info' })
      .then((r) => { setInfo(r.data); setName(r.data.name); setState('ready'); })
      .catch((e) => { setError(msg(e)); setState('bad'); });
  }, [token]);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Enter your name.');
    if (pw.length < 8) return setError('Choose a password of at least 8 characters.');
    if (pw !== pw2) return setError('The two passwords don’t match.');
    setError(''); setState('busy');
    try {
      await httpsCallable(firebase().functions, 'acceptInvite')({ token, action: 'accept', name, password: pw });
      await signInWithEmailAndPassword(firebase().auth, info!.email, pw);
      router.replace('/admin');
    } catch (er) { setError(msg(er)); setState('ready'); }
  }

  if (state === 'loading') return <RollerLoader label="Opening your invitation" />;
  if (state === 'bad') return <div className={styles.card}><h1 className={styles.h}>Invitation</h1><p className={styles.err} role="alert">{error}</p></div>;
  return (
    <div className={styles.card}>
      <p className="eyebrow">Paragon Painting</p>
      <form onSubmit={join} className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
        <h1 className={styles.h}>Welcome aboard</h1>
        <p>You’re invited as <strong>{info?.roleLabel}</strong> for <strong>{info?.email}</strong>. Choose a password and you’re ready to go.</p>
        <div className="field"><label htmlFor="jn">Your name</label><input id="jn" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <input type="email" autoComplete="username" value={info?.email ?? ''} readOnly hidden />
        <div className="field"><label htmlFor="jp">Choose a password</label><input id="jp" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /><span className="hint">At least 8 characters.</span></div>
        <div className="field"><label htmlFor="jp2">Type it again</label><input id="jp2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
        {error && <p className={styles.err} role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={state === 'busy'}>{state === 'busy' ? 'Setting up…' : 'Create my account'}</button>
      </form>
    </div>
  );
}
