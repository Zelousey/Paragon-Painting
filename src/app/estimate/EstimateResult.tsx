'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import { useScrollLock } from '@/lib/useScrollLock';
import { mainPhone } from '@/content/site';
import { CountUp } from '@/components/CountUp';
import { WaitTime } from '@/components/WaitTime';
import { ESTIMATE_DISCLAIMER, type PreliminaryEstimate } from '../../../shared/pricing';
import type { MailPreview } from '@/lib/submitEstimate';
import { saveEstimateImage } from '@/lib/estimateImage';
import { ColorPrompt } from './ColorPrompt';
import styles from './estimate.module.css';

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

// The owner's wording (2026-12-14) for what happens after a request is sent.
export const AFTER_SUBMIT =
  'Someone from our team will review your project and get back to you. We may reach out by text or arrange an in-person visit to provide a more accurate quote.';

/**
 * What the customer sees after sending: first a notice that the price is only an estimate (they
 * must acknowledge it), then the range and two follow-up choices.
 */
export function EstimateResult({ name, refNo, id, estimate, test, contactPref, photoCount, photoUrl, preview, summary, onAgain, recs, colorScene, email }: {
  name: string; refNo: string; id: string; estimate: PreliminaryEstimate | null; test: boolean; contactPref: string; photoCount: number;
  photoUrl?: string | null; preview?: MailPreview[] | null; summary?: { types: string[]; lines: { label: string; value: string }[] }; onAgain?: () => void;
  recs?: { area: string; product: string; why: string }[]; colorScene?: 'house' | 'room' | null; email?: string;
}) {
  const [saving, setSaving] = useState(false);
  async function saveImage() {
    if (!estimate) return;
    setSaving(true);
    try {
      await saveEstimateImage({ name: name.split(' ')[0], refNo, low: estimate.low, high: estimate.high, types: summary?.types ?? [], lines: summary?.lines ?? [], recs: recs ?? [], notIncluded: estimate.needsVisit });
    } catch { setError('The picture couldn’t be made on this device. A screenshot works too.'); } finally { setSaving(false); }
  }
  const [ack, setAck] = useState(false);
  const [sent, setSent] = useState<'' | 'more_accurate' | 'inspection'>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const dialogBtn = useRef<HTMLButtonElement>(null);
  const priced = !!estimate?.priced;
  const showModal = priced && !ack;
  useScrollLock(showModal);
  useEffect(() => { if (showModal) dialogBtn.current?.focus(); }, [showModal]);

  async function follow(choice: 'more_accurate' | 'inspection') {
    if (test) { setSent(choice); return; } // test mode: nothing is sent
    setBusy(true); setError('');
    try {
      await httpsCallable(firebase().functions, 'estimateFollowUp')({ id, choice, note });
      setSent(choice);
    } catch {
      setError(`That didn't go through. Please call us at ${mainPhone.display}.`);
    } finally { setBusy(false); }
  }

  return (
    <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
      {test && <p className={styles.testBar}>Test mode: this was not a real request. Nothing was sent to anyone.</p>}
      <section className={styles.success} aria-labelledby="done-h">
        <svg className={styles.doneIcon} viewBox="0 0 52 52" aria-hidden="true">
          <circle cx="26" cy="26" r="24" />
          <path d="M15 27l7 7 15-16" />
        </svg>
        <div>
          <p className={styles.kicker}>Request received{refNo ? ` · ${refNo}` : ''}</p>
          <h1 id="done-h" className={styles.h} tabIndex={-1}>{priced ? 'Your project estimate is ready!' : 'Your request is in!'}</h1>
        </div>
        {!priced && <p className={styles.successText}>Thank you, {name.split(' ')[0] || 'and welcome'}. {AFTER_SUBMIT}</p>}
      </section>

      {showModal && (
        <div className={styles.modalBack} role="presentation">
          <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="est-note-h">
            <h2 id="est-note-h">Before you see your price</h2>
            <p>{ESTIMATE_DISCLAIMER}</p>
            <button ref={dialogBtn} className="btn btn-primary" onClick={() => setAck(true)}>I understand, show my estimate</button>
          </div>
        </div>
      )}

      {priced && ack && estimate && (
        <section className={styles.result} aria-labelledby="est-h">
          <div className={styles.resultTop}>
            <div>
              <p id="est-h" className={styles.resultLabel}>Your preliminary estimate</p>
              <p className={styles.range} aria-label={`${money(estimate.low)} to ${money(estimate.high)}`}>
                <CountUp value={estimate.low} /><span className={styles.dash}> – </span><CountUp value={estimate.high} />
              </p>
              <p className={styles.resultNote}>An <strong>estimate, not a final price</strong>. It can change once we see the project in person.</p>
            </div>
            <button className={`btn ${styles.saveBtn}`} onClick={saveImage} disabled={saving}>{saving ? 'Making picture…' : 'Save as image'}</button>
          </div>
          <dl className={styles.facts}>
            {summary && <div><dt>Project</dt><dd>{summary.types.join(' + ')}</dd></div>}
            {refNo && <div><dt>Reference</dt><dd>{refNo}</dd></div>}
            {estimate.needsVisit.length > 0 && <div><dt>Checked on site</dt><dd>{estimate.needsVisit.join(' ')}</dd></div>}
          </dl>
          <WaitTime compact />
          {recs && recs.length > 0 && (
            <div className={styles.recs}>
              <p className={styles.recsHead}>What we’d recommend</p>
              <ul>{recs.map((r) => <li key={r.area}><strong>{r.area}:</strong> {r.product}. <span className="muted">{r.why}</span></li>)}</ul>
            </div>
          )}
          {summary && (
            <details className={styles.breakdown}>
              <summary>Your answers</summary>
              <ul>{summary.lines.map((l) => <li key={l.label}><span>{l.label}</span><span>{l.value}</span></li>)}</ul>
            </details>
          )}
          {test && (
            <details className={styles.breakdown}>
              <summary>How this was worked out (staff only)</summary>
              <ul>{estimate.lines.map((l, i) => <li key={i}><span>{l.label}</span><span>{money(l.amount)}</span></li>)}</ul>
              <p className="muted">Middle of the range: {money(estimate.total)} · pricing version {estimate.configVersion}</p>
            </details>
          )}
        </section>
      )}
      {(ack || !priced) && colorScene && <ColorPrompt scene={colorScene} email={email} />}

      {!priced && (
        <WaitTime />
      )}
      {!priced && (
        <p className="lede">{estimate?.needsVisit.join(' ') || ''} We’ll review your {photoCount} photo{photoCount === 1 ? '' : 's'} and reply by {contactPref.toLowerCase()}, usually within two business days.</p>
      )}

      {(ack || !priced) && !sent && (
        <section className={styles.next} aria-labelledby="next-h">
          <h2 id="next-h">What would you like to do next?</h2>
          {priced && <p className="muted">Thank you, {name.split(' ')[0] || 'and welcome'}. {AFTER_SUBMIT} We usually reply by {contactPref.toLowerCase()} within two business days.</p>}
          <div className="field">
            <label htmlFor="fu-note">Anything we should know? (optional)</label>
            <input id="fu-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. best days for a visit" />
          </div>
          <div className={styles.nextBtns}>
            <button className="btn btn-primary" disabled={busy} onClick={() => follow('more_accurate')}>Request a more accurate estimate</button>
            <button className="btn" disabled={busy} onClick={() => follow('inspection')}>Request an in-person inspection</button>
          </div>
          {error && <p className={styles.err} role="alert">{error}</p>}
        </section>
      )}
      {photoUrl && (
        <p className={styles.notice}>
          {photoCount ? 'Want to send more photos later? ' : 'When you have photos, add them here (we’ll also email you this link): '}
          <a href={photoUrl}>Add photos to this estimate</a>
        </p>
      )}
      {preview && preview.length > 0 && (
        <section className={styles.preview} aria-labelledby="pv-h">
          <h2 id="pv-h">Emails this would send (test mode: none were sent)</h2>
          {preview.map((m) => (
            <details key={m.to}>
              <summary><strong>{m.to}</strong> · {m.subject}</summary>
              <pre>{m.text}</pre>
            </details>
          ))}
        </section>
      )}
      {sent && (
        <p className={styles.notice} role="status">
          {sent === 'inspection' ? 'Got it. We’ll contact you to set up a time to see the project in person.' : 'Got it. We’ll review your photos and details and send you a more accurate estimate.'}
          {test ? ' (Test mode: nothing was sent.)' : ''}
        </p>
      )}
      <div className="btn-row">
        {onAgain ? <button className="btn" onClick={onAgain}>Start another test</button> : <Link className="btn" href="/work">Browse our work</Link>}
      </div>
    </div>
  );
}
