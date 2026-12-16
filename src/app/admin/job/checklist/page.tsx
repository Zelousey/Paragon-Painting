'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { deleteDoc, doc, onSnapshot } from 'firebase/firestore';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { displayName, logActivity, saveChecklist, uploadJobPhoto, useStaffDirectory } from '@/lib/jobs';
import { StaffGate, AdminShell, type StaffUser } from '../../StaffGate';
import { jobLabel } from '../../../../../shared/jobs';
import { cannotComplete, categoryLabel, progress, specialItem, type ChecklistItem, type JobChecklist } from '../../../../../shared/checklists';
import styles from '../../admin.module.css';

export default function ChecklistPage() {
  return (
    <StaffGate>
      {(staff) => (
        <AdminShell active="/admin/jobs" staff={staff}>
          <Suspense fallback={<RollerLoader />}><Runner staff={staff} /></Suspense>
        </AdminShell>
      )}
    </StaffGate>
  );
}

function Runner({ staff }: { staff: StaffUser }) {
  const params = useSearchParams();
  const router = useRouter();
  const jobId = params.get('job') ?? '';
  const id = params.get('id') ?? '';
  const office = isOfficeRole(staff.role);
  const people = useStaffDirectory();
  const me = displayName(people.find((p) => p.uid === staff.uid) ?? { name: '', email: staff.email });
  const [list, setList] = useState<JobChecklist | null>(null);
  const [jobNo, setJobNo] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [sTitle, setSTitle] = useState('');
  const [sDesc, setSDesc] = useState('');
  const [sReq, setSReq] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const latest = useRef<JobChecklist | null>(null);

  useEffect(() => {
    if (!jobId || !id) return;
    const { db } = firebase();
    const a = onSnapshot(doc(db, 'jobs', jobId, 'checklists', id), (s) => {
      if (!s.exists()) return setError('Checklist not found.');
      const c = { ...(s.data() as Omit<JobChecklist, 'id'>), id: s.id };
      latest.current = c;
      setList(c);
    }, (e) => setError(friendlyAuthError(e)));
    const b = onSnapshot(doc(db, 'jobs', jobId), (s) => setJobNo((s.get('number') as number) ?? null), () => {});
    return () => { a(); b(); };
  }, [jobId, id]);

  if (error && !list) return <p role="alert">{error} <Link href="/admin/jobs">Back to jobs</Link></p>;
  if (!list) return <RollerLoader label="Loading checklist" />;
  const pr = progress(list.items);

  /** Saves one item change straight away, so nothing is lost if the phone locks. */
  async function update(itemId: string, patch: Partial<ChecklistItem>, activity?: string) {
    const base = latest.current ?? list!;
    const items = base.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i));
    const done = progress(items).complete;
    const next: JobChecklist = { ...base, items, completedAt: done ? base.completedAt ?? new Date().toISOString() : null };
    latest.current = next;
    setList(next);
    setSaving(true); setError('');
    try {
      await saveChecklist(jobId, next, staff.uid);
      if (activity) await logActivity(jobId, staff.uid, me, 'checklist', activity);
      if (done && !base.completedAt) await logActivity(jobId, staff.uid, me, 'checklist', `Checklist finished: ${base.name}`, false);
    } catch (e) { setError(friendlyAuthError(e)); } finally { setSaving(false); }
  }

  /** Owner: add a one-off "special request" to this job's checklist. It shows first, marked for the crew. */
  async function addSpecial(e: React.FormEvent) {
    e.preventDefault();
    if (!sTitle.trim()) return;
    const base = latest.current ?? list!;
    const item = specialItem(sTitle, sDesc, sReq, me);
    const next: JobChecklist = { ...base, items: [...base.items, item], completedAt: null };
    latest.current = next; setList(next); setSaving(true); setError('');
    try {
      await saveChecklist(jobId, next, staff.uid);
      await logActivity(jobId, staff.uid, me, 'checklist', `Special request added to ${base.name}: ${item.title}`);
      setSTitle(''); setSDesc(''); setSReq(true);
    } catch (er) { setError(friendlyAuthError(er)); } finally { setSaving(false); }
  }
  async function removeSpecial(id: string) {
    if (!confirm('Remove this special request?')) return;
    const base = latest.current ?? list!;
    const items = base.items.filter((i) => i.id !== id);
    const next: JobChecklist = { ...base, items, completedAt: progress(items).complete ? base.completedAt ?? new Date().toISOString() : null };
    latest.current = next; setList(next); setSaving(true);
    try { await saveChecklist(jobId, next, staff.uid); } catch (er) { setError(friendlyAuthError(er)); } finally { setSaving(false); }
  }

  function toggle(item: ChecklistItem, checked: boolean) {
    if (checked) {
      const why = cannotComplete(item);
      if (why) return setError(`“${item.title}”: ${why}.`);
      update(item.id, { done: true, doneBy: staff.uid, doneByName: me, doneAt: new Date().toISOString() }, `Checked “${item.title}” on ${list!.name}`);
    } else {
      update(item.id, { done: false, doneBy: null, doneByName: null, doneAt: null }, `Unchecked “${item.title}” on ${list!.name}`);
    }
  }

  async function addPhoto(item: ChecklistItem, file: File | undefined) {
    if (!file) return;
    setUploading(item.id); setError('');
    try {
      const p = await uploadJobPhoto(jobId, file, staff.uid);
      const fresh = latest.current?.items.find((i) => i.id === item.id) ?? item;
      await update(item.id, { photos: [...fresh.photos, p] }, `Photo added to “${item.title}”`);
    } catch (e) { setError(friendlyAuthError(e)); } finally { setUploading(null); }
  }

  async function setMeta(patch: Partial<JobChecklist>) {
    const next = { ...(latest.current ?? list!), ...patch };
    latest.current = next; setList(next);
    try { await saveChecklist(jobId, next, staff.uid); } catch (e) { setError(friendlyAuthError(e)); }
  }

  async function remove() {
    if (!confirm(`Remove the checklist “${list!.name}” from this job? Its ticks and notes are deleted (photos stay in storage).`)) return;
    try {
      await deleteDoc(doc(firebase().db, 'jobs', jobId, 'checklists', id));
      await logActivity(jobId, staff.uid, me, 'checklist', `Checklist removed: ${list!.name}`);
      router.push(`/admin/job?id=${jobId}`);
    } catch (e) { setError(friendlyAuthError(e)); }
  }

  return (
    <div className="stack" style={{ '--gap': '18px', maxWidth: 900 } as React.CSSProperties}>
      <p className="eyebrow"><Link href="/admin/jobs">Jobs</Link> / <Link href={`/admin/job?id=${jobId}`}>{jobNo ? jobLabel(jobNo) : 'Job'}</Link> / Checklist</p>
      <div className={styles.panelHead} style={{ marginBottom: 0 }}>
        <h1 className={styles.h1}>{list.name}</h1>
        <span className="muted" role="status">{saving ? 'Saving…' : 'Saved'}</span>
      </div>
      <p className="muted">{categoryLabel(list.category)}{list.blocksCompletion ? ' · must be finished before the job can be completed' : ''}</p>
      <div className={styles.progressWrap} aria-label={`${pr.percent}% complete`}>
        <span className={styles.progressBar} style={{ width: 220 }}><span style={{ width: `${pr.percent}%` }} /></span>
        <strong>{pr.percent}%</strong>
        <span className="muted">{pr.done} of {pr.total} done{pr.requiredLeft ? ` · ${pr.requiredLeft} required left` : pr.total ? ' · all required items done' : ''}</span>
      </div>

      {office && (
        <section className={styles.panel}>
          <div className={styles.formGrid}>
            <div className="field"><label htmlFor="due">Due date</label><input id="due" type="date" value={list.dueDate} onChange={(e) => setMeta({ dueDate: e.target.value })} /></div>
            <div className="field">
              <label htmlFor="who">Responsible</label>
              <select id="who" value={list.assignedTo ?? ''} onChange={(e) => setMeta({ assignedTo: e.target.value || null })}>
                <option value="">Nobody in particular</option>
                {people.map((p) => <option key={p.uid} value={p.uid}>{displayName(p)}</option>)}
              </select>
            </div>
          </div>
        </section>
      )}
      {office && (
        <form className={`${styles.panel} ${styles.specialForm}`} onSubmit={addSpecial}>
          <div className={styles.panelHead}><h2>Add a special request</h2><span className="muted">Shows at the top of this checklist, marked for the crew</span></div>
          <div className="field"><label htmlFor="sp-t">What needs doing</label><input id="sp-t" value={sTitle} maxLength={200} onChange={(e) => setSTitle(e.target.value)} placeholder="e.g. Customer wants the front door done first" /></div>
          <div className="field"><label htmlFor="sp-d">Details (optional)</label><input id="sp-d" value={sDesc} maxLength={500} onChange={(e) => setSDesc(e.target.value)} /></div>
          <label className={styles.pick}><input type="checkbox" checked={sReq} onChange={(e) => setSReq(e.target.checked)} /> Must be done before the checklist is finished</label>
          <button className="btn btn-primary" disabled={!sTitle.trim() || saving} style={{ justifySelf: 'start' }}>Add special request</button>
        </form>
      )}
      {error && <p className={styles.preview} role="alert">{error}</p>}

      <ol className={styles.items}>
        {[...list.items].sort((a, b) => Number(!!b.special) - Number(!!a.special)).map((it) => (
          <li key={it.id} className={styles.item} data-done={it.done} data-special={it.special || undefined}>
            <div className={styles.itemHead}>
              <input type="checkbox" id={`c-${it.id}`} checked={it.done} onChange={(e) => toggle(it, e.target.checked)} />
              <label htmlFor={`c-${it.id}`}>
                {it.special && <span className={styles.specialTag}>★ Special request{it.addedByName ? ` from ${it.addedByName}` : ''}</span>}
                <strong>{it.title}</strong>
                {!it.required && <span className="muted"> (optional)</span>}
                {it.requirePhoto && <span className={styles.flag} style={{ marginLeft: 8 }}>Photo required</span>}
                {it.description && <span className="muted" style={{ display: 'block', fontSize: '0.9rem' }}>{it.description}</span>}
                {it.done && <span className="muted" style={{ display: 'block', fontSize: '0.85rem' }}>✓ {it.doneByName ?? 'Someone'}{it.doneAt ? `, ${new Date(it.doneAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}</span>}
              </label>
            </div>
            {office && it.special && <button type="button" className={styles.linkBtnDark} onClick={() => removeSpecial(it.id)}>Remove special request</button>}
            <div className={styles.itemBody}>
              {(it.kind === 'measurement' || it.kind === 'quantity' || it.kind === 'text') && (
                <div className="field">
                  <label htmlFor={`v-${it.id}`}>{it.kind === 'text' ? 'Details' : it.kind === 'measurement' ? 'Measurement' : 'Quantity'}{it.unit ? ` (${it.unit})` : ''}</label>
                  <input id={`v-${it.id}`} defaultValue={it.value} maxLength={500} inputMode={it.kind === 'text' ? 'text' : 'decimal'}
                    onBlur={(e) => e.target.value !== it.value && update(it.id, { value: e.target.value })} />
                </div>
              )}
              {it.kind === 'supply' && it.supply && (
                <>
                  {(['needed', 'have', 'toBuy'] as const).map((k) => (
                    <div className="field" key={k}>
                      <label htmlFor={`${k}-${it.id}`}>{k === 'needed' ? 'Needed' : k === 'have' ? 'Have' : 'To buy'}</label>
                      <input id={`${k}-${it.id}`} defaultValue={it.supply![k]} maxLength={100}
                        onBlur={(e) => e.target.value !== it.supply![k] && update(it.id, { supply: { ...it.supply!, [k]: e.target.value } })} />
                    </div>
                  ))}
                  <div className="field">
                    <label htmlFor={`b-${it.id}`}>Who’s buying</label>
                    <select id={`b-${it.id}`} value={it.supply.buyer} onChange={(e) => update(it.id, { supply: { ...it.supply!, buyer: e.target.value } })}>
                      <option value="">Not decided</option>
                      {people.map((p) => <option key={p.uid} value={p.uid}>{displayName(p)}</option>)}
                    </select>
                  </div>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="checkbox" checked={it.supply.purchased} onChange={(e) => update(it.id, { supply: { ...it.supply!, purchased: e.target.checked } }, e.target.checked ? `Purchased: ${it.title}` : undefined)} /> Purchased
                  </label>
                </>
              )}
              <div className="field">
                <label htmlFor={`a-${it.id}`}>Assigned to</label>
                <select id={`a-${it.id}`} value={it.assignee ?? ''} onChange={(e) => update(it.id, { assignee: e.target.value || null })}>
                  <option value="">Anyone</option>
                  {people.map((p) => <option key={p.uid} value={p.uid}>{displayName(p)}</option>)}
                </select>
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label htmlFor={`n-${it.id}`}>Note</label>
                <textarea id={`n-${it.id}`} defaultValue={it.note} maxLength={1000} style={{ minHeight: 44 }}
                  onBlur={(e) => e.target.value !== it.note && update(it.id, { note: e.target.value })} />
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'grid', gap: 8 }}>
                {it.photos.length > 0 && (
                  <div className={styles.thumbs}>
                    {it.photos.map((p) => <a key={p.path} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt={`Photo for ${it.title}`} /></a>)}
                  </div>
                )}
                <label className="btn" style={{ justifySelf: 'start', cursor: 'pointer' }}>
                  {uploading === it.id ? 'Uploading…' : 'Add photo'}
                  <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={uploading !== null}
                    onChange={(e) => { addPhoto(it, e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              </div>
            </div>
          </li>
        ))}
        {list.items.length === 0 && <li className="muted">This checklist has no items. Edit its template to add some, or attach a different one.</li>}
      </ol>

      <div className={styles.saveBar}>
        <Link className="btn" href={`/admin/job?id=${jobId}`}>Back to job</Link>
        {office && <button className="btn" onClick={remove}>Remove from job</button>}
      </div>
    </div>
  );
}
