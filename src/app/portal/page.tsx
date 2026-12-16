'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { fmt, portalSignOut, sendPortalLink, usePortal } from '@/lib/portal';
import { RollerLoader } from '@/components/RollerLoader';
import { mainPhone } from '@/content/site';
import { jobLabel, statusText, type Job } from '../../../shared/jobs';
import styles from './portal.module.css';

export default function PortalPage() {
  const [state, finish] = usePortal();
  if (!firebaseConfigured) return <Shell><p>The customer portal isn’t available in draft mode.</p></Shell>;
  if (state.status === 'loading') return <Shell><RollerLoader label="Loading" /></Shell>;
  // Owners testing "View as: Customer": every job's customer page, in preview.
  if (state.status === 'staff') return <MyProjects email="" preview />;
  if (state.status === 'need-email') return <Shell><ConfirmEmail finish={finish} /></Shell>;
  if (state.status === 'signed-out') return <Shell><SignIn /></Shell>;
  return <MyProjects email={state.email} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <section className="section"><div className={`wrap ${styles.card}`}><p className="eyebrow">Customer portal</p>{children}</div></section>;
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await sendPortalLink(email); setSent(true); } catch (err) { setError(friendlyAuthError(err)); } finally { setBusy(false); }
  }
  if (sent) return (
    <div className="stack" style={{ '--gap': '14px' } as React.CSSProperties}>
      <h1 className={styles.h}>Check your email</h1>
      <p className={styles.ok}>We sent a sign-in link to <strong>{email.trim().toLowerCase()}</strong>. Open it on this phone or computer to see your projects. It can take a minute; check your spam folder too.</p>
      <button className="btn" onClick={() => setSent(false)}>Use a different email</button>
    </div>
  );
  return (
    <form onSubmit={submit} className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
      <h1 className={styles.h}>See your project</h1>
      <p>Check your project’s status and schedule, see updates from the crew, view your quote and message us. No password needed: we’ll email you a sign-in link.</p>
      <div className="field">
        <label htmlFor="email">The email you gave us</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {error && <p className={styles.err} role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
      <p className="muted" style={{ fontSize: '0.92rem' }}>No project with us yet? <Link href="/estimate">Get a free estimate</Link>.</p>
    </form>
  );
}

function ConfirmEmail({ finish }: { finish: (email: string) => Promise<void> }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await finish(email); } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      setError(code === 'auth/invalid-email' ? 'That isn’t the email the link was sent to.' : code === 'auth/invalid-action-code' || code === 'auth/expired-action-code' ? 'This link has expired or was already used. Ask for a new one below.' : friendlyAuthError(err));
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
      <h1 className={styles.h}>Confirm your email</h1>
      <p>For your security, type the email address this sign-in link was sent to.</p>
      <div className="field"><label htmlFor="cemail">Email</label><input id="cemail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      {error && <p className={styles.err} role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Signing in…' : 'Continue'}</button>
      <p className="muted" style={{ fontSize: '0.92rem' }}><a href="/portal">Send a new link instead</a></p>
    </form>
  );
}

function MyProjects({ email, preview = false }: { email: string; preview?: boolean }) {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => onSnapshot(
    preview ? collection(firebase().db, 'jobs') : query(collection(firebase().db, 'jobs'), where('customerEmail', '==', email)),
    (s) => setJobs(s.docs.map((d) => ({ ...(d.data() as Omit<Job, 'id'>), id: d.id })).filter((j) => j.status !== 'cancelled').sort((a, b) => b.number - a.number)),
    (e) => setError(friendlyAuthError(e)),
  ), [email, preview]);
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '20px', maxWidth: 820 } as React.CSSProperties}>
        {preview && <p className={styles.previewBar}>Customer view (preview). Customers sign in with their email and see only their own jobs; here you see every job. Open one to see exactly what its customer sees. <Link href="/admin">Back to the dashboard</Link></p>}
        <div className={styles.bar}>
          <div><p className="eyebrow">Customer portal</p><h1 className={styles.h}>Your projects</h1></div>
          {!preview && <button className="btn" onClick={() => portalSignOut()}>Sign out</button>}
        </div>
        {!preview && <p className="muted">Signed in as {email}</p>}
        {error && <p className={styles.err} role="alert">{error}</p>}
        {!jobs ? <RollerLoader label="Loading your projects" /> : jobs.length === 0 && preview ? (
          <div className={styles.panel}><p>No jobs yet. Once you create a job with the customer’s email on it, its customer page shows here.</p></div>
        ) : jobs.length === 0 ? (
          <div className={styles.panel}>
            <p>We don’t have a project under <strong>{email}</strong> yet.</p>
            <p className="muted">If you’ve talked to us about a job, call <a href={`tel:${mainPhone.tel}`}>{mainPhone.display}</a> and we’ll add this email to it. Or <Link href="/estimate">request an estimate</Link>.</p>
          </div>
        ) : (
          <ul className={styles.list}>
            {jobs.map((j) => (
              <li key={j.id}>
                <Link href={`/portal/job?id=${j.id}`} className={styles.job}>
                  <span className="muted">{jobLabel(j.number)}</span>
                  <strong style={{ fontSize: '1.1rem' }}>{j.title}</strong>
                  <span className={styles.status}>{statusText(j.status)}</span>
                  <span className="muted">{j.startDate ? `Starts ${fmt(j.startDate)}` : 'Start date to be scheduled'}{j.dueDate ? ` · estimated completion ${fmt(j.dueDate)}` : ''}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

