'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { preparePortfolioPhoto } from '@/lib/resizeImage';
import { towns } from '@/content/towns';
import { StaffGate, AdminShell, canEdit, type StaffUser } from '../../StaffGate';
import { PHOTO_KINDS, SERVICE_OPTIONS, slugify, type PhotoKind, type ProjectPhoto, type PublicProject } from '../../../../../shared/projects';
import { projectTypes } from '../../../../../shared/estimateQuestions';
import styles from '../../admin.module.css';

type Draft = Omit<PublicProject, 'id'>;
const empty: Draft = { slug: '', title: '', type: 'exterior', services: [], townSlug: null, completed: '', size: '', summary: '', photos: [], published: false, featured: false, order: 999 };
const KIND_LABEL: Record<PhotoKind, string> = { before: 'Before', after: 'After', progress: 'In progress', crew: 'Crew' };

export default function EditProjectPage() {
  return (
    <StaffGate>
      {(staff) => (
        <AdminShell active="/admin/projects" staff={staff}>
          <Suspense fallback={<RollerLoader />}><Editor staff={staff} /></Suspense>
        </AdminShell>
      )}
    </StaffGate>
  );
}

function Editor({ staff }: { staff: StaffUser }) {
  const router = useRouter();
  const param = useSearchParams().get('id') ?? 'new';
  const id = useMemo(() => (param === 'new' ? doc(collection(firebase().db, 'publicProjects')).id : param), [param]);
  const isNew = param === 'new';
  const [d, setD] = useState<Draft | null>(isNew ? empty : null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const editable = canEdit(staff.role);

  useEffect(() => {
    if (isNew) return;
    getDoc(doc(firebase().db, 'publicProjects', id))
      .then((s) => (s.exists() ? setD({ ...empty, ...(s.data() as Draft) }) : setError('Project not found.')))
      .catch((e) => setError(friendlyAuthError(e)));
  }, [id, isNew]);

  if (error && !d) return <p role="alert">{error} <Link href="/admin/projects">Back to projects</Link></p>;
  if (!d) return <RollerLoader label="Loading project" />;

  const set = (patch: Partial<Draft>) => { setMsg(''); setD({ ...d, ...patch }); };
  const setPhoto = (i: number, patch: Partial<ProjectPhoto>) => set({ photos: d.photos.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const movePhoto = (i: number, dir: -1 | 1) => {
    const ph = [...d.photos]; const j = i + dir;
    if (j < 0 || j >= ph.length) return;
    [ph[i], ph[j]] = [ph[j], ph[i]]; set({ photos: ph });
  };

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    const added: ProjectPhoto[] = [];
    try {
      for (const [n, f] of Array.from(files).entries()) {
        setBusy(`Preparing photo ${n + 1} of ${files.length}…`);
        const { large, small } = await preparePortfolioPhoto(f);
        const base = `${Date.now()}-${n}`;
        const { storage } = firebase();
        const bigRef = ref(storage, `public/projects/${id}/${base}.jpg`);
        const smRef = ref(storage, `public/projects/${id}/${base}-sm.jpg`);
        setBusy(`Uploading photo ${n + 1} of ${files.length}…`);
        await uploadBytes(bigRef, large, { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000' });
        await uploadBytes(smRef, small, { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000' });
        const hasBefore = d!.photos.some((p) => p.kind === 'before') || added.some((p) => p.kind === 'before');
        added.push({ src: await getDownloadURL(bigRef), srcSm: await getDownloadURL(smRef), kind: hasBefore ? 'after' : 'before', caption: '' });
      }
      set({ photos: [...d!.photos, ...added] });
      setMsg('Photos added. Set each one as Before or After, then save.');
    } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(''); }
  }

  async function save(publish?: boolean) {
    setError(''); setMsg('');
    const title = d!.title.trim();
    if (!title) return setError('Give the project a title.');
    let slug = slugify(d!.slug || title);
    setBusy('Saving…');
    try {
      const all = await getDocs(collection(firebase().db, 'publicProjects'));
      const taken = new Set(all.docs.filter((x) => x.id !== id).map((x) => x.get('slug')));
      for (let k = 2; taken.has(slug); k++) slug = `${slugify(d!.slug || title)}-${k}`;
      const order = isNew ? Math.max(0, ...all.docs.map((x) => Number(x.get('order')) || 0)) + 1 : d!.order;
      const data: Draft = { ...d!, title, slug, order, published: publish ?? d!.published, summary: d!.summary.trim(), size: d!.size.trim() };
      await setDoc(doc(firebase().db, 'publicProjects', id), { ...data, updatedAt: serverTimestamp(), updatedBy: staff.uid });
      setD(data);
      setMsg(data.published ? 'Saved. The website updates within about a minute.' : 'Saved as hidden: not shown on the website.');
      if (isNew) router.replace(`/admin/projects/edit?id=${id}`);
    } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(''); }
  }

  async function remove() {
    if (!confirm(`Delete “${d!.title || 'this project'}” from the website? This can’t be undone.`)) return;
    setBusy('Deleting…');
    try { await deleteDoc(doc(firebase().db, 'publicProjects', id)); router.push('/admin/projects'); }
    catch (e) { setError(friendlyAuthError(e)); setBusy(''); }
  }

  const ro = !editable || !!busy;
  return (
    <form className="stack" style={{ '--gap': '20px', maxWidth: 860 } as React.CSSProperties} onSubmit={(e) => { e.preventDefault(); save(); }}>
      <p className="eyebrow"><Link href="/admin/projects">Projects</Link> / {isNew ? 'New project' : d.title}</p>
      <h1 className={styles.h1}>{isNew ? 'New project' : 'Edit project'}</h1>
      {!editable && <p className={styles.preview}>View only: the owner or an admin can make changes.</p>}

      <section className={styles.panel}>
        <div className={styles.formGrid}>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="title">Title</label>
            <input id="title" value={d.title} disabled={ro} maxLength={120} onChange={(e) => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })} placeholder="e.g. Lakefront deck repaint" />
          </div>
          <div className="field">
            <label htmlFor="town">Town (puts it on the map)</label>
            <select id="town" value={d.townSlug ?? ''} disabled={ro} onChange={(e) => set({ townSlug: e.target.value || null })}>
              <option value="">Not set: not on the map</option>
              {towns.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
            <span className="hint">Only the town is shown, never the address.</span>
          </div>
          <div className="field">
            <label htmlFor="completed">Finished (month)</label>
            <input id="completed" type="month" value={d.completed} disabled={ro} onChange={(e) => set({ completed: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="type">Main type</label>
            <select id="type" value={d.type} disabled={ro} onChange={(e) => set({ type: e.target.value as Draft['type'] })}>
              {projectTypes.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="size">Size (optional)</label>
            <input id="size" value={d.size} disabled={ro} maxLength={120} onChange={(e) => set({ size: e.target.value })} placeholder="e.g. 3 rooms, 2-storey exterior" />
          </div>
          <fieldset className="field" style={{ gridColumn: '1 / -1' }}>
            <legend>Services shown (links it to those service pages)</legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px' }}>
              {SERVICE_OPTIONS.map((s) => (
                <label key={s.slug} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="checkbox" disabled={ro} checked={d.services.includes(s.slug)} onChange={(e) => set({ services: e.target.checked ? [...d.services, s.slug] : d.services.filter((x) => x !== s.slug) })} />{s.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="summary">Description</label>
            <textarea id="summary" value={d.summary} disabled={ro} maxLength={1500} onChange={(e) => set({ summary: e.target.value })} placeholder="What was done, products or colours used, anything that made it special." />
          </div>
          <div className="field">
            <label htmlFor="slug">Web address</label>
            <input id="slug" value={d.slug} disabled={ro} onChange={(e) => { setSlugTouched(true); set({ slug: e.target.value }); }} />
            <span className="hint">/work/{slugify(d.slug || d.title)}</span>
          </div>
          <div className="field" style={{ alignSelf: 'end' }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 400 }}><input type="checkbox" disabled={ro} checked={d.featured} onChange={(e) => set({ featured: e.target.checked })} /> Feature on the homepage</label>
          </div>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}><h2>Photos</h2><span className="muted">The first Before and first After make the slider</span></div>
        {d.photos.length === 0 && <p className="muted">No photos yet.</p>}
        <ul className={styles.photoEdit}>
          {d.photos.map((p, i) => (
            <li key={p.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.srcSm ?? p.src} alt="" />
              <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
                <select aria-label={`Photo ${i + 1} type`} value={p.kind} disabled={ro} onChange={(e) => setPhoto(i, { kind: e.target.value as PhotoKind })}>
                  {PHOTO_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                </select>
                <input aria-label={`Photo ${i + 1} caption`} value={p.caption} disabled={ro} maxLength={160} placeholder="Caption (optional)" onChange={(e) => setPhoto(i, { caption: e.target.value })} />
                {editable && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn" onClick={() => movePhoto(i, -1)} disabled={i === 0} aria-label="Move photo earlier">↑</button>
                    <button type="button" className="btn" onClick={() => movePhoto(i, 1)} disabled={i === d.photos.length - 1} aria-label="Move photo later">↓</button>
                    <button type="button" className="btn" onClick={() => set({ photos: d.photos.filter((_, j) => j !== i) })}>Remove</button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
        {editable && (
          <label className="btn" style={{ marginTop: 12 }}>
            Add photos
            <input className="sr-only" type="file" accept="image/*" multiple disabled={!!busy} onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
          </label>
        )}
        <p className="muted" style={{ fontSize: '0.88rem', marginTop: 10 }}>Photos are resized and their hidden location data is removed before upload. Only publish photos of a customer’s home with their permission, and photos of crew members with theirs; avoid house numbers and family photos.</p>
      </section>

      {error && <p className={styles.preview} role="alert">{error}</p>}
      {(msg || busy) && <p role="status">{busy || msg}</p>}
      {editable && (
        <div className={styles.saveBar}>
          <span className="muted">{d.published ? 'Published on the website' : 'Hidden from the website'}</span>
          <div className="btn-row">
            {!isNew && <button type="button" className="btn" onClick={remove} disabled={!!busy}>Delete</button>}
            <button type="submit" className="btn" disabled={!!busy}>Save</button>
            {d.published
              ? <button type="button" className="btn" onClick={() => save(false)} disabled={!!busy}>Hide from website</button>
              : <button type="button" className="btn btn-primary" onClick={() => save(true)} disabled={!!busy}>Save and publish</button>}
          </div>
        </div>
      )}
    </form>
  );
}
