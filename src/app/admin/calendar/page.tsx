'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { displayName, today, useStaffDirectory } from '@/lib/jobs';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { townName } from '../format';
import { jobLabel, statusText, type Job } from '../../../../shared/jobs';
import { jobSpan, monthGrid, monthTitle, onDay, parseYmd } from '../../../../shared/calendar';
import styles from '../admin.module.css';

export default function CalendarPage() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/calendar" staff={staff}><Calendar staff={staff} /></AdminShell>}</StaffGate>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const longDay = (s: string) => parseYmd(s).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

function Calendar({ staff }: { staff: StaffUser }) {
  const office = isOfficeRole(staff.role);
  const people = useStaffDirectory();
  const now = today();
  const [ym, setYm] = useState(() => ({ y: Number(now.slice(0, 4)), m: Number(now.slice(5, 7)) - 1 }));
  const [selected, setSelected] = useState(now);
  const [who, setWho] = useState(''); // '' = everyone
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const base = collection(firebase().db, 'jobs');
    const q = office ? base : query(base, where('assigned', 'array-contains', staff.uid));
    return onSnapshot(q, (s) => setJobs(s.docs.map((d) => ({ ...(d.data() as Omit<Job, 'id'>), id: d.id }))), (e) => setError(friendlyAuthError(e)));
  }, [office, staff.uid]);

  const visible = useMemo(
    () => (jobs ?? []).filter((j) => j.status !== 'cancelled' && (!who || j.assigned.includes(who))).sort((a, b) => a.startDate.localeCompare(b.startDate) || a.number - b.number),
    [jobs, who],
  );
  const unscheduled = visible.filter((j) => !jobSpan(j) && j.status !== 'completed');
  const days = monthGrid(ym.y, ym.m);
  const monthKey = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}`;
  const dayJobs = visible.filter((j) => onDay(j, selected));

  function shift(by: number) {
    const d = new Date(ym.y, ym.m + by, 1);
    setYm({ y: d.getFullYear(), m: d.getMonth() });
  }
  function goToday() {
    setYm({ y: Number(now.slice(0, 4)), m: Number(now.slice(5, 7)) - 1 });
    setSelected(now);
  }

  return (
    <div className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
      <div className={styles.panelHead} style={{ marginBottom: 0 }}>
        <h1 className={styles.h1}>Calendar</h1>
        <div className={styles.row}>
          {office && (
            <>
              <label htmlFor="who" className="sr-only">Show jobs for</label>
              <select id="who" value={who} onChange={(e) => setWho(e.target.value)} style={{ minHeight: 40 }}>
                <option value="">Everyone</option>
                {people.map((p) => <option key={p.uid} value={p.uid}>{displayName(p)}</option>)}
              </select>
            </>
          )}
        </div>
      </div>
      {error && <p className={styles.preview} role="alert">{error}</p>}

      <div className={styles.calBar}>
        <button className="btn" onClick={() => shift(-1)} aria-label="Previous month">←</button>
        <h2 aria-live="polite">{monthTitle(ym.y, ym.m)}</h2>
        <button className="btn" onClick={() => shift(1)} aria-label="Next month">→</button>
        <button className="btn" onClick={goToday}>Today</button>
      </div>

      {!jobs ? <div className="skeleton" style={{ height: 420 }} /> : (
        <div className={styles.cal} role="grid" aria-label={monthTitle(ym.y, ym.m)}>
          {WEEKDAYS.map((w) => <div key={w} className={styles.calHead} role="columnheader">{w}</div>)}
          {days.map((d) => {
            const here = visible.filter((j) => onDay(j, d));
            return (
              <button
                key={d}
                role="gridcell"
                className={styles.calDay}
                data-out={!d.startsWith(monthKey)}
                data-today={d === now}
                aria-selected={d === selected}
                aria-label={`${longDay(d)}: ${here.length ? `${here.length} job${here.length > 1 ? 's' : ''}` : 'no jobs'}`}
                onClick={() => setSelected(d)}
              >
                <span className={styles.calNum}>{Number(d.slice(8))}</span>
                {here.slice(0, 3).map((j) => (
                  <span key={j.id} className={styles.calChip} data-s={statusText(j.status)} data-start={jobSpan(j)![0] === d}>
                    <span className={styles.calChipText}>{jobLabel(j.number)} {j.title}</span>
                  </span>
                ))}
                {here.length > 3 && <span className={styles.calMore}>+{here.length - 3} more</span>}
              </button>
            );
          })}
        </div>
      )}

      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <h2>{longDay(selected)}</h2>
          {office && <Link className="btn" href={`/admin/jobs/edit?id=new&start=${selected}`}>New job starting this day</Link>}
        </div>
        {dayJobs.length === 0 ? <p className="muted">No jobs scheduled.</p> : (
          <ul className={styles.jobList}>
            {dayJobs.map((j) => <JobLine key={j.id} j={j} people={people} />)}
          </ul>
        )}
      </section>

      {unscheduled.length > 0 && (
        <section className={styles.panel}>
          <div className={styles.panelHead}><h2>Not scheduled yet</h2><span className="muted">No start date</span></div>
          <ul className={styles.jobList}>{unscheduled.map((j) => <JobLine key={j.id} j={j} people={people} />)}</ul>
        </section>
      )}
      <p className="muted" style={{ fontSize: '0.88rem' }}>Jobs show from their start date through their estimated completion date. Cancelled jobs are hidden.</p>
    </div>
  );
}

function JobLine({ j, people }: { j: Job; people: ReturnType<typeof useStaffDirectory> }) {
  return (
    <li>
      <Link href={`/admin/job?id=${j.id}`} className={styles.jobRow}>
        <span className={styles.mono}>{jobLabel(j.number)}</span>
        <span className={styles.jobMain}>
          <strong>{j.title}</strong>
          <span className="muted">{j.address}{j.townSlug ? `, ${townName(j.townSlug)}` : ''}</span>
        </span>
        <span className={styles.jobMeta}>
          <span className={styles.status} data-s={statusText(j.status)}>{statusText(j.status)}</span>
          <span className="muted">{j.startDate ? `${j.startDate}${j.dueDate && j.dueDate !== j.startDate ? ` → ${j.dueDate}` : ''}` : 'No dates'}</span>
          <span className="muted">{j.assigned.length ? j.assigned.map((u) => displayName(people.find((p) => p.uid === u))).join(', ') : 'No crew assigned'}</span>
        </span>
      </Link>
    </li>
  );
}
