'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { categoryLabel, starterTemplates, type ChecklistTemplate } from '../../../../shared/checklists';
import styles from '../admin.module.css';

export default function ChecklistsPage() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/checklists" staff={staff}><Templates staff={staff} /></AdminShell>}</StaffGate>;
}

function Templates({ staff }: { staff: StaffUser }) {
  const office = isOfficeRole(staff.role);
  const router = useRouter();
  const [list, setList] = useState<ChecklistTemplate[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => onSnapshot(collection(firebase().db, 'checklistTemplates'),
    (s) => setList(s.docs.map((d) => ({ ...(d.data() as Omit<ChecklistTemplate, 'id'>), id: d.id })).sort((a, b) => a.name.localeCompare(b.name))),
    (e) => setError(friendlyAuthError(e))), []);

  const missing = starterTemplates.filter((s) => !list?.some((t) => t.starter === s.starter));
  const stamp = { updatedAt: serverTimestamp(), updatedBy: staff.uid };

  async function addStarters() {
    setBusy(true); setError('');
    try {
      const { db } = firebase();
      const b = writeBatch(db);
      for (const s of missing) b.set(doc(collection(db, 'checklistTemplates')), { ...s, ...stamp });
      await b.commit();
    } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(false); }
  }

  async function duplicate(t: ChecklistTemplate) {
    setBusy(true); setError('');
    try {
      const { id: _id, starter: _s, ...rest } = t;
      const r = await addDoc(collection(firebase().db, 'checklistTemplates'), { ...rest, name: `${t.name} (copy)`.slice(0, 120), ...stamp });
      router.push(`/admin/checklists/edit?id=${r.id}`);
    } catch (e) { setError(friendlyAuthError(e)); setBusy(false); }
  }

  async function remove(t: ChecklistTemplate) {
    if (!confirm(`Delete the template “${t.name}”? Checklists already on jobs are not affected.`)) return;
    try { await deleteDoc(doc(firebase().db, 'checklistTemplates', t.id)); } catch (e) { setError(friendlyAuthError(e)); }
  }

  return (
    <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
      <div className={styles.panelHead} style={{ marginBottom: 0 }}>
        <h1 className={styles.h1}>Checklist templates</h1>
        {office && <Link className="btn btn-primary" href="/admin/checklists/edit?id=new">New template</Link>}
      </div>
      <p className="muted" style={{ maxWidth: 720 }}>
        Templates are reusable lists. Adding one to a job makes a separate copy for that job, so changing a template later never changes a checklist a crew is already working on.
        To fill in a checklist, open the job from <Link href="/admin/jobs">Jobs</Link>.
      </p>
      {error && <p className={styles.preview} role="alert">{error}</p>}
      {office && list && missing.length > 0 && (
        <section className={styles.panel}>
          <p style={{ marginBottom: 10 }}>{missing.length} built-in templates from your spec (estimating, daily cleanup, final cleanup, supplies, prep, quality control and more) haven’t been added for editing yet. They can already be attached to jobs as they are.</p>
          <button className="btn" onClick={addStarters} disabled={busy}>{busy ? 'Adding…' : `Add ${missing.length} built-in templates so I can edit them`}</button>
        </section>
      )}
      {!list ? <div className="skeleton" style={{ height: 120 }} /> : list.length === 0 ? (
        <section className={styles.panel}><p className="muted">No saved templates yet.{office ? ' Add the built-in ones above or create your own.' : ''}</p></section>
      ) : (
        <ul className={styles.tplList}>
          {list.map((t) => (
            <li key={t.id} className={styles.panel} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <span>
                <strong>{t.name}</strong> <span className="muted">· {categoryLabel(t.category)} · {t.items.length} items</span>
                {t.blocksCompletion && <span className={styles.flag} style={{ marginLeft: 8 }}>Required to finish a job</span>}
                {t.description && <span className="muted" style={{ display: 'block', fontSize: '0.9rem' }}>{t.description}</span>}
              </span>
              {office && (
                <span className={styles.row}>
                  <Link className="btn" href={`/admin/checklists/edit?id=${t.id}`}>Edit</Link>
                  <button className="btn" onClick={() => duplicate(t)} disabled={busy}>Duplicate</button>
                  <button className="btn" onClick={() => remove(t)}>Delete</button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
