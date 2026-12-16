'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, where, writeBatch, type Timestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { displayName, today, useStaffDirectory } from '@/lib/jobs';
import type { StaffUser } from './StaffGate';
import { townName } from './format';
import { jobLabel, statusText, type Job } from '../../../shared/jobs';
import { addDays, onDay } from '../../../shared/calendar';
import { openSpecials, progress, starterTemplates, type JobChecklist } from '../../../shared/checklists';
import { BusyReminder, ScheduleControl } from './ScheduleControl';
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

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'; };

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
  // Sends any "Remind me later" photo reminders that are due (the server runs it at most every 20 hours).
  useEffect(() => { if (office && staff.role === staff.realRole) httpsCallable(firebase().functions, 'runPhotoReminders')({}).catch(() => {}); }, [office, staff.role, staff.realRole]);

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
  // Coming up: starts in the next 7 days.
  const soon = useMemo(() => {
    const until = addDays(now, 7);
    return (jobs ?? []).filter((j) => (j.status === 'scheduled' || j.status === 'estimating') && j.startDate > now && j.startDate <= until)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [jobs, now]);
  // Office: estimate requests waiting on us (new, or the customer asked for a follow-up).
  type Lead = { id: string; ref: string; customerName: string; townSlug: string; status: string; followUp?: { choice: string }; estimate?: { low: number; high: number; priced: boolean }; createdAt: Timestamp | null };
  const [leads, setLeads] = useState<Lead[] | null>(null);
  useEffect(() => {
    if (!office) return;
    return onSnapshot(query(collection(firebase().db, 'estimateRequests'), where('status', 'in', ['new', 'reviewing', 'info_requested', 'site_visit']), orderBy('createdAt', 'desc'), limit(20)),
      (s) => setLeads(s.docs.map((d) => ({ ...(d.data() as Omit<Lead, 'id'>), id: d.id }))), () => setLeads([]));
  }, [office]);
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
    <div style={{ display: 'grid', gap: 22 }}>
      <div>
        <h1 className={styles.h1}>{first ? `${greeting()}, ${first}` : 'Today'}</h1>
        <p className="muted">{dateLine}</p>
      </div>

      <nav className={styles.quick} aria-label="Shortcuts">
        {office ? (
          <>
            {/* Owner: running the business. */}
            <Link href="/admin/jobs/edit?id=new" className={styles.quickTile}><strong>+ New job</strong><span>Schedule it and enter the quote</span></Link>
            <Link href="/admin/leads" className={styles.quickTile}><strong>Leads</strong><span>New estimate requests</span></Link>
            <Link href="/admin/calendar" className={styles.quickTile}><strong>Calendar</strong><span>Who’s where; change the schedule</span></Link>
            <Link href="/admin/jobs" className={styles.quickTile}><strong>Jobs</strong><span>Current and upcoming</span></Link>
          </>
        ) : (
          <>
            {/* Staff: doing the jobs. */}
            <Link href="/admin/photos" className={styles.quickTile}><strong>Before &amp; After</strong><span>Add pictures from your phone</span></Link>
            <Link href="/admin/jobs" className={styles.quickTile}><strong>Jobs</strong><span>Current and upcoming</span></Link>
            <Link href="/admin/calendar" className={styles.quickTile}><strong>Calendar</strong><span>Where everyone is working</span></Link>
          </>
        )}
      </nav>

      {office && <BusyReminder />}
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
                  <Link className="btn" href={`/admin/photos?job=${j.id}`} style={{ justifySelf: 'start' }}>Before &amp; After pictures</Link>
                  {!ls ? null : ls.length === 0 ? (
                    <p className="muted" style={{ fontSize: '0.92rem' }}>No checklists on this job yet.{office ? <> <Link href={`/admin/job?id=${j.id}`}>Add one</Link>.</> : ''}</p>
                  ) : (
                    <ul className={styles.checkLists}>
                      {ls.map((l) => {
                        const pr = progress(l.items);
                        return (
                          <li key={l.id}>
                            <Link href={`/admin/job/checklist?job=${j.id}&id=${l.id}`} className={styles.checkRow}>
                              <span><strong>{l.name}</strong>{openSpecials(l.items) > 0 && <span className={styles.specialBadge}>★ {openSpecials(l.items)} special</span>}{pr.complete && <span className="muted"> · done</span>}</span>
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

      {office && (
        <section className={styles.panel}>
          <div className={styles.panelHead}><h2>Estimate requests waiting</h2><Link href="/admin/leads">All leads</Link></div>
          {!leads ? <div className="skeleton" style={{ height: 60 }} /> : leads.length === 0 ? <p className="muted">Nothing waiting. New requests show up here the moment a customer sends one.</p> : (
            <ul className={styles.todayList}>
              {leads.slice(0, 6).map((l) => (
                <li key={l.id}>
                  <Link href={`/admin/lead?id=${l.id}`} className={styles.todayHead} style={{ padding: '10px 0', borderBottom: '1px solid var(--line-soft)' }}>
                    <span><strong>{l.customerName}</strong> <span className="muted">· {townName(l.townSlug)} · {l.ref}</span>
                      {l.followUp && <span className={styles.flag} style={{ marginLeft: 8 }}>{l.followUp.choice === 'inspection' ? 'Wants a visit' : 'Wants an exact price'}</span>}</span>
                    <span className="muted">{l.estimate?.priced ? `$${l.estimate.low.toLocaleString()}–$${l.estimate.high.toLocaleString()}` : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {office && <ScheduleControl uid={staff.uid} />}

      <section className={styles.panel}>
        <div className={styles.panelHead}><h2>Coming up</h2><span className="muted">Next 7 days</span></div>
        {!jobs ? null : soon.length === 0 ? <p className="muted">Nothing starting in the next week.</p> : (
          <ul className={styles.todayList}>
            {soon.map((j) => (
              <li key={j.id}>
                <Link href={`/admin/job?id=${j.id}`} className={styles.todayHead} style={{ padding: '10px 0', borderBottom: '1px solid var(--line-soft)' }}>
                  <span><strong>{jobLabel(j.number)} {j.title}</strong><span className="muted" style={{ display: 'block' }}>{j.address}{j.townSlug ? `, ${townName(j.townSlug)}` : ''}</span></span>
                  <span className="muted">{new Date(`${j.startDate}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
