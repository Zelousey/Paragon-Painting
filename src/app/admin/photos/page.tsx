'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { displayName, useStaffDirectory } from '@/lib/jobs';
import { JOB_PHOTO_KINDS, addJobPhoto, makePortfolioDraft, removeJobPhoto, setJobPhoto, type JobPhoto, type JobPhotoKind } from '@/lib/jobPhotos';
import { StaffGate, AdminShell, type StaffUser } from '../StaffGate';
import { bucketOf, jobLabel, type Job } from '../../../../shared/jobs';
import styles from '../admin.module.css';

export default function PhotosPage() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/photos" staff={staff}><Suspense fallback={<RollerLoader />}><Photos staff={staff} /></Suspense></AdminShell>}</StaffGate>;
}

function Photos({ staff }: { staff: StaffUser }) {
  const office = isOfficeRole(staff.role);
  const editor = staff.role === 'owner' || staff.role === 'admin';
  const router = useRouter();
  const params = useSearchParams();
  const people = useStaffDirectory();
  const me = displayName(people.find((p) => p.uid === staff.uid) ?? { name: '', email: staff.email });
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [jobId, setJobId] = useState(params.get('job') ?? '');
  const [photos, setPhotos] = useState<JobPhoto[] | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    return onSnapshot(collection(firebase().db, 'jobs'), (s) => setJobs(s.docs.map((d) => ({ ...(d.data() as Omit<Job, 'id'>), id: d.id })).filter((j) => j.status !== 'cancelled')), (e) => setError(friendlyAuthError(e)));
  }, []);

  // Current jobs first, then upcoming, then finished (most recent first).
  const sorted = useMemo(() => {
    // Current jobs first (yours before others), then upcoming, then finished.
    const rank = { current: 0, future: 1, past: 2 } as const;
    const mine = (j: Job) => (j.assigned.includes(staff.uid) ? 0 : 1);
    return [...(jobs ?? [])].sort((a, b) => rank[bucketOf(a)] - rank[bucketOf(b)] || mine(a) - mine(b) || b.number - a.number);
  }, [jobs, staff.uid]);
  useEffect(() => { if (!jobId && sorted.length) setJobId(sorted[0].id); }, [sorted, jobId]);

  useEffect(() => {
    if (!jobId) return;
    setPhotos(null); setPicked([]);
    return onSnapshot(query(collection(firebase().db, 'jobs', jobId, 'photos'), orderBy('at', 'desc')),
      (s) => setPhotos(s.docs.map((d) => ({ ...(d.data() as Omit<JobPhoto, 'id'>), id: d.id }))), (e) => setError(friendlyAuthError(e)));
  }, [jobId]);

  const job = sorted.find((j) => j.id === jobId);

  async function add(kind: JobPhotoKind, files: FileList | null) {
    if (!files?.length || !jobId) return;
    setError('');
    try {
      for (const [i, f] of Array.from(files).entries()) {
        setBusy(`Uploading ${i + 1} of ${files.length}…`);
        await addJobPhoto(jobId, f, kind, staff.uid, me);
      }
    } catch (e) { setError(friendlyAuthError(e)); } finally { setBusy(''); }
  }

  async function toPortfolio() {
    if (!job || !photos) return;
    setBusy('Copying photos to the portfolio…'); setError('');
    try {
      const id = await makePortfolioDraft(job, photos.filter((p) => picked.includes(p.id)), staff.uid);
      router.push(`/admin/projects/edit?id=${id}`);
    } catch (e) { setError(friendlyAuthError(e)); setBusy(''); }
  }

  if (!jobs) return <RollerLoader label="Loading jobs" />;
  return (
    <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
      <h1 className={styles.h1}>Before &amp; After pictures</h1>
      {sorted.length === 0 ? (
        <p className="muted">{office ? <>No jobs yet. Create one under <Link href="/admin/jobs">Jobs</Link>, then add its photos here.</> : 'No jobs yet.'}</p>
      ) : (
        <>
          <div className="field" style={{ maxWidth: 520 }}>
            <label htmlFor="job">Job</label>
            <select id="job" value={jobId} onChange={(e) => setJobId(e.target.value)}>
              {sorted.map((j) => <option key={j.id} value={j.id}>{jobLabel(j.number)} · {j.title}{bucketOf(j) === 'past' ? ' (finished)' : ''}</option>)}
            </select>
          </div>

          {/* Owner, 2026-12-16: open the page, add pictures, move on. */}
          <div className={styles.bigPhotoBtns}>
            <label className={styles.bigPhotoBtn} aria-disabled={!!busy}>
              <strong>Add BEFORE pictures</strong><span>Before any work starts</span>
              <input type="file" accept="image/*" multiple className="sr-only" disabled={!!busy} onChange={(e) => { add('before', e.target.files); e.target.value = ''; }} />
            </label>
            <label className={styles.bigPhotoBtn} data-after aria-disabled={!!busy}>
              <strong>Add AFTER pictures</strong><span>When it’s finished</span>
              <input type="file" accept="image/*" multiple className="sr-only" disabled={!!busy} onChange={(e) => { add('after', e.target.files); e.target.value = ''; }} />
            </label>
          </div>
          <label className="btn" style={{ justifySelf: 'start' }} aria-disabled={!!busy}>
            Other job-site pictures
            <input type="file" accept="image/*" multiple className="sr-only" disabled={!!busy} onChange={(e) => { add('progress', e.target.files); e.target.value = ''; }} />
          </label>
          <p className="muted" style={{ fontSize: '0.9rem' }}>You can pick several pictures at once. On a phone this opens the camera or your photos. Pictures are resized and location data is removed; only Paragon staff can see them.</p>
          {busy && <p role="status"><strong>{busy}</strong></p>}
          {error && <p className={styles.preview} role="alert">{error}</p>}

          {!photos ? <div className="skeleton" style={{ height: 160 }} /> : photos.length === 0 ? (
            <p className="muted">No pictures for this job yet. Start with a few wide “before” shots of each area.</p>
          ) : JOB_PHOTO_KINDS.map((k) => {
            const list = photos.filter((p) => p.kind === k.id);
            if (!list.length) return null;
            return (
              <section key={k.id} className={styles.panel}>
                <div className={styles.panelHead}><h2>{k.label}</h2><span className="muted">{list.length}</span></div>
                <ul className={styles.photoGrid}>
                  {list.map((p) => {
                    const mine = p.by === staff.uid;
                    return (
                      <li key={p.id} data-picked={picked.includes(p.id) || undefined}>
                        <a href={p.url} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.urlSm} alt={`${k.label} photo`} loading="lazy" />
                        </a>
                        <span className="muted" style={{ fontSize: '0.8rem' }}>{p.byName}{p.at ? ` · ${p.at.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}</span>
                        {(office || mine) && (
                          <div className={styles.photoTools}>
                            <select aria-label="Photo type" value={p.kind} onChange={(e) => setJobPhoto(jobId, p.id, { kind: e.target.value as JobPhotoKind }).catch((er) => setError(friendlyAuthError(er)))}>
                              {JOB_PHOTO_KINDS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                            </select>
                            <button className="btn" onClick={() => confirm('Delete this photo?') && removeJobPhoto(jobId, p).catch((er) => setError(friendlyAuthError(er)))}>Delete</button>
                          </div>
                        )}
                        {editor && (
                          <label className={styles.pick}><input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked((c) => (e.target.checked ? [...c, p.id] : c.filter((x) => x !== p.id)))} /> Use on website</label>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}

          {editor && photos && photos.length > 0 && (
            <div className={styles.saveBar}>
              <span>{picked.length ? `${picked.length} photo${picked.length > 1 ? 's' : ''} chosen for the website` : 'Tick “Use on website” on the best before and after photos.'}</span>
              <button className="btn btn-primary" disabled={!picked.length || !!busy} onClick={toPortfolio}>Create portfolio draft</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
