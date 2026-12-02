'use client';

import { useEffect, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { money, sendMessage, shareQuote, type Message } from '@/lib/jobs';
import type { Job } from '../../../../shared/jobs';
import styles from '../admin.module.css';

/** Office-only: what the customer sees in the portal (shared quote) and the message thread. */
export function CustomerPanel({ job, officeQuote, uid, me }: { job: Job; officeQuote: number | null; uid: string; me: string }) {
  const [shared, setShared] = useState<{ quote: number; note: string } | null | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [note, setNote] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const { db } = firebase();
    const a = onSnapshot(doc(db, 'jobs', job.id, 'shared', 'quote'), (s) => setShared(s.exists() ? { quote: s.get('quote'), note: s.get('note') ?? '' } : null), () => setShared(null));
    const b = onSnapshot(query(collection(db, 'jobs', job.id, 'messages'), orderBy('at', 'asc'), limit(200)), (s) => setMessages(s.docs.map((d) => ({ ...(d.data() as Omit<Message, 'id'>), id: d.id }))), () => {});
    return () => { a(); b(); };
  }, [job.id]);
  useEffect(() => { if (shared) setNote(shared.note); }, [shared]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages.length]);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(false); }
  }

  const email = job.customerEmail;
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}><h2>Customer portal</h2><span className="muted">What the customer sees at /portal</span></div>
      {!email ? (
        <p className="muted">Add the customer’s email to this job (Edit job) so they can sign in at <strong>/portal</strong> and see it.</p>
      ) : (
        <p className="muted" style={{ marginBottom: 12 }}>
          <strong style={{ color: 'var(--ink)' }}>{email}</strong> can sign in at <strong>/portal</strong> with an emailed link.
          They see the status, dates, address, description, updates <em>not</em> marked staff only, the quote below if shared, and messages.
        </p>
      )}

      <div className="grid grid-2" style={{ gap: 16 }}>
        <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
          <h3 style={{ fontSize: '1rem' }}>Quote</h3>
          {shared === undefined ? <p className="muted">Loading…</p> : shared ? (
            <>
              <p>Shared: <strong>{money(shared.quote)}</strong>{officeQuote != null && officeQuote !== shared.quote ? <span className={styles.flag} style={{ marginLeft: 8 }}>Job quote is now {money(officeQuote)}</span> : null}</p>
              <div className="field"><label htmlFor="qn">Note shown with the quote</label><textarea id="qn" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 60 }} placeholder="e.g. Includes two coats, all materials. Valid 30 days." /></div>
              <div className={styles.row}>
                {officeQuote != null && <button className="btn" disabled={busy} onClick={() => run(() => shareQuote(job.id, officeQuote, note, uid, me))}>Update to {money(officeQuote)}</button>}
                <button className="btn" disabled={busy} onClick={() => run(() => shareQuote(job.id, null, '', uid, me))}>Stop showing</button>
              </div>
            </>
          ) : officeQuote == null ? (
            <p className="muted">No quote on this job yet. Add one with Edit job.</p>
          ) : (
            <>
              <p className="muted">Not shown to the customer. Job quote: <strong style={{ color: 'var(--ink)' }}>{money(officeQuote)}</strong></p>
              <div className="field"><label htmlFor="qn">Note to show with it (optional)</label><textarea id="qn" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 60 }} placeholder="e.g. Includes two coats, all materials. Valid 30 days." /></div>
              <button className="btn btn-primary" style={{ justifySelf: 'start' }} disabled={busy || !email} onClick={() => run(() => shareQuote(job.id, officeQuote, note, uid, me))}>Show {money(officeQuote)} to the customer</button>
            </>
          )}
        </div>

        <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
          <h3 style={{ fontSize: '1rem' }}>Messages</h3>
          <ol className={styles.timeline} style={{ maxHeight: 320, overflowY: 'auto' }}>
            {messages.map((m) => (
              <li key={m.id} style={{ borderLeftColor: m.from === 'customer' ? 'var(--accent)' : 'var(--line)' }}>
                <span className="muted" style={{ fontSize: '0.85rem' }}>{m.from === 'customer' ? `Customer (${m.byName})` : m.byName}{m.at ? ` · ${m.at.toDate().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}</span>
                <span style={{ whiteSpace: 'pre-wrap' }}>{m.text}</span>
              </li>
            ))}
            {messages.length === 0 && <li className="muted">No messages yet.</li>}
            <li ref={end} aria-hidden="true" style={{ border: 0, padding: 0 }} />
          </ol>
          <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) run(async () => { await sendMessage(job.id, 'staff', uid, me, text); setText(''); }); }} style={{ display: 'grid', gap: 8 }}>
            <label htmlFor="reply" className="sr-only">Reply to the customer</label>
            <textarea id="reply" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Reply to the customer (they see your name)" style={{ minHeight: 60 }} />
            <button className="btn" style={{ justifySelf: 'end' }} disabled={busy || !text.trim()}>Send</button>
          </form>
        </div>
      </div>
      {error && <p className={styles.preview} role="alert" style={{ marginTop: 10 }}>{error}</p>}
    </section>
  );
}
