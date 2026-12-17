'use client';

import { useState } from 'react';
import { doc, serverTimestamp, updateDoc, type DocumentData } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { money } from '@/lib/jobs';
import { statusLabel } from '../format';
import { accuracyPct, type PreliminaryEstimate } from '../../../../shared/pricing';
import styles from '../admin.module.css';

const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.round(Number(v.replace(/[$,\s]/g, '')))));

/** The automatic estimate next to the staff review: status, our quote, the accepted price. */
export function LeadReview({ id, req, uid }: { id: string; req: DocumentData; uid: string }) {
  const est = (req.estimate ?? null) as PreliminaryEstimate | null;
  const [status, setStatus] = useState<string>(req.status ?? 'new');
  const [quote, setQuote] = useState(req.staffQuote != null ? String(req.staffQuote) : '');
  const [accepted, setAccepted] = useState(req.acceptedPrice != null ? String(req.acceptedPrice) : '');
  const [note, setNote] = useState<string>(req.staffNote ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const fu = req.followUp as { choice: string; note?: string; at?: { toDate(): Date } } | undefined;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const q = num(quote), a = num(accepted);
    if ((q !== null && Number.isNaN(q)) || (a !== null && Number.isNaN(a))) return setMsg('Prices must be numbers, like 4200.');
    setBusy(true); setMsg('');
    try {
      await updateDoc(doc(firebase().db, 'estimateRequests', id), { status, staffQuote: q, acceptedPrice: a, staffNote: note.slice(0, 2000), updatedAt: serverTimestamp(), updatedBy: uid });
      setMsg('Saved.');
    } catch (err) { setMsg(friendlyAuthError(err)); } finally { setBusy(false); }
  }

  const diff = accuracyPct(est, num(accepted) ?? num(quote));
  return (
    <div className="grid grid-2">
      <section className={styles.panel}>
        <h2 className={styles.h2}>Automatic estimate</h2>
        {!est ? <p className="muted">This request came in before automatic estimates were added.</p> : est.priced ? (
          <>
            <p className={styles.bigNum}>{money(est.low)} – {money(est.high)}</p>
            <p className="muted" style={{ marginBottom: 8 }}>Shown to the customer as a preliminary estimate{req.priority ? ', with priority scheduling' : ''}.</p>
            <ul className={styles.lines}>{est.lines.map((l, i) => <li key={i}><span>{l.label}</span><span>{money(l.amount)}</span></li>)}</ul>
          </>
        ) : <p>No automatic price: {est.needsVisit.join(' ')}</p>}
        {est && est.priced && est.needsVisit.length > 0 && <p className={styles.preview} style={{ marginTop: 8 }}>Checked on site: {est.needsVisit.join(' ')}</p>}
        {fu && (
          <p className={styles.preview} style={{ marginTop: 12 }}>
            <strong>Customer asked for {fu.choice === 'inspection' ? 'an in-person inspection' : 'a more accurate estimate'}</strong>
            {fu.at ? ` on ${fu.at.toDate().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}.{fu.note ? ` “${fu.note}”` : ''}
          </p>
        )}
      </section>
      <form className={styles.panel} onSubmit={save}>
        <h2 className={styles.h2}>Your review</h2>
        <div className={styles.formGrid}>
          <div className="field">
            <label htmlFor="st">Status</label>
            <select id="st" value={status} onChange={(e) => setStatus(e.target.value)}>
              {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="sq">Our quote ($)</label><input id="sq" inputMode="numeric" value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="e.g. 4200" /></div>
          <div className="field"><label htmlFor="ap">Accepted price ($)</label><input id="ap" inputMode="numeric" value={accepted} onChange={(e) => setAccepted(e.target.value)} placeholder="if they said yes" /></div>
        </div>
        <div className="field" style={{ marginTop: 12 }}><label htmlFor="sn">Notes (staff only)</label><textarea id="sn" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 70 }} /></div>
        {diff !== null && <p style={{ marginTop: 10 }}>Automatic estimate was <strong>{Math.abs(diff)}% {diff > 0 ? 'too low' : diff < 0 ? 'too high' : 'spot on'}</strong> compared with {num(accepted) != null ? 'the accepted price' : 'our quote'}.</p>}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save review'}</button>
          {msg && <span role="status">{msg}</span>}
        </div>
      </form>
    </div>
  );
}
