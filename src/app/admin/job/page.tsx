'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, type Timestamp } from 'firebase/firestore';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { attachChecklist, displayName, loadOffice, logActivity, money, useStaffDirectory } from '@/lib/jobs';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { townName } from '../format';
import { JOB_STATUSES, jobLabel, statusText, type Job } from '../../../../shared/jobs';
import { categoryLabel, progress, starterTemplates, type ChecklistTemplate, type JobChecklist } from '../../../../shared/checklists';
import { CustomerPanel } from './CustomerPanel';
import { RoomSheet } from '../walkthrough/RoomSheet';
import { findWalkthroughForJob } from '@/lib/walkthroughs';
import type { Walkthrough } from '../../../../shared/walkthrough';
import styles from '../admin.module.css';

export default function JobPage() {
  return (
    <StaffGate>
      {(staff) => (
        <AdminShell active="/admin/jobs" staff={staff}>
          <Suspense fallback={<RollerLoader />}><JobView staff={staff} /></Suspense>
        </AdminShell>
      )}
    </StaffGate>
  );
}

type Activity = { id: string; type: string; text: string; internal: boolean; byName: string; at: Timestamp | null };

function JobView({ staff }: { staff: StaffUser }) {
  const id = useSearchParams().get('id') ?? '';
  const office = isOfficeRole(staff.role);
  const people = useStaffDirectory();
  const me = displayName(people.find((p) => p.uid === staff.uid) ?? { name: '', email: staff.email });
  const [job, setJob] = useState<Job | null>(null);
  const [money_, setMoney] = useState<{ quote: number | null; internalNotes: string } | null>(null);
  const [lists, setLists] = useState<JobChecklist[] | null>(null);
  const [templates, setTemplates] = useState<ChecklistTemplate[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState('');
  const [note, setNote] = useState('');
  const [noteInternal, setNoteInternal] = useState(true);
  const [walk, setWalk] = useState<Walkthrough | null | undefined>(undefined);
  const jobLead = job?.leadId ?? null;
  // The room sheet: the walk-through linked to this job (or to the request it came from).
  useEffect(() => {
    if (!id || job === null) return;
    let off: (() => void) | undefined;
    findWalkthroughForJob({ id, leadId: jobLead }).then((f) => {
      if (!f) return setWalk(null);
      off = onSnapshot(doc(firebase().db, 'walkthroughs', f.id), (s) => setWalk(s.exists() ? ({ ...(s.data() as Omit<Walkthrough, 'id'>), id: s.id }) : null), () => setWalk(null));
    }).catch(() => setWalk(null));
    return () => off?.();
  }, [id, jobLead, job === null]);

  useEffect(() => {
    if (!id) return;
    const { db } = firebase();
    const offs = [
      onSnapshot(doc(db, 'jobs', id), (s) => (s.exists() ? setJob({ ...(s.data() as Omit<Job, 'id'>), id: s.id, quote: null, internalNotes: '' }) : setError('Job not found.')), (e) => setError(friendlyAuthError(e))),
      onSnapshot(collection(db, 'jobs', id, 'checklists'), (s) => setLists(s.docs.map((d) => ({ ...(d.data() as Omit<JobChecklist, 'id'>), id: d.id }))), (e) => setError(friendlyAuthError(e))),
      onSnapshot(query(collection(db, 'jobs', id, 'activity'), orderBy('at', 'desc'), limit(100)), (s) => setActivity(s.docs.map((d) => ({ ...(d.data() as Omit<Activity, 'id'>), id: d.id }))), () => {}),
      onSnapshot(collection(db, 'checklistTemplates'), (s) => setTemplates(s.docs.map((d) => ({ ...(d.data() as Omit<ChecklistTemplate, 'id'>), id: d.id }))), () => {}),
    ];
    if (office) loadOffice(id).then(setMoney).catch(() => {});
    return () => offs.forEach((f) => f());
  }, [id, office]);

  const options = useMemo(() => {
    const saved = templates.map((t) => ({ key: `t:${t.id}`, label: `${t.name} (${categoryLabel(t.category)})`, t }));
    // Built-in starters not yet saved as templates are offered too, so nothing needs setting up first.
    const starters = starterTemplates
      .filter((s) => !templates.some((t) => t.starter === s.starter))
      .map((s) => ({ key: `s:${s.starter}`, label: `${s.name} (built-in)`, t: { ...s, id: '' } as ChecklistTemplate }));
    return [...saved, ...starters];
  }, [templates]);

  if (error && !job) return <p role="alert">{error} <Link href="/admin/jobs">Back to jobs</Link></p>;
  if (!job || !lists) return <RollerLoader label="Loading job" />;

  const blocking = lists.filter((l) => l.blocksCompletion && !progress(l.items).complete);
  const names = (uids: string[]) => (uids.length ? uids.map((u) => displayName(people.find((p) => p.uid === u))).join(', ') : 'Nobody yet');

  async function addList() {
    const o = options.find((x) => x.key === pick);
    if (!o) return;
    setBusy(true); setError('');
    try {
      await attachChecklist(job!.id, o.t.id ? o.t : { ...o.t, id: '' }, staff.uid, me);
      setPick('');
    } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(false); }
  }

  async function setStatus(status: Job['status']) {
    if (status === 'completed' && blocking.length) {
      return setError(`Finish these checklists first: ${blocking.map((b) => b.name).join(', ')}.`);
    }
    setBusy(true); setError(''); setMsg('');
    try {
      await updateDoc(doc(firebase().db, 'jobs', job!.id), {
        status, completedAt: status === 'completed' ? new Date().toISOString() : null, updatedAt: serverTimestamp(), updatedBy: staff.uid,
      });
      await logActivity(job!.id, staff.uid, me, 'status', `Status changed to ${statusText(status)}`, false);
      setMsg(`Status: ${statusText(status)}`);
    } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(false); }
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    try { await logActivity(job!.id, staff.uid, me, 'note', note.trim(), noteInternal); setNote(''); }
    catch (err) { setError(friendlyAuthError(err)); }
  }

  return (
    <div className="stack" style={{ '--gap': '22px' } as React.CSSProperties}>
      <p className="eyebrow"><Link href="/admin/jobs">Jobs</Link> / {jobLabel(job.number)}</p>
      <div className={styles.panelHead} style={{ marginBottom: 0 }}>
        <h1 className={styles.h1}>{jobLabel(job.number)} · {job.title}</h1>
        <span className={styles.row}>
          <Link className="btn btn-primary" href={`/admin/photos?job=${job.id}`}>Before &amp; after photos</Link>
          <Link className="btn" href={`/admin/walkthrough?job=${job.id}`}>Walk-through (rooms)</Link>
          <Link className="btn" href={`/admin/rate?job=${job.id}`}>Customer rating</Link>
          {office && <Link className="btn" href={`/admin/jobs/edit?id=${job.id}`}>Edit job</Link>}
        </span>
      </div>
      <p>
        <span className={styles.status} data-s={statusText(job.status)}>{statusText(job.status)}</span>
        &nbsp; {job.startDate ? `Start ${job.startDate}` : 'No start date'} · {job.dueDate ? `Estimated completion ${job.dueDate}` : 'No completion date'}
        {job.completedAt && ` · Completed ${job.completedAt.slice(0, 10)}`}
      </p>

      <div className="grid grid-2">
        <section className={styles.panel}>
          <h2 className={styles.h2}>Customer &amp; property</h2>
          <p>{job.customerName || 'No customer name'}<br />
            {job.customerPhone && <><a href={`tel:${job.customerPhone}`}>{job.customerPhone}</a><br /></>}
            {job.customerEmail && <><a href={`mailto:${job.customerEmail}`}>{job.customerEmail}</a><br /></>}
            {job.address}{job.townSlug ? `, ${townName(job.townSlug)}` : ''}</p>
          {job.description && <p style={{ marginTop: 10, whiteSpace: 'pre-wrap' }}>{job.description}</p>}
          {job.leadId && office && <p style={{ marginTop: 10 }}><Link href={`/admin/lead?id=${job.leadId}`}>Original estimate request →</Link></p>}
        </section>
        <section className={styles.panel}>
          <h2 className={styles.h2}>Crew</h2>
          <p>{names(job.assigned)}</p>
          {office && money_ && (
            <>
              <h2 className={styles.h2} style={{ marginTop: 16 }}>Office only</h2>
              <p>Quote: {money(money_.quote)}</p>
              {money_.internalNotes && <p className="muted" style={{ whiteSpace: 'pre-wrap', marginTop: 6 }}>{money_.internalNotes}</p>}
            </>
          )}
          {office && (
            <div className="field" style={{ marginTop: 16 }}>
              <label htmlFor="status">Change status</label>
              <select id="status" value={job.status} disabled={busy} onChange={(e) => setStatus(e.target.value as Job['status'])}>
                {JOB_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              {blocking.length > 0 && job.status !== 'completed' && <span className="hint">Can’t be completed until: {blocking.map((b) => b.name).join(', ')}.</span>}
            </div>
          )}
        </section>
      </div>
      {error && <p className={styles.preview} role="alert">{error}</p>}
      {msg && <p role="status">{msg}</p>}

      <section className={styles.panel}>
        <div className={styles.panelHead}><h2>Checklists</h2><span className="muted">{lists.length} on this job</span></div>
        {lists.length === 0 && <p className="muted">No checklists yet.{office ? ' Add one below.' : ''}</p>}
        <ul className={styles.checkLists}>
          {lists.map((l) => {
            const pr = progress(l.items);
            return (
              <li key={l.id}>
                <Link href={`/admin/job/checklist?job=${job.id}&id=${l.id}`} className={styles.checkRow}>
                  <span>
                    <strong>{l.name}</strong>
                    <span className="muted"> · {categoryLabel(l.category)}{l.dueDate ? ` · due ${l.dueDate}` : ''}{l.assignedTo ? ` · ${names([l.assignedTo])}` : ''}</span>
                    {l.blocksCompletion && <span className={styles.flag} style={{ marginLeft: 8 }}>Required to finish</span>}
                  </span>
                  <span className={styles.progressWrap} aria-label={`${pr.percent}% complete`}>
                    <span className={styles.progressBar}><span style={{ width: `${pr.percent}%` }} /></span>
                    <span className={styles.mono}>{pr.done}/{pr.total}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {office && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end', marginTop: 14 }}>
            <div className="field" style={{ flex: '1 1 260px' }}>
              <label htmlFor="tpl">Add a checklist</label>
              <select id="tpl" value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Choose a template…</option>
                {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </div>
            <button className="btn btn-primary" onClick={addList} disabled={!pick || busy}>Add</button>
          </div>
        )}
      </section>

      <section className={styles.panel} aria-label="Rooms">
        <div className={styles.panelHead}>
          <h2 className={styles.h2}>Rooms</h2>
          <span className={styles.row}>
            {walk && <Link className="btn" href={`/admin/walkthrough/sheet?id=${walk.id}`}>Print room sheet</Link>}
            {(walk || office) && <Link className="btn" href={`/admin/walkthrough?job=${job.id}`}>{walk ? 'Room map' : 'Start a walk-through'}</Link>}
          </span>
        </div>
        {walk === undefined ? <p className="muted">Loading…</p> : walk ? <RoomSheet rooms={walk.rooms} /> : <p className="muted">No walk-through for this job yet.{office ? ' Start one to list the rooms, colors and prep for the crew.' : ''}</p>}
      </section>

      {office && <p><Link className="btn" href={`/portal/job?id=${job.id}`}>See what the customer sees</Link></p>}
      {office && <CustomerPanel job={job} officeQuote={money_?.quote ?? null} uid={staff.uid} me={me} />}

      <section className={styles.panel}>
        <div className={styles.panelHead}><h2>Activity</h2><span className="muted">Newest first</span></div>
        <form onSubmit={addNote} style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
          <label htmlFor="note" className="sr-only">Add an update</label>
          <textarea id="note" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="Add an update or note (e.g. delay, problem found, customer request)" style={{ minHeight: 70 }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={noteInternal} onChange={(e) => setNoteInternal(e.target.checked)} /> Staff only (customer won’t see it)</label>
            <button className="btn" disabled={!note.trim()}>Add update</button>
          </div>
        </form>
        <ol className={styles.timeline}>
          {activity.map((a) => (
            <li key={a.id}>
              <span className="muted">{a.at?.toDate().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) ?? 'just now'} · {a.byName}</span>
              <span>{a.text} {a.internal ? <span className={styles.status}>staff only</span> : <span className={styles.status}>customer sees</span>}</span>
            </li>
          ))}
          {activity.length === 0 && <li className="muted">No activity yet.</li>}
        </ol>
      </section>
    </div>
  );
}
