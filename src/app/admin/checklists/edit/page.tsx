'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { addDoc, collection, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { StaffGate, AdminShell, type StaffUser } from '../../StaffGate';
import { CHECKLIST_CATEGORIES, ITEM_KINDS, blankItem, type ChecklistTemplate, type TemplateItem } from '../../../../../shared/checklists';
import styles from '../../admin.module.css';

type Draft = Omit<ChecklistTemplate, 'id'>;
const empty: Draft = { name: '', category: 'custom', description: '', items: [blankItem()], blocksCompletion: false };

export default function TemplateEditPage() {
  return (
    <StaffGate>
      {(staff) => (
        <AdminShell active="/admin/checklists" staff={staff}>
          {isOfficeRole(staff.role) ? <Suspense fallback={<RollerLoader />}><Builder staff={staff} /></Suspense> : <p>Only office staff can edit templates.</p>}
        </AdminShell>
      )}
    </StaffGate>
  );
}

function Builder({ staff }: { staff: StaffUser }) {
  const id = useSearchParams().get('id') ?? 'new';
  const isNew = id === 'new';
  const router = useRouter();
  const [d, setD] = useState<Draft | null>(isNew ? empty : null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isNew) return;
    getDoc(doc(firebase().db, 'checklistTemplates', id))
      .then((s) => (s.exists() ? setD({ ...empty, ...(s.data() as Draft) }) : setError('Template not found.')))
      .catch((e) => setError(friendlyAuthError(e)));
  }, [id, isNew]);

  if (error && !d) return <p role="alert">{error} <Link href="/admin/checklists">Back</Link></p>;
  if (!d) return <RollerLoader label="Loading" />;
  const set = (p: Partial<Draft>) => setD({ ...d, ...p });
  const setItem = (i: number, p: Partial<TemplateItem>) => set({ items: d.items.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const move = (i: number, by: number) => {
    const items = [...d.items];
    const [x] = items.splice(i, 1);
    items.splice(i + by, 0, x);
    set({ items });
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const items = d!.items.filter((i) => i.title.trim()).map((i) => {
      const { unit, ...rest } = i;
      return { ...rest, title: i.title.trim().slice(0, 200), description: i.description.slice(0, 500), ...(unit ? { unit: unit.slice(0, 20) } : {}) };
    });
    if (!d!.name.trim()) return setError('Give the template a name.');
    if (!items.length) return setError('Add at least one item.');
    setBusy(true); setError('');
    const data = { ...d!, name: d!.name.trim(), items, updatedAt: serverTimestamp(), updatedBy: staff.uid };
    if (!data.starter) delete data.starter;
    try {
      if (isNew) await addDoc(collection(firebase().db, 'checklistTemplates'), data);
      else await setDoc(doc(firebase().db, 'checklistTemplates', id), data);
      router.push('/admin/checklists');
    } catch (err) { setError(friendlyAuthError(err)); setBusy(false); }
  }

  return (
    <form onSubmit={save} className="stack" style={{ '--gap': '18px', maxWidth: 900 } as React.CSSProperties}>
      <p className="eyebrow"><Link href="/admin/checklists">Checklists</Link> / {isNew ? 'New template' : 'Edit template'}</p>
      <h1 className={styles.h1}>{isNew ? 'New checklist template' : d.name || 'Edit template'}</h1>
      <section className={styles.panel}>
        <div className={styles.formGrid}>
          <div className="field"><label htmlFor="nm">Name</label><input id="nm" value={d.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Deck staining prep" /></div>
          <div className="field">
            <label htmlFor="cat">Type</label>
            <select id="cat" value={d.category} onChange={(e) => set({ category: e.target.value as Draft['category'] })}>
              {CHECKLIST_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}><label htmlFor="ds">Description</label><input id="ds" value={d.description} maxLength={300} onChange={(e) => set({ description: e.target.value })} placeholder="When to use it" /></div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', gridColumn: '1 / -1' }}>
            <input type="checkbox" checked={d.blocksCompletion} onChange={(e) => set({ blocksCompletion: e.target.checked })} />
            A job can’t be marked complete until this checklist’s required items are done
          </label>
        </div>
      </section>
      <section className={styles.panel}>
        <div className={styles.panelHead}><h2>Items</h2><span className="muted">{d.items.length}</span></div>
        <ol className={styles.items}>
          {d.items.map((it, i) => (
            <li key={it.id} className={styles.tplItem}>
              <div className={styles.formGrid}>
                <div className="field" style={{ gridColumn: '1 / -1' }}><label htmlFor={`t-${it.id}`}>Item {i + 1}</label><input id={`t-${it.id}`} value={it.title} maxLength={200} onChange={(e) => setItem(i, { title: e.target.value })} placeholder="What needs doing or checking" /></div>
                <div className="field" style={{ gridColumn: '1 / -1' }}><label htmlFor={`d-${it.id}`}>Instructions (optional)</label><input id={`d-${it.id}`} value={it.description} maxLength={500} onChange={(e) => setItem(i, { description: e.target.value })} /></div>
                <div className="field">
                  <label htmlFor={`k-${it.id}`}>Records</label>
                  <select id={`k-${it.id}`} value={it.kind} onChange={(e) => setItem(i, { kind: e.target.value as TemplateItem['kind'] })}>
                    {ITEM_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                  </select>
                </div>
                {(it.kind === 'measurement' || it.kind === 'quantity') && (
                  <div className="field"><label htmlFor={`u-${it.id}`}>Unit</label><input id={`u-${it.id}`} value={it.unit ?? ''} maxLength={20} onChange={(e) => setItem(i, { unit: e.target.value })} placeholder="sq ft, gal, hours" /></div>
                )}
              </div>
              <div className={styles.row}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={it.required} onChange={(e) => setItem(i, { required: e.target.checked })} /> Required</label>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={it.requirePhoto} onChange={(e) => setItem(i, { requirePhoto: e.target.checked })} /> Photo required</label>
                <span style={{ marginLeft: 'auto' }} className={styles.row}>
                  <button type="button" className="btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move item ${i + 1} up`}>↑</button>
                  <button type="button" className="btn" disabled={i === d.items.length - 1} onClick={() => move(i, 1)} aria-label={`Move item ${i + 1} down`}>↓</button>
                  <button type="button" className="btn" onClick={() => set({ items: d.items.filter((_, j) => j !== i) })}>Remove</button>
                </span>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="btn" style={{ marginTop: 12 }} disabled={d.items.length >= 200} onClick={() => set({ items: [...d.items, blankItem()] })}>Add item</button>
      </section>
      {error && <p className={styles.preview} role="alert">{error}</p>}
      <div className={styles.saveBar}>
        <Link className="btn" href="/admin/checklists">Cancel</Link>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save template'}</button>
      </div>
    </form>
  );
}
