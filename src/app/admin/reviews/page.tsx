'use client';

// Reviews: ratings from the tablet and written reviews from the emailed link. Nothing is on the website
// until an owner approves it, and only with the customer's OK.
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { ago } from '../format';
import { averageRating, publicName, type ReviewStatus } from '../../../../shared/reviews';
import styles from '../admin.module.css';

export default function ReviewsPage() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/reviews" staff={staff}>{isOfficeRole(staff.role) ? <Reviews staff={staff} /> : <p>Reviews are for the office.</p>}</AdminShell>}</StaffGate>;
}

type Review = {
  id: string; rating: number; name: string; email: string | null; text: string; town: string; consent: boolean; status: ReviewStatus;
  followUp: boolean; followUpSent: boolean; jobId: string | null; displayName?: string; createdAt: Timestamp | null; submittedAt?: Timestamp | null;
};
const TABS: { id: ReviewStatus; label: string }[] = [{ id: 'pending', label: 'Waiting' }, { id: 'approved', label: 'On the website' }, { id: 'hidden', label: 'Hidden' }];
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

function Reviews({ staff }: { staff: StaffUser }) {
  const canModerate = staff.role === 'owner' || staff.role === 'admin';
  const [rows, setRows] = useState<Review[] | null>(null);
  const [tab, setTab] = useState<ReviewStatus>('pending');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => onSnapshot(query(collection(firebase().db, 'reviews'), orderBy('createdAt', 'desc'), limit(300)),
    (s) => setRows(s.docs.map((d) => ({ ...(d.data() as Omit<Review, 'id'>), id: d.id }))), (e) => setError(friendlyAuthError(e))), []);

  const list = useMemo(() => (rows ?? []).filter((r) => r.status === tab), [rows, tab]);
  const all = rows ?? [];

  async function act(r: Review, action: 'approve' | 'hide') {
    setBusy(r.id); setError('');
    try { await httpsCallable(firebase().functions, 'moderateReview')({ id: r.id, action, displayName: names[r.id] ?? '' }); }
    catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(''); }
  }

  return (
    <>
      <h1 className={styles.h1}>Reviews</h1>
      <div className={styles.stats}>
        <div className={styles.stat}><span className={styles.statN}>{all.length ? averageRating(all).toFixed(1) : '–'}</span><span className={styles.statL}>Average rating</span><span className="muted" style={{ fontSize: '0.85rem' }}>{all.length} rating{all.length === 1 ? '' : 's'} from the tablet</span></div>
        <div className={styles.stat}><span className={styles.statN}>{all.filter((r) => r.text).length}</span><span className={styles.statL}>Written reviews</span><span className="muted" style={{ fontSize: '0.85rem' }}>from the emailed link</span></div>
        <div className={styles.stat}><span className={styles.statN}>{all.filter((r) => r.status === 'approved').length}</span><span className={styles.statL}>On the website</span><span className="muted" style={{ fontSize: '0.85rem' }}>approved, with the customer’s OK</span></div>
      </div>
      <p className="muted">Hand the tablet over at the end of a job: <Link href="/admin/rate">Customer rating screen</Link>. Customers who leave an email can get a link to write a review.</p>
      {error && <p className={styles.preview} role="alert">{error}</p>}
      <div className={styles.row} role="tablist" style={{ margin: '12px 0' }}>
        {TABS.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'btn btn-primary' : 'btn'} onClick={() => setTab(t.id)}>{t.label} ({all.filter((r) => r.status === t.id).length})</button>)}
      </div>
      {!rows ? <p className="muted">Loading…</p> : list.length === 0 ? <section className={styles.panel}><p className="muted" style={{ margin: 0 }}>Nothing here.</p></section> : (
        <div className="stack">
          {list.map((r) => (
            <section key={r.id} className={styles.panel}>
              <div className={styles.panelHead}>
                <h2 className={styles.h2} style={{ color: '#c88a1e', letterSpacing: 2 }} aria-label={`${r.rating} out of 5 stars`}>{stars(r.rating)}</h2>
                <span className="muted">{ago((r.submittedAt ?? r.createdAt)?.toDate() ?? null)}</span>
              </div>
              {r.text ? <p style={{ whiteSpace: 'pre-wrap' }}>“{r.text}”</p> : <p className="muted">Stars only{r.followUp ? (r.followUpSent ? ' · review link emailed' : ' · review link not sent (email not set up)') : ''}.</p>}
              <p className="muted" style={{ margin: 0 }}>
                {r.name || 'No name'}{r.town ? `, ${r.town}` : ''}{r.email ? ` · ${r.email}` : ''}{r.jobId && <> · <Link href={`/admin/job?id=${r.jobId}`}>Job</Link></>}
                {' · '}{r.consent ? <strong>May show on the website</strong> : 'Private (no OK to show it)'}
              </p>
              {canModerate && r.text && (
                <div className={styles.row} style={{ marginTop: 12 }}>
                  {r.consent && r.status !== 'approved' && (
                    <>
                      <input aria-label="Name shown on the website" value={names[r.id] ?? publicName(r.name)} maxLength={40} onChange={(e) => setNames({ ...names, [r.id]: e.target.value })} style={{ maxWidth: 220 }} />
                      <button type="button" className="btn btn-primary" disabled={busy === r.id} onClick={() => act(r, 'approve')}>Approve for the website</button>
                    </>
                  )}
                  {r.status !== 'hidden' && <button type="button" className="btn" disabled={busy === r.id} onClick={() => act(r, 'hide')}>{r.status === 'approved' ? 'Take off the website' : 'Hide'}</button>}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
