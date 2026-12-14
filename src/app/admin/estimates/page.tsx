'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { money } from '@/lib/jobs';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { statusLabel, townName, typesLabel } from '../format';
import { accuracyPct, type PreliminaryEstimate } from '../../../../shared/pricing';
import type { ProjectType } from '../../../../shared/estimateQuestions';
import styles from '../admin.module.css';

export default function EstimatesPage() {
  return (
    <StaffGate>
      {(staff) => <AdminShell active="/admin/estimates" staff={staff}>{isOfficeRole(staff.role) ? <Estimates staff={staff} /> : <p>Estimates are for office staff.</p>}</AdminShell>}
    </StaffGate>
  );
}

type Req = { id: string; ref: string; customerName: string; townSlug: string; projectTypes: ProjectType[]; status: string; estimate?: PreliminaryEstimate; staffQuote?: number | null; acceptedPrice?: number | null; createdAt: Timestamp | null };
type Test = { id: string; ref: string; projectTypes: ProjectType[]; townSlug: string; priority: boolean; photoCount: number; estimate: PreliminaryEstimate; createdAt: Timestamp | null };

function Estimates({ staff }: { staff: StaffUser }) {
  const [tab, setTab] = useState<'accuracy' | 'tests'>('accuracy');
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const [tests, setTests] = useState<Test[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const { db } = firebase();
    const a = onSnapshot(query(collection(db, 'estimateRequests'), orderBy('createdAt', 'desc'), limit(300)), (s) => setReqs(s.docs.map((d) => ({ ...(d.data() as Omit<Req, 'id'>), id: d.id }))), (e) => setError(friendlyAuthError(e)));
    const b = onSnapshot(query(collection(db, 'testEstimates'), orderBy('createdAt', 'desc'), limit(100)), (s) => setTests(s.docs.map((d) => ({ ...(d.data() as Omit<Test, 'id'>), id: d.id }))), (e) => setError(friendlyAuthError(e)));
    return () => { a(); b(); };
  }, []);

  // Compare the automatic estimate with the real number: accepted price if we have it, else our quote.
  const rows = useMemo(() => (reqs ?? []).filter((r) => r.estimate?.priced).map((r) => {
    const actual = r.acceptedPrice ?? r.staffQuote ?? null;
    return { r, actual, diff: accuracyPct(r.estimate, actual), inRange: actual != null && actual >= r.estimate!.low && actual <= r.estimate!.high };
  }), [reqs]);
  const compared = rows.filter((x) => x.diff !== null);
  const avg = compared.length ? Math.round(compared.reduce((s, x) => s + x.diff!, 0) / compared.length) : null;
  const avgAbs = compared.length ? Math.round(compared.reduce((s, x) => s + Math.abs(x.diff!), 0) / compared.length) : null;
  const within = compared.filter((x) => x.inRange).length;

  return (
    <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
      <div className={styles.panelHead} style={{ marginBottom: 0 }}>
        <h1 className={styles.h1}>Estimates</h1>
        <div className={styles.row}>
          <Link className="btn btn-primary" href="/estimate?test=1">Try the estimate form (test)</Link>
          {['owner', 'admin'].includes(staff.role) && <Link className="btn" href="/admin/settings">Pricing &amp; email</Link>}
        </div>
      </div>
      {error && <p className={styles.preview} role="alert">{error}</p>}
      <div className={styles.tabs} role="tablist">
        <button role="tab" className={styles.tab} aria-selected={tab === 'accuracy'} onClick={() => setTab('accuracy')}>Accuracy <span className={styles.tabCount}>{compared.length}</span></button>
        <button role="tab" className={styles.tab} aria-selected={tab === 'tests'} onClick={() => setTab('tests')}>Test estimates <span className={styles.tabCount}>{tests?.length ?? '–'}</span></button>
      </div>

      {tab === 'accuracy' && (
        <>
          <div className={styles.stats}>
            <div className={styles.stat}><span className={styles.statN}>{compared.length}</span><span className={styles.statL}>Compared</span><span className="muted" style={{ fontSize: '0.85rem' }}>requests with our quote or accepted price</span></div>
            <div className={styles.stat}><span className={styles.statN}>{avg === null ? '–' : `${avg > 0 ? '+' : ''}${avg}%`}</span><span className={styles.statL}>Average difference</span><span className="muted" style={{ fontSize: '0.85rem' }}>{avg === null ? 'no data yet' : avg > 0 ? 'estimates run low: raise prices' : avg < 0 ? 'estimates run high: lower prices' : 'on target'}</span></div>
            <div className={styles.stat}><span className={styles.statN}>{avgAbs === null ? '–' : `${avgAbs}%`}</span><span className={styles.statL}>Typical miss</span><span className="muted" style={{ fontSize: '0.85rem' }}>either direction</span></div>
            <div className={styles.stat}><span className={styles.statN}>{compared.length ? `${within}/${compared.length}` : '–'}</span><span className={styles.statL}>Inside the range</span><span className="muted" style={{ fontSize: '0.85rem' }}>real price fell in the range shown</span></div>
          </div>
          <section className={styles.panel}>
            <div className={styles.panelHead}><h2>Requests with an automatic estimate</h2><span className="muted">Add our quote or the accepted price on each request to compare</span></div>
            {!reqs ? <div className="skeleton" style={{ height: 80 }} /> : rows.length === 0 ? <p className="muted">No requests with an automatic estimate yet.</p> : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>Ref</th><th>Customer</th><th>Project</th><th>Estimate</th><th>Our quote</th><th>Accepted</th><th>Difference</th><th>Status</th></tr></thead>
                  <tbody>
                    {rows.map(({ r, diff, inRange }) => (
                      <tr key={r.id}>
                        <td className={styles.mono}><Link href={`/admin/lead?id=${r.id}`}>{r.ref}</Link></td>
                        <td>{r.customerName} <span className="muted">· {townName(r.townSlug)}</span></td>
                        <td>{typesLabel(r.projectTypes)}</td>
                        <td>{money(r.estimate!.low)}–{money(r.estimate!.high)}</td>
                        <td>{money(r.staffQuote ?? null)}</td>
                        <td>{money(r.acceptedPrice ?? null)}</td>
                        <td>{diff === null ? '–' : <span className={styles.status} data-s={inRange ? 'Completed' : 'On hold / delayed'}>{diff > 0 ? '+' : ''}{diff}%</span>}</td>
                        <td className="muted">{statusLabel[r.status] ?? r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <p className="muted" style={{ fontSize: '0.9rem' }}>Difference = real price compared with the middle of the range. +10% means the estimate was 10% too low. When a pattern shows up, adjust the rates under Pricing &amp; email.</p>
        </>
      )}

      {tab === 'tests' && (
        <section className={styles.panel}>
          <div className={styles.panelHead}><h2>Test estimates</h2><span className="muted">Never real leads. Nobody was contacted.</span></div>
          {!tests ? <div className="skeleton" style={{ height: 80 }} /> : tests.length === 0 ? (
            <p className="muted">No tests yet. Use <strong>Try the estimate form (test)</strong> to run through the form as a customer would. Tests land here instead of in Leads.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th>Test</th><th>When</th><th>Project</th><th>Town</th><th>Estimate</th><th>Priority</th><th>Photos</th><th></th></tr></thead>
                <tbody>
                  {tests.map((t) => (
                    <tr key={t.id}>
                      <td className={styles.mono}>{t.ref}</td>
                      <td className="muted">{t.createdAt?.toDate().toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' }) ?? ''}</td>
                      <td>{typesLabel(t.projectTypes)}</td>
                      <td>{townName(t.townSlug)}</td>
                      <td title={t.estimate.lines.map((l) => `${l.label}: ${money(l.amount)}`).join('\n')}>{t.estimate.priced ? `${money(t.estimate.low)}–${money(t.estimate.high)}` : 'after a visit'}</td>
                      <td>{t.priority ? 'Yes' : '–'}</td>
                      <td>{t.photoCount}</td>
                      <td><button className="btn" style={{ minHeight: 34 }} onClick={() => deleteDoc(doc(firebase().db, 'testEstimates', t.id)).catch((e) => setError(friendlyAuthError(e)))}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
