'use client';

// Customer rating on the tablet: hand the tablet to the customer at the end of a job. Stars, and an
// optional email for a link to write a review. Never required. Works only on a signed-in staff tablet.
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { StaffGate } from '../StaffGate';
import { jobLabel, type Job } from '../../../../shared/jobs';
import styles from './rate.module.css';

export default function RatePage() {
  return <StaffGate>{() => <Suspense fallback={null}><Rate /></Suspense>}</StaffGate>;
}

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

function Rate() {
  const params = useSearchParams();
  const [jobId, setJobId] = useState(params.get('job') ?? '');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [rating, setRating] = useState(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [followUp, setFollowUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<null | { emailed: boolean }>(null);

  useEffect(() => onSnapshot(query(collection(firebase().db, 'jobs'), where('status', 'in', ['in_progress', 'scheduled', 'completed'])),
    (s) => setJobs(s.docs.map((d) => ({ ...(d.data() as Omit<Job, 'id'>), id: d.id })).sort((a, b) => b.number - a.number).slice(0, 30)), () => {}), []);

  // After "thank you", get ready for the next customer.
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => { setDone(null); setRating(0); setName(''); setEmail(''); setFollowUp(false); }, 12000);
    return () => clearTimeout(t);
  }, [done]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await httpsCallable<unknown, { emailed: boolean }>(firebase().functions, 'submitRating')({ rating, name, email, followUp: followUp && !!email.trim(), jobId: jobId || null });
      setDone({ emailed: r.data.emailed });
    } catch (err) { setError(friendlyAuthError(err)); } finally { setBusy(false); }
  }

  return (
    <main className={styles.page}>
      <div className={styles.staffBar}>
        <Link href="/admin/tablet">← Tablet home</Link>
        <label>For job{' '}
          <select value={jobId} onChange={(e) => setJobId(e.target.value)} aria-label="Which job (for staff)">
            <option value="">Not linked to a job</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{jobLabel(j.number)} · {j.customerName || j.title}</option>)}
          </select>
        </label>
      </div>
      <section className={styles.panel} aria-live="polite">
        {done ? (
          <div className={styles.thanks}>
            <p className={styles.brand}>Paragon Painting</p>
            <h1>Thank you!</h1>
            <p>{done.emailed ? 'We’ve emailed you a link in case you’d like to write a few words. It’s completely optional.' : 'We really appreciate you taking a moment.'}</p>
            <button type="button" className={styles.primary} onClick={() => setDone(null)}>Done</button>
          </div>
        ) : (
          <form onSubmit={send}>
            <p className={styles.brand}>Paragon Painting</p>
            <h1>How did we do?</h1>
            <div className={styles.stars} role="radiogroup" aria-label="Your rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}: ${WORDS[n]}`} className={styles.star} data-on={n <= rating} onClick={() => setRating(n)}>★</button>
              ))}
            </div>
            <p className={styles.word}>{rating ? WORDS[rating] : 'Tap a star'}</p>
            <div className={styles.fields}>
              <input aria-label="First name (optional)" placeholder="First name (optional)" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
              <input aria-label="Email (optional)" type="email" inputMode="email" placeholder="Email (optional)" value={email} maxLength={254} onChange={(e) => { setEmail(e.target.value); if (!e.target.value) setFollowUp(false); }} autoComplete="email" />
            </div>
            <label className={styles.optin}>
              <input type="checkbox" checked={followUp} disabled={!email.trim()} onChange={(e) => setFollowUp(e.target.checked)} />
              <span>Email me a link to write a review (optional, no account needed)</span>
            </label>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.primary} disabled={!rating || busy}>{busy ? 'Sending…' : 'Send'}</button>
            <p className={styles.small}>We use your email only for this. Nothing is posted online unless you say so.</p>
          </form>
        )}
      </section>
    </main>
  );
}
