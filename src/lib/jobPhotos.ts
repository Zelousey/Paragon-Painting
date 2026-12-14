'use client';

import { addDoc, collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { deleteObject, getBlob, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { firebase } from './firebase';
import { preparePortfolioPhoto } from './resizeImage';
import { slugify, type ProjectPhoto } from '../../shared/projects';
import type { Job } from '../../shared/jobs';

// Before/after photos taken on the job (jobs/{jobId}/photos). Staff-only: only staff who can see
// the job can see its photos. The owner/admin can copy chosen ones into a portfolio draft.

export type JobPhotoKind = 'before' | 'after' | 'progress';
export const JOB_PHOTO_KINDS: { id: JobPhotoKind; label: string }[] = [
  { id: 'before', label: 'Before' },
  { id: 'after', label: 'After' },
  { id: 'progress', label: 'In progress' },
];
export type JobPhoto = {
  id: string; kind: JobPhotoKind; caption: string;
  path: string; pathSm: string; url: string; urlSm: string;
  by: string; byName: string; at: { toDate(): Date } | null;
};

/** Resizes (keeping quality, removing location data), uploads a large + small copy, records it. */
export async function addJobPhoto(jobId: string, file: File, kind: JobPhotoKind, uid: string, byName: string) {
  const { storage, db } = firebase();
  const { large, small } = await preparePortfolioPhoto(file);
  const base = `jobs/${jobId}/photos/${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const big = ref(storage, `${base}.jpg`), sm = ref(storage, `${base}-sm.jpg`);
  await uploadBytes(big, large, { contentType: 'image/jpeg' });
  await uploadBytes(sm, small, { contentType: 'image/jpeg' });
  await addDoc(collection(db, 'jobs', jobId, 'photos'), {
    kind, caption: '', path: big.fullPath, pathSm: sm.fullPath, url: await getDownloadURL(big), urlSm: await getDownloadURL(sm),
    by: uid, byName: byName.slice(0, 100), at: serverTimestamp(),
  });
}

export const setJobPhoto = (jobId: string, id: string, patch: Partial<Pick<JobPhoto, 'kind' | 'caption'>>) =>
  updateDoc(doc(firebase().db, 'jobs', jobId, 'photos', id), patch);

export async function removeJobPhoto(jobId: string, p: JobPhoto) {
  const { db, storage } = firebase();
  await deleteDoc(doc(db, 'jobs', jobId, 'photos', p.id));
  // The files stay if the delete isn't allowed (Storage keeps job photos; see storage.rules).
  await Promise.all([p.path, p.pathSm].map((x) => deleteObject(ref(storage, x)).catch(() => undefined)));
}

/**
 * Owner/admin: copies the chosen job photos into the public portfolio folder and creates an
 * unpublished portfolio project to finish in Projects & map. Returns the new project's id.
 */
export async function makePortfolioDraft(job: Job, photos: JobPhoto[], uid: string): Promise<string> {
  const { db, storage } = firebase();
  const id = doc(collection(db, 'publicProjects')).id;
  const out: ProjectPhoto[] = [];
  for (const [n, p] of photos.entries()) {
    const base = `public/projects/${id}/${Date.now()}-${n}`;
    const [bigBlob, smBlob] = await Promise.all([getBlob(ref(storage, p.path)), getBlob(ref(storage, p.pathSm))]);
    const big = ref(storage, `${base}.jpg`), sm = ref(storage, `${base}-sm.jpg`);
    await uploadBytes(big, bigBlob, { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000' });
    await uploadBytes(sm, smBlob, { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000' });
    out.push({ src: await getDownloadURL(big), srcSm: await getDownloadURL(sm), kind: p.kind, caption: p.caption });
  }
  const taken = new Set((await getDocs(collection(db, 'publicProjects'))).docs.map((d) => d.get('slug')));
  let slug = slugify(job.title) || `project-${job.number}`;
  for (let k = 2; taken.has(slug); k++) slug = `${slugify(job.title)}-${k}`;
  const type = (['interior', 'exterior', 'cabinets', 'trim', 'commercial'] as const).find((t) => job.title.toLowerCase().includes(t)) ?? 'exterior';
  await setDoc(doc(db, 'publicProjects', id), {
    slug, title: job.title.slice(0, 120), type, services: [], townSlug: job.townSlug || null, completed: (job.completedAt ?? '').slice(0, 7),
    size: '', summary: '', photos: out, published: false, featured: false, order: 999, updatedAt: serverTimestamp(), updatedBy: uid,
  });
  return id;
}
