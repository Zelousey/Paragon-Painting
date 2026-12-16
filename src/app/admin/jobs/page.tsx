'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { displayName, useStaffDirectory } from '@/lib/jobs';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { townName } from '../format';
import { bucketOf, jobLabel, statusText, type Job, type JobBucket } from '../../../../shared/jobs';
import styles from '../admin.module.css';

export default function JobsPage() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/jobs" staff={staff}><JobsList staff={staff} /></AdminShell>}</StaffGate>;
}

const TABS: { id: JobBucket; label: string }[] = [
  { id: 'current', label: 'Current' },
  { id: 'future', label: 'Future' },
  { id: 'past', label: 'Past' },
];

function JobsList({ staff }: { staff: StaffUser }) {
  const office = isOfficeRole(staff.role);
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<JobBucket>('current');
  const people = useStaffDirectory();
  const [customerTip, setCustomerTip] = useState(false);
  useEffect(() => { setCustomerTip(new URLSearchParams(window.location.search).get('customer') === '1'); }, []);

  useEffect(() => {
    const base = collection(firebase().db, 'jobs');
    // Owners and staff both see every job (staff: "where everyone is working", owner 2026-12-16).
    return onSnapshot(base, (s) => setJobs(s.docs.map((d) => ({ ...(d.data() as Omit<Job, 'id'>), id: d.id }))), (e) => setError(friendlyAuthError(e)));
  }, []);

  const groups = useMemo(() => {
    const g: Record<JobBucket, Job[]> = { current: [], future: [], past: [] };
    for (const j of jobs ?? []) g[bucketOf(j)].push(j);
    g.current.sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9'));
    g.future.sort((a, b) => (a.startDate || '9').localeCompare(b.startDate || '9'));
    g.past.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
    return g;
  }, [jobs]);
  const shown = groups[tab];

  return (
    <>
      <div className={styles.panelHead} style={{ marginBottom: 0 }}>
        <h1 className={styles.h1}>Jobs</h1>
        {customerTip && <p className={styles.viewAsBar}>To see a job the way its customer does, open the job and tap <strong>See what the customer sees</strong>.</p>}
        {office && <Link className="btn btn-primary" href="/admin/jobs/edit?id=new">New job</Link>}
      </div>
      {error && <p className={styles.preview} role="alert">{error}</p>}
      <div className={styles.tabs} role="tablist" aria-label="Job lists">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={styles.tab} onClick={() => setTab(t.id)}>
            {t.label} <span className={styles.tabCount}>{jobs ? groups[t.id].length : '–'}</span>
          </button>
        ))}
      </div>
      {!jobs ? (
        <div className="stack">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 64 }} />)}</div>
      ) : shown.length === 0 ? (
        <section className={styles.panel}>
          <p className="muted">
            {tab === 'current' ? 'No jobs in progress.' : tab === 'future' ? 'No upcoming jobs.' : 'No finished jobs yet.'}
            {office && tab !== 'past' && <> Create one with <strong>New job</strong>, or from an estimate request on the Leads page.</>}
          </p>
        </section>
      ) : (
        <ul className={styles.jobList}>
          {shown.map((j) => (
            <li key={j.id}>
              <Link href={`/admin/job?id=${j.id}`} className={styles.jobRow}>
                <span className={styles.mono}>{jobLabel(j.number)}</span>
                <span className={styles.jobMain}>
                  <strong>{j.title}</strong>
                  <span className="muted">{j.customerName || 'No customer yet'}{j.townSlug ? ` · ${townName(j.townSlug)}` : ''}</span>
                </span>
                <span className={styles.jobMeta}>
                  <span className={styles.status} data-s={statusText(j.status)}>{statusText(j.status)}</span>
                  <span className="muted">
                    {j.startDate ? `Start ${j.startDate}` : 'No start date'}{j.dueDate ? ` · Due ${j.dueDate}` : ''}
                  </span>
                  <span className="muted">{j.assigned.length ? j.assigned.map((u) => displayName(people.find((p) => p.uid === u))).join(', ') : 'No crew assigned'}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
