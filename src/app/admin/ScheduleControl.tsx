'use client';

import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { AVAILABILITY_STATUSES, HIDE_AFTER_DAYS, REMIND_AFTER_DAYS, STATUS_LABEL, STATUS_WEEKS, availabilityText, daysSince, isAvailability, type AvailabilityStatus } from '../../../shared/availability';
import styles from './admin.module.css';

/**
 * Today → "How busy are we?": office staff set the schedule status and wait in weeks. Customers see
 * it next to their estimate ("Estimated scheduling availability: approximately 2–4 weeks").
 */
export function ScheduleControl({ uid }: { uid: string }) {
  const [status, setStatus] = useState<AvailabilityStatus | null>(null);
  const [min, setMin] = useState(2);
  const [max, setMax] = useState(4);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState<string>('');
  const [loaded, setLoaded] = useState(false);
  const [age, setAge] = useState<number>(Infinity);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => onSnapshot(doc(firebase().db, 'settings/availability'), (snap) => {
    const d = snap.data();
    if (isAvailability(d)) {
      setStatus(d.status); setMin(d.weeksMin); setMax(d.weeksMax); setNote(typeof d.note === 'string' ? d.note : '');
      setSaved(availabilityText(d));
      setAge(daysSince((snap.get('updatedAt') as { toMillis?: () => number } | undefined)?.toMillis?.()));
    }
    setLoaded(true);
  }, () => setLoaded(true)), []);

  function pick(s: AvailabilityStatus) {
    setStatus(s); setMin(STATUS_WEEKS[s][0]); setMax(STATUS_WEEKS[s][1]); setMsg('');
  }

  async function save() {
    if (!status) return;
    if (max < min) { setMsg('The longest wait can’t be shorter than the shortest.'); return; }
    setBusy(true); setMsg('');
    try {
      await setDoc(doc(firebase().db, 'settings/availability'), { status, weeksMin: min, weeksMax: max, note: note.trim(), updatedAt: serverTimestamp(), updatedBy: uid });
      setMsg('Saved. Customers now see this next to their estimate.'); setAge(0);
    } catch {
      setMsg('That didn’t save. Check your signal and try again.');
    } finally { setBusy(false); }
  }

  const num = (v: string) => Math.max(0, Math.min(52, Math.round(Number(v) || 0)));
  return (
    <section className={styles.panel} aria-labelledby="sched-h" id="how-busy" data-alert={(loaded && age > REMIND_AFTER_DAYS) || undefined}>
      {loaded && age > REMIND_AFTER_DAYS && (
        <p className={styles.alertBar} role="alert">
          <strong>{age === Infinity ? 'Not set yet.' : `Last updated ${age} days ago.`}</strong>{' '}
          {age === Infinity || age > HIDE_AFTER_DAYS ? 'Customers don’t see a wait time until you pick one below.' : `Customers stop seeing it after ${HIDE_AFTER_DAYS} days.`} Tap how busy you are and Save.
        </p>
      )}
      <div className={styles.panelHead}><h2 id="sched-h">How busy are we?</h2><span className="muted">{!loaded ? '' : saved ? `Customers see: ${saved}` : 'Not set: customers see no wait time'}</span></div>
      <div className={styles.statusBtns} role="group" aria-label="Schedule status">
        {AVAILABILITY_STATUSES.map((s) => (
          <button key={s} type="button" data-status={s} aria-pressed={status === s} onClick={() => pick(s)}>{STATUS_LABEL[s]}</button>
        ))}
      </div>
      {status && (
        <div className={styles.schedRow}>
          <div className={styles.weeks} role="group" aria-label="Wait in weeks">
            <span>Wait</span>
            <input type="number" inputMode="numeric" min={0} max={52} value={min} aria-label="Shortest wait in weeks" onChange={(e) => setMin(num(e.target.value))} />
            <span>to</span>
            <input type="number" inputMode="numeric" min={0} max={52} value={max} aria-label="Longest wait in weeks" onChange={(e) => setMax(num(e.target.value))} />
            <span>weeks</span>
          </div>
          <label className={styles.schedNote}>Note for customers (optional)
            <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Booking exterior work for spring" />
          </label>
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      )}
      {msg && <p className="muted" role="status" style={{ marginTop: 10 }}>{msg}</p>}
    </section>
  );
}

/** Top of Today: a reminder when "How busy are we?" is unset or out of date (owner, 2026-12-16). */
export function BusyReminder() {
  const [age, setAge] = useState<number | null>(null);
  useEffect(() => onSnapshot(doc(firebase().db, 'settings/availability'),
    (snap) => setAge(isAvailability(snap.data()) ? daysSince((snap.get('updatedAt') as { toMillis?: () => number } | undefined)?.toMillis?.()) : Infinity),
    () => setAge(null)), []);
  if (age === null || age <= REMIND_AFTER_DAYS) return null;
  return (
    <a href="#how-busy" className={styles.alertBar} role="alert" style={{ display: 'block', textDecoration: 'none' }}>
      <strong>Update “How busy are we?”</strong> {age === Infinity ? 'It hasn’t been set yet, so customers see no wait time.' : `It was last updated ${age} days ago.`} Tap here.
    </a>
  );
}
