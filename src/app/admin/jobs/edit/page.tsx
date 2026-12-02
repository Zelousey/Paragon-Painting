'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { createJob, displayName, loadOffice, logActivity, saveJob, useStaffDirectory, type JobInput } from '@/lib/jobs';
import { towns } from '@/content/towns';
import { StaffGate, AdminShell, type StaffUser } from '../../StaffGate';
import { typesLabel, townName } from '../../format';
import { JOB_STATUSES, jobLabel, type Job } from '../../../../../shared/jobs';
import styles from '../../admin.module.css';

const empty: JobInput = {
  title: '', status: 'scheduled', customerName: '', customerPhone: '', customerEmail: '', address: '', townSlug: '',
  description: '', quote: null, startDate: '', dueDate: '', completedAt: null, assigned: [], internalNotes: '', leadId: null,
};

export default function EditJobPage() {
  return (
    <StaffGate>
      {(staff) => (
        <AdminShell active="/admin/jobs" staff={staff}>
          {isOfficeRole(staff.role) ? <Suspense fallback={<RollerLoader />}><JobForm staff={staff} /></Suspense> : <p>Only office staff can create or edit jobs.</p>}
        </AdminShell>
      )}
    </StaffGate>
  );
}

function JobForm({ staff }: { staff: StaffUser }) {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get('id') ?? 'new';
  const leadId = params.get('lead');
  const start = params.get('start') ?? '';
  const startOk = /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : '';
  const isNew = id === 'new';
  const people = useStaffDirectory();
  const [d, setD] = useState<JobInput | null>(isNew && !leadId ? { ...empty, startDate: startOk } : null);
  const [number, setNumber] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const { db } = firebase();
    (async () => {
      try {
        if (!isNew) {
          const s = await getDoc(doc(db, 'jobs', id));
          if (!s.exists()) return setError('Job not found.');
          const { number: n, ...rest } = s.data() as Omit<Job, 'id'>;
          setNumber(n);
          setD({ ...empty, ...rest, ...(await loadOffice(id)) });
        } else if (leadId) {
          // Pre-fill from the estimate request, its customer and property.
          const r = await getDoc(doc(db, 'estimateRequests', leadId));
          if (!r.exists()) return setD(empty);
          const lead = r.data();
          const [c, p] = await Promise.all([getDoc(doc(db, 'customers', lead.customerId)), getDoc(doc(db, 'properties', lead.propertyId))]);
          setD({
            ...empty,
            title: `${typesLabel(lead.projectTypes ?? [])} – ${townName(lead.townSlug)}`.slice(0, 120),
            status: 'estimating',
            customerName: c.get('name') ?? lead.customerName ?? '',
            customerPhone: c.get('phone') ?? '',
            customerEmail: c.get('email') ?? '',
            address: p.get('address') ?? '',
            townSlug: lead.townSlug === 'other' ? '' : lead.townSlug ?? '',
            description: [lead.notes, `Estimate request ${lead.ref}.`].filter(Boolean).join('\n'),
            leadId,
          });
        }
      } catch (e) { setError(friendlyAuthError(e)); }
    })();
  }, [id, isNew, leadId]);

  if (error && !d) return <p role="alert">{error} <Link href="/admin/jobs">Back to jobs</Link></p>;
  if (!d) return <RollerLoader label="Loading" />;
  const set = (patch: Partial<JobInput>) => setD({ ...d, ...patch });
  const me = displayName(people.find((p) => p.uid === staff.uid) ?? { name: '', email: staff.email });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!d!.title.trim()) return setError('Give the job a title.');
    setBusy(true); setError('');
    try {
      const data = { ...d!, title: d!.title.trim() };
      if (isNew) {
        const newId = await createJob(data, staff.uid, me);
        router.push(`/admin/job?id=${newId}`);
      } else {
        await saveJob(id, { ...data, number: number! }, staff.uid);
        await logActivity(id, staff.uid, me, 'updated', 'Job details updated');
        router.push(`/admin/job?id=${id}`);
      }
    } catch (err) { setError(friendlyAuthError(err)); setBusy(false); }
  }

  return (
    <form onSubmit={save} className="stack" style={{ '--gap': '20px', maxWidth: 860 } as React.CSSProperties}>
      <p className="eyebrow"><Link href="/admin/jobs">Jobs</Link> / {isNew ? 'New job' : jobLabel(number ?? 0)}</p>
      <h1 className={styles.h1}>{isNew ? 'New job' : 'Edit job'}</h1>
      {leadId && <p className={styles.preview}>Filled in from the estimate request. Check the details before saving.</p>}
      <section className={styles.panel}>
        <div className={styles.formGrid}>
          <div className="field" style={{ gridColumn: '1 / -1' }}><label htmlFor="t">Job title</label><input id="t" value={d.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Exterior repaint – Sturbridge" /></div>
          <div className="field">
            <label htmlFor="st">Status</label>
            <select id="st" value={d.status} onChange={(e) => set({ status: e.target.value as JobInput['status'] })}>
              {JOB_STATUSES.filter((s) => s.id !== 'completed').map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              {d.status === 'completed' && <option value="completed">Completed</option>}
            </select>
            <span className="hint">Mark a job complete from its job page (checklists are checked first).</span>
          </div>
          <div className="field"><label htmlFor="q">Quote ($)</label><input id="q" type="number" min={0} step={1} value={d.quote ?? ''} onChange={(e) => set({ quote: e.target.value === '' ? null : Number(e.target.value) })} /></div>
          <div className="field"><label htmlFor="sd">Start date</label><input id="sd" type="date" value={d.startDate} onChange={(e) => set({ startDate: e.target.value })} /></div>
          <div className="field"><label htmlFor="dd">Estimated completion</label><input id="dd" type="date" value={d.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></div>
        </div>
      </section>
      <section className={styles.panel}>
        <h2 style={{ fontSize: '1.2rem', marginBottom: 12 }}>Customer &amp; property</h2>
        <div className={styles.formGrid}>
          <div className="field"><label htmlFor="cn">Customer name</label><input id="cn" value={d.customerName} maxLength={100} onChange={(e) => set({ customerName: e.target.value })} /></div>
          <div className="field"><label htmlFor="cp">Phone</label><input id="cp" type="tel" value={d.customerPhone} maxLength={30} onChange={(e) => set({ customerPhone: e.target.value })} /></div>
          <div className="field"><label htmlFor="ce">Email</label><input id="ce" type="email" value={d.customerEmail} maxLength={254} onChange={(e) => set({ customerEmail: e.target.value })} /></div>
          <div className="field"><label htmlFor="ad">Property address</label><input id="ad" value={d.address} maxLength={200} onChange={(e) => set({ address: e.target.value })} /></div>
          <div className="field">
            <label htmlFor="tw">Town</label>
            <select id="tw" value={d.townSlug} onChange={(e) => set({ townSlug: e.target.value })}>
              <option value="">Other / not set</option>
              {towns.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}><label htmlFor="de">Project description</label><textarea id="de" value={d.description} maxLength={3000} onChange={(e) => set({ description: e.target.value })} /></div>
        </div>
      </section>
      <section className={styles.panel}>
        <h2 style={{ fontSize: '1.2rem', marginBottom: 12 }}>Crew</h2>
        {people.length === 0 ? <p className="muted">No staff yet. Add people in Leads → Staff access.</p> : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 20px' }}>
            {people.map((p) => (
              <label key={p.uid} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={d.assigned.includes(p.uid)} onChange={(e) => set({ assigned: e.target.checked ? [...d.assigned, p.uid] : d.assigned.filter((u) => u !== p.uid) })} />
                {displayName(p)} <span className="muted">({p.role})</span>
              </label>
            ))}
          </div>
        )}
        <p className="muted" style={{ fontSize: '0.88rem', marginTop: 10 }}>Crew members only see the jobs they are assigned to.</p>
      </section>
      <section className={styles.panel}>
        <div className="field"><label htmlFor="in">Internal notes (staff only)</label><textarea id="in" value={d.internalNotes} maxLength={5000} onChange={(e) => set({ internalNotes: e.target.value })} /></div>
      </section>
      {error && <p className={styles.preview} role="alert">{error}</p>}
      <div className={styles.saveBar}>
        <Link className="btn" href={isNew ? '/admin/jobs' : `/admin/job?id=${id}`}>Cancel</Link>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : isNew ? 'Create job' : 'Save job'}</button>
      </div>
    </form>
  );
}
