'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query, serverTimestamp, writeBatch } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { StaffGate, AdminShell, canEdit, type StaffUser } from '../StaffGate';
import { townName } from '../format';
import { coverPhoto, starterProjects, type PublicProject } from '../../../../shared/projects';
import styles from '../admin.module.css';

export default function ProjectsAdmin() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/projects" staff={staff}><ProjectList staff={staff} /></AdminShell>}</StaffGate>;
}

function ProjectList({ staff }: { staff: StaffUser }) {
  const [projects, setProjects] = useState<PublicProject[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const editable = canEdit(staff.role);

  useEffect(() => {
    const q = query(collection(firebase().db, 'publicProjects'), orderBy('order', 'asc'));
    return onSnapshot(q, (s) => setProjects(s.docs.map((d) => ({ ...(d.data() as Omit<PublicProject, 'id'>), id: d.id }))), (e) => setError(friendlyAuthError(e)));
  }, []);

  async function importStarters() {
    setBusy(true); setError('');
    try {
      const b = writeBatch(firebase().db);
      for (const p of starterProjects) {
        const { id, ...rest } = p;
        b.set(doc(firebase().db, 'publicProjects', id.replace(/^starter-/, '')), { ...rest, updatedAt: serverTimestamp(), updatedBy: staff.uid });
      }
      await b.commit();
    } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(false); }
  }

  async function move(i: number, dir: -1 | 1) {
    if (!projects) return;
    const a = projects[i], b = projects[i + dir];
    if (!b) return;
    const batch = writeBatch(firebase().db);
    const strip = ({ id, ...rest }: PublicProject) => rest; // eslint-disable-line @typescript-eslint/no-unused-vars
    batch.set(doc(firebase().db, 'publicProjects', a.id), { ...strip(a), order: b.order, updatedAt: serverTimestamp(), updatedBy: staff.uid });
    batch.set(doc(firebase().db, 'publicProjects', b.id), { ...strip(b), order: a.order === b.order ? a.order + dir : a.order, updatedAt: serverTimestamp(), updatedBy: staff.uid });
    try { await batch.commit(); } catch (e) { setError(friendlyAuthError(e)); }
  }

  return (
    <>
      <div className={styles.panelHead} style={{ marginBottom: 0 }}>
        <h1 className={styles.h1}>Projects &amp; map</h1>
        {editable && projects && projects.length > 0 && <Link className="btn btn-primary" href="/admin/projects/edit?id=new">Add a project</Link>}
      </div>
      <p className="muted">What visitors see on <Link href="/work">Our work</Link>, the project map, and the town and service pages. Changes appear on the website within about a minute.</p>
      {!editable && <p className={styles.preview}>You can view projects. Only the owner or an admin can change them.</p>}
      {error && <p className={styles.preview} role="alert">{error}</p>}

      {!projects ? (
        <div className="stack">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 72 }} />)}</div>
      ) : projects.length === 0 ? (
        <section className={styles.panel}>
          <h2 style={{ fontSize: '1.3rem' }}>Start with your photos</h2>
          <p style={{ margin: '10px 0 16px' }}>The website currently shows {starterProjects.length} starter projects made from the photos you sent (decks, dock, porch, stairs and patio, boiler room, office). Add them here to edit them: set the town (that puts them on the map), the date, and the wording. After that you can add new projects with your own photos.</p>
          {editable ? (
            <div className="btn-row">
              <button className="btn btn-primary" onClick={importStarters} disabled={busy}>{busy ? 'Adding…' : `Add the ${starterProjects.length} starter projects`}</button>
            </div>
          ) : <p className="muted">Ask the owner to add them.</p>}
        </section>
      ) : (
        <ul className={styles.projList}>
          {projects.map((p, i) => {
            const c = coverPhoto(p);
            return (
              <li key={p.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {c ? <img src={c.srcSm ?? c.src} alt="" /> : <span className={styles.noPhoto}>No photo</span>}
                <div>
                  <strong>{p.title}</strong>
                  <span className="muted">{p.townSlug ? townName(p.townSlug) : <em>No town yet: not on the map</em>} · {p.photos.length} photos</span>
                  <span>{p.published ? <span className={styles.status} data-s="Quote sent">Published</span> : <span className={styles.status}>Hidden</span>}{p.featured && <span className={styles.status} style={{ marginLeft: 6 }}>Featured</span>}</span>
                </div>
                {editable && (
                  <div className={styles.projActions}>
                    <button className="btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${p.title} up`}>↑</button>
                    <button className="btn" onClick={() => move(i, 1)} disabled={i === projects.length - 1} aria-label={`Move ${p.title} down`}>↓</button>
                    <Link className="btn btn-primary" href={`/admin/projects/edit?id=${p.id}`}>Edit</Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
