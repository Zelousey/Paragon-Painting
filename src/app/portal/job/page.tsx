'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query, where, type Timestamp } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { fmt, usePortal } from '@/lib/portal';
import { money, sendMessage, type Message } from '@/lib/jobs';
import { RollerLoader } from '@/components/RollerLoader';
import { mainPhone } from '@/content/site';
import { jobLabel, statusText, type Job } from '../../../../shared/jobs';
import styles from '../portal.module.css';

export default function PortalJobPage() {
  const [state] = usePortal();
  if (state.status === 'loading') return <section className="section"><div className="wrap"><RollerLoader label="Loading" /></div></section>;
  // Owners can preview a job the way its customer sees it (from the job page: "See what the customer sees").
  if (state.status === 'staff') return <Suspense fallback={<RollerLoader />}><ProjectView uid="" email="" preview /></Suspense>;
  if (state.status !== 'ready') return <section className="section"><div className="wrap"><p>Please <Link href="/portal">sign in to the customer portal</Link> first.</p></div></section>;
  return <Suspense fallback={<RollerLoader />}><ProjectView uid={state.uid} email={state.email} /></Suspense>;
}

type Update = { id: string; text: string; at: Timestamp | null };

function ProjectView({ uid, email, preview = false }: { uid: string; email: string; preview?: boolean }) {
  const id = useSearchParams().get('id') ?? '';
  const [job, setJob] = useState<Job | null>(null);
  const [quote, setQuote] = useState<{ quote: number; note: string } | null>(null);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!id) return;
    const { db } = firebase();
    const offs = [
      onSnapshot(doc(db, 'jobs', id), (s) => (s.exists() ? setJob({ ...(s.data() as Omit<Job, 'id'>), id: s.id }) : setError('Project not found.')), () => setError('This project isn’t linked to your email. If that seems wrong, give us a call.')),
      onSnapshot(doc(db, 'jobs', id, 'shared', 'quote'), (s) => setQuote(s.exists() ? { quote: s.get('quote'), note: s.get('note') ?? '' } : null), () => {}),
      onSnapshot(query(collection(db, 'jobs', id, 'activity'), where('internal', '==', false), orderBy('at', 'desc'), limit(50)), (s) => setUpdates(s.docs.map((d) => ({ id: d.id, text: d.get('text'), at: d.get('at') }))), () => {}),
      onSnapshot(query(collection(db, 'jobs', id, 'messages'), orderBy('at', 'asc'), limit(200)), (s) => setMessages(s.docs.map((d) => ({ ...(d.data() as Omit<Message, 'id'>), id: d.id }))), () => {}),
    ];
    return () => offs.forEach((f) => f());
  }, [id]);

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setError('');
    try { await sendMessage(id, 'customer', uid, job?.customerName || email, text); setText(''); }
    catch (err) { setError(friendlyAuthError(err)); } finally { setBusy(false); }
  }

  if (error && !job) return <section className="section"><div className="wrap"><p role="alert">{error}</p><p><Link href="/portal">← Your projects</Link></p></div></section>;
  if (!job) return <section className="section"><div className="wrap"><RollerLoader label="Loading your project" /></div></section>;

  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '18px', maxWidth: 820 } as React.CSSProperties}>
        {preview && <p className={styles.previewBar}>Customer view (preview). This is what {job.customerName || 'the customer'} sees for this job. <Link href={`/admin/job?id=${id}`}>Back to the job</Link></p>}
        <p className="eyebrow"><Link href={preview ? `/admin/job?id=${id}` : '/portal'}>{preview ? 'Back to the job' : 'Your projects'}</Link> / {jobLabel(job.number)}</p>
        <h1 className={styles.h}>{job.title}</h1>
        <span className={styles.status}>{statusText(job.status)}</span>

        <div className="grid grid-2">
          <div className={styles.panel}>
            <h2>Schedule</h2>
            <p>{job.startDate ? <>Start: <strong>{fmt(job.startDate)}</strong></> : 'Start date: to be scheduled'}</p>
            <p>{job.dueDate ? <>Estimated completion: <strong>{fmt(job.dueDate)}</strong></> : 'Completion date: to be confirmed'}</p>
            {job.completedAt && <p>Completed {fmt(job.completedAt.slice(0, 10))}</p>}
            <p className="muted">{job.address}</p>
          </div>
          <div className={styles.panel}>
            <h2>Your quote</h2>
            {quote ? (
              <>
                <p className={styles.price}>{money(quote.quote)}</p>
                {quote.note && <p style={{ whiteSpace: 'pre-wrap' }}>{quote.note}</p>}
              </>
            ) : <p className="muted">Your quote will appear here once it’s ready.</p>}
          </div>
        </div>

        {job.description && <div className={styles.panel}><h2>Project details</h2><p style={{ whiteSpace: 'pre-wrap' }}>{job.description}</p></div>}

        <div className={styles.panel}>
          <h2>Messages</h2>
          <ol className={styles.thread} aria-live="polite">
            {messages.length === 0 && <li className="muted">No messages yet. Questions about colors, timing or anything else? Ask here.</li>}
            {messages.map((m) => (
              <li key={m.id} className={styles.msg} data-mine={m.from === 'customer'}>
                {m.text}
                <span className={styles.meta}>{m.from === 'customer' ? 'You' : `${m.byName} · Paragon Painting`}{m.at ? ` · ${m.at.toDate().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}</span>
              </li>
            ))}
            <li ref={end} aria-hidden="true" style={{ listStyle: 'none' }} />
          </ol>
          {!preview && <form onSubmit={send} style={{ display: 'grid', gap: 8 }}>
            <label htmlFor="msg" className="sr-only">Message</label>
            <textarea id="msg" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Write a message to Paragon Painting" style={{ minHeight: 80 }} />
            {error && <p className={styles.err} role="alert">{error}</p>}
            <div className={styles.bar}>
              <span className="muted" style={{ fontSize: '0.88rem' }}>For anything urgent, call <a href={`tel:${mainPhone.tel}`}>{mainPhone.display}</a>.</span>
              <button className="btn btn-primary" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send'}</button>
            </div>
          </form>}
        </div>

        <div className={styles.panel}>
          <h2>Updates</h2>
          <ol className={styles.updates}>
            {updates.map((u) => (
              <li key={u.id}>
                <span className="muted" style={{ fontSize: '0.85rem' }}>{u.at?.toDate().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) ?? 'just now'}</span>
                <span>{u.text}</span>
              </li>
            ))}
            {updates.length === 0 && <li className="muted">No updates yet.</li>}
          </ol>
        </div>
      </div>
    </section>
  );
}
