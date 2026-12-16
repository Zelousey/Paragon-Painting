'use client';

import { useEffect, useState } from 'react';
import { collection, doc, getCountFromServer, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { mergeMakeover, type MakeoverSettings as Settings } from '../../../shared/makeover';
import styles from './admin.module.css';

const month = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(0, 7);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(8);
const dollars = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

/** Settings → Color tool: switch the AI makeover on or off, set the limits, and see usage and cost. */
export function MakeoverSettings({ uid }: { uid: string }) {
  const [s, setS] = useState<Settings | null>(null);
  const [stats, setStats] = useState<{ count: number; today: number; failed: number } | null>(null);
  const [people, setPeople] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { db } = firebase();
    getDoc(doc(db, 'settings/makeover')).then((d) => setS(mergeMakeover(d.data()))).catch(() => setS(mergeMakeover(null)));
    getCountFromServer(collection(db, 'makeoverUsage')).then((c) => setPeople(c.data().count)).catch(() => setPeople(null));
    return onSnapshot(doc(db, `makeoverStats/${month()}`), (d) => setStats({ count: d.get('count') ?? 0, today: d.get(`days.${today()}`) ?? 0, failed: d.get('failed') ?? 0 }), () => setStats({ count: 0, today: 0, failed: 0 }));
  }, []);

  if (!s) return <section className={styles.panel}><div className="skeleton" style={{ height: 120 }} /></section>;
  const num = (k: keyof Settings, label: string, hint: string) => (
    <label className={styles.mkField}>
      <span>{label}</span>
      <input type="number" inputMode="numeric" min={0} value={s[k] as number} onChange={(e) => setS({ ...s, [k]: Math.max(0, Math.round(Number(e.target.value) || 0)) })} />
      <small className="muted">{hint}</small>
    </label>
  );

  async function save() {
    if (!s) return;
    setBusy(true); setMsg('');
    try {
      await setDoc(doc(firebase().db, 'settings/makeover'), { ...s, updatedAt: serverTimestamp(), updatedBy: uid });
      setMsg('Saved.');
    } catch {
      setMsg('That didn’t save. Check the numbers and try again.');
    } finally { setBusy(false); }
  }

  return (
    <section className={styles.panel} aria-labelledby="mk-h">
      <div className={styles.panelHead}><h2 id="mk-h">Color tool (AI pictures)</h2><span className="muted">Customers sign in with their email to make one</span></div>
      <div className={styles.mkStats}>
        <div><strong>{stats?.count ?? '…'}</strong><span>pictures this month</span></div>
        <div><strong>{stats ? dollars(stats.count * s.costCents) : '…'}</strong><span>estimated cost this month</span></div>
        <div><strong>{stats?.today ?? '…'}</strong><span>pictures today</span></div>
        <div><strong>{people ?? '…'}</strong><span>people have used it</span></div>
      </div>
      {stats && stats.failed > 0 && <p className="muted" style={{ fontSize: '0.9rem' }}>{stats.failed} tries this month didn’t work and weren’t counted.</p>}
      <label className={styles.mkToggle}>
        <input type="checkbox" checked={s.enabled} onChange={(e) => setS({ ...s, enabled: e.target.checked })} />
        <span><strong>Color tool pictures are {s.enabled ? 'on' : 'off'}</strong><br /><small className="muted">Off: customers can still pick colors, but can’t make a picture.</small></span>
      </label>
      <div className={styles.mkGrid}>
        {num('freePerAccount', 'Free pictures per person', 'In total, for each email address')}
        {num('perDay', 'Per person per day', '')}
        {num('perMonth', 'Per person per month', '')}
        {num('siteDay', 'Whole website per day', 'Stops all pictures for the day')}
        {num('siteMonth', 'Whole website per month', 'Stops all pictures for the month')}
        {num('costCents', 'Cost of one picture (cents)', 'Google charges about 4¢')}
      </div>
      <p className="muted" style={{ fontSize: '0.9rem' }}>Most it can cost in a month: {dollars(s.siteMonth * s.costCents)}. Staff and owner accounts don’t use up the per-person limits.</p>
      <div className="btn-row"><button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>{msg && <span className="muted" role="status">{msg}</span>}</div>
    </section>
  );
}
