'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDocs, onSnapshot, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { displayName, today, useStaffDirectory } from '@/lib/jobs';
import type { StaffUser } from './StaffGate';
import { townName } from './format';
import { jobLabel, statusText, type Job } from '../../../shared/jobs';
import { onDay } from '../../../shared/calendar';
import { progress, starterTemplates, type JobChecklist } from '../../../shared/checklists';
import styles from './admin.module.css';

/** Saves the built-in templates as editable templates the first time an office user opens the dashboard. */
async function ensureStarterTemplates(uid: string) {
  const { db } = firebase();
  const have = new Set((await getDocs(collection(db, 'checklistTemplates'))).docs.map((d) => d.get('starter')).filter(Boolean));
  const missing = starterTemplates.filter((s) => !have.has(s.starter));
  if (!missing.length) return;
  const b = writeBatch(db);
  // Fixed ids, so two people opening the dashboard at once can't create duplicates.
  for (const s of missing) b.set(doc(db, 'checklistTemplates', `starter-${s.starter}`), { ...s, updatedAt: serverTimestamp(), updatedBy: uid });
  await b.commit();
}

/** The first screen after signing in: today's jobs with their checklists one tap away. */
export function Today({ staff }: { staff: StaffUser }) {
  const office = isOfficeRole(staff.role);
  const people = useStaffDirectory();
  const me = people.find((p) => p.uid === staff.uid);
  const now = today();
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [lists, setLists] = useState<Record<string, JobChecklist[]>>({});
  const [error, setError] = useState('');

  useEffect(() => { if (office) ensureStarterTemplates(staff.uid).catch(() => {}); }, [office, staff.uid]);

  useEffect(() => {
    const base = collection(firebase().db, 'jobs');
    const q = office ? base : query(base, where('assigned', 'array-contains', staff.uid));
    return onSnapshot(q, (s) => setJobs(s.docs.map((d) => ({ ...(d.data() as Omit<Job, 'id'>), id: d.id }))), (e) => setError(friendlyAuthError(e)));
  }, [office, staff.uid]);

  // Today = scheduled for today, or in progress / on hold right now.
  const todays = useMemo(
    () => (jobs ?? []).filter((j) => j.status === 'in_progress' || j.status === 'on_hold' || (j.status === 'scheduled' && onDay(j, now))).sort((a, b) => a.number - b.number),
    [jobs, now],
  );
  const ids = todays.map((j) => j.id).join(',');

  useEffect(() => {
    if (!ids) return;
    const offs = ids.split(',').map((id) =>
      onSnapshot(collection(firebase().db, 'jobs', id, 'checklists'), (s) =>
        setLists((m) => ({ ...m, [id]: s.docs.map((d) => ({ ...(d.data() as Omit<JobChecklist, 'id'>), id: d.id })) })), () => {}),
    );
    return () => offs.forEach((f) => f());
  }, [ids]);

  const dateLine = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const first = me?.name?.split(' ')[0];

  return (
    <div className="stack" style={{ '--gap': '22px' } as React.CSSProperties}>
      <div>
        <h1 className={styles.h1}>{first ? `Morning, ${first}` : 'Today'}</h1>
        <p className="muted">{dateLine}</p>
      </div>

      <nav className={styles.quick} aria-label="Shortcuts">
        <Link href="/admin/checklists" className={styles.quickTile}><strong>Checklists</strong><span>Templates to use on any job</span></Link>
        <Link href="/admin/jobs" className={styles.quickTile}><strong>{office ? 'Jobs' : 'My jobs'}</strong><span>Current, upcoming and past</span></Link>
        <Link href="/admin/calendar" className={styles.quickTile}><strong>Calendar</strong><span>Who’s where this month</span></Link>
        {office && <Link href="/admin/leads" className={styles.quickTile}><strong>Leads</strong><span>New estimate requests</span></Link>}
      </nav>

      {error && <p className={styles.preview} role="alert">{error}</p>}

      <section className={styles.panel}>
        <div className={styles.panelHead}><h2>On today</h2><span className="muted">{jobs ? `${todays.length} job${todays.length === 1 ? '' : 's'}` : ''}</span></div>
        {!jobs ? <div className="skeleton" style={{ height: 90 }} /> : todays.length === 0 ? (
          <p className="muted">Nothing scheduled for today. {office ? 'Jobs show here on their start-to-finish dates, or while they’re in progress.' : 'Jobs you’re assigned to show here on their dates.'}</p>
        ) : (
          <ul className={styles.todayList}>
            {todays.map((j) => {
              const ls = lists[j.id];
              return (
                <li key={j.id} className={styles.todayJob}>
                  <Link href={`/admin/job?id=${j.id}`} className={styles.todayHead}>
                    <span><strong>{jobLabel(j.number)} {j.title}</strong><span className="muted" style={{ display: 'block' }}>{j.address}{j.townSlug ? `, ${townName(j.townSlug)}` : ''}</span></span>
                    <span className={styles.status} data-s={statusText(j.status)}>{statusText(j.status)}</span>
                  </Link>
                  {j.assigned.length > 0 && <p className="muted" style={{ fontSize: '0.9rem' }}>Crew: {j.assigned.map((u) => displayName(people.find((p) => p.uid === u))).join(', ')}</p>}
                  {!ls ? null : ls.length === 0 ? (
                    <p className="muted" style={{ fontSize: '0.92rem' }}>No checklists on this job yet.{office ? <> <Link href={`/admin/job?id=${j.id}`}>Add one</Link>.</> : ''}</p>
                  ) : (
                    <ul className={styles.checkLists}>
                      {ls.map((l) => {
                        const pr = progress(l.items);
                        return (
                          <li key={l.id}>
                            <Link href={`/admin/job/checklist?job=${j.id}&id=${l.id}`} className={styles.checkRow}>
                              <span><strong>{l.name}</strong>{pr.complete && <span className="muted"> · done</span>}</span>
                              <span className={styles.progressWrap} aria-label={`${pr.percent}% complete`}>
                                <span className={styles.progressBar}><span style={{ width: `${pr.percent}%` }} /></span>
                                <span className={styles.mono}>{pr.done}/{pr.total}</span>
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
