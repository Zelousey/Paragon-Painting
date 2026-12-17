'use client';

// Walk-throughs: the room maps for jobs and estimates. Start one here, or from a lead or a job.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { addDoc, collection, onSnapshot, orderBy, query, limit, type Timestamp } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { newWalkthroughDoc } from '@/lib/walkthroughs';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { ago } from '../format';
import { roomStatus, type Walkthrough } from '../../../../shared/walkthrough';
import styles from '../walkthrough/walkthrough.module.css';

export default function WalkthroughsPage() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/walkthroughs" staff={staff}><List staff={staff} /></AdminShell>}</StaffGate>;
}

type Row = Walkthrough & { updatedAt: Timestamp | null };

function List({ staff }: { staff: StaffUser }) {
  const office = isOfficeRole(staff.role);
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  // From tablet mode's "New walk-through": ready to type the customer's name.
  useEffect(() => { if (new URLSearchParams(window.location.search).get('new') === '1') document.querySelector<HTMLInputElement>('input[aria-label="Customer name"]')?.focus(); }, []);

  useEffect(() => onSnapshot(query(collection(firebase().db, 'walkthroughs'), orderBy('updatedAt', 'desc'), limit(100)),
    (s) => setRows(s.docs.map((d) => ({ ...(d.data() as Omit<Row, 'id'>), id: d.id })).filter((r) => r.status !== 'archived')),
    (e) => setError(friendlyAuthError(e))), []);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const ref = await addDoc(collection(firebase().db, 'walkthroughs'), newWalkthroughDoc({ customerName: name.trim(), address: address.trim() }, staff.uid));
      router.push(`/admin/walkthrough?id=${ref.id}`);
    } catch (err) { setError(friendlyAuthError(err)); setBusy(false); }
  }

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <div>
          <h1>Walk-throughs</h1>
          <p className={styles.sub}>Room-by-room plans: colors, finishes, prep and notes for each room.</p>
        </div>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {office && (
        <form className={`${styles.glass} ${styles.addBar}`} onSubmit={start}>
          <span className={styles.label} style={{ margin: 0 }}>New walk-through</span>
          <input aria-label="Customer name" placeholder="Customer name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          <input aria-label="Address" placeholder="Address" value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} />
          <button className="btn btn-primary" disabled={busy || (!name.trim() && !address.trim())}>{busy ? 'Starting…' : 'Start'}</button>
          <p className="muted" style={{ width: '100%', margin: 0 }}>For a customer who already sent a request, start it from their lead or job instead, so it stays linked to them.</p>
        </form>
      )}
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? (
        <div className={styles.glass} style={{ padding: 20 }}><p style={{ margin: 0 }}>No walk-throughs yet.</p></div>
      ) : (
        <div className={styles.grid}>
          {rows.map((r) => {
            const ready = r.rooms.filter((x) => ['ready', 'completed'].includes(roomStatus(x))).length;
            return (
              <Link key={r.id} href={`/admin/walkthrough?id=${r.id}`} className={`${styles.glass} ${styles.card}`} style={{ textDecoration: 'none', '--st': `var(--st-${r.rooms.length && ready === r.rooms.length ? 'ready' : r.rooms.length ? 'captured' : 'not_started'})` } as React.CSSProperties}>
                <h3>{r.customerName || r.title}</h3>
                <span className={styles.aka}>{r.address || 'No address'}</span>
                <span className={styles.line}>{r.rooms.length} room{r.rooms.length === 1 ? '' : 's'} · {ready} ready</span>
                <span className={styles.status}>Updated {ago(r.updatedAt?.toDate() ?? null)}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
