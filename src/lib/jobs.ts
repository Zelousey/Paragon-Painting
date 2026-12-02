'use client';

import { useEffect, useState } from 'react';
import {
  addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, runTransaction, serverTimestamp, setDoc, type DocumentData,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { firebase } from './firebase';
import { preparePortfolioPhoto } from './resizeImage';
import type { Job } from '../../shared/jobs';
import { instantiateItems, type ChecklistTemplate, type JobChecklist, type ItemPhoto } from '../../shared/checklists';

export type StaffMember = { uid: string; email: string; name: string; role: string };

/** Everyone with a staff role, for assignment pickers and showing names. */
export function useStaffDirectory() {
  const [list, setList] = useState<StaffMember[]>([]);
  useEffect(
    () =>
      onSnapshot(collection(firebase().db, 'users'), (s) =>
        setList(
          s.docs
            .map((d) => ({ uid: d.id, email: String(d.get('email') ?? ''), name: String(d.get('name') ?? ''), role: String(d.get('role') ?? '') }))
            .filter((m) => m.role)
            .sort((a, b) => displayName(a).localeCompare(displayName(b))),
        ),
      () => setList([]),
    ),
    [],
  );
  return list;
}
export const displayName = (m?: Pick<StaffMember, 'name' | 'email'> | null) => (m ? m.name || m.email.split('@')[0] : 'Unassigned');

const stamp = (uid: string) => ({ updatedAt: serverTimestamp(), updatedBy: uid });

export type JobInput = Omit<Job, 'id' | 'number'>;

// The customer portal matches jobs by email, and sign-in emails are lowercase.
const normalize = <T extends { customerEmail: string }>(d: T): T => ({ ...d, customerEmail: d.customerEmail.trim().toLowerCase() });

/** Creates a job with the next job number (#101, #102, …). Returns the new id. */
export async function createJob(data: JobInput, uid: string, actorName: string): Promise<string> {
  const { db } = firebase();
  const jobRef = doc(collection(db, 'jobs'));
  await runTransaction(db, async (tx) => {
    const cRef = doc(db, 'counters', 'jobs');
    const c = await tx.get(cRef);
    const number = c.exists() ? (c.get('next') as number) : 101;
    tx.set(cRef, { next: number + 1 });
    const { quote, internalNotes, ...pub } = normalize(data);
    tx.set(jobRef, { ...pub, number, createdAt: serverTimestamp(), createdBy: uid, ...stamp(uid) });
    tx.set(doc(db, 'jobs', jobRef.id, 'private', 'office'), { quote, internalNotes, ...stamp(uid) });
  });
  await logActivity(jobRef.id, uid, actorName, 'created', 'Job created' + (data.leadId ? ' from an estimate request' : ''), false);
  return jobRef.id;
}

export async function saveJob(id: string, data: Omit<Job, 'id'>, uid: string) {
  const { db } = firebase();
  const current = await getDoc(doc(db, 'jobs', id));
  const keep: DocumentData = current.exists() ? { createdAt: current.get('createdAt'), createdBy: current.get('createdBy') } : {};
  const { quote, internalNotes, ...pub } = normalize(data);
  await setDoc(doc(db, 'jobs', id), { ...pub, ...keep, ...stamp(uid) });
  await setDoc(doc(db, 'jobs', id, 'private', 'office'), { quote, internalNotes, ...stamp(uid) });
}

/** Office-only fields (quote, internal notes). */
export async function loadOffice(id: string): Promise<{ quote: number | null; internalNotes: string }> {
  const s = await getDoc(doc(firebase().db, 'jobs', id, 'private', 'office'));
  return { quote: (s.get('quote') as number | null) ?? null, internalNotes: (s.get('internalNotes') as string) ?? '' };
}

export function logActivity(jobId: string, uid: string, byName: string, type: string, text: string, internal = true) {
  return addDoc(collection(firebase().db, 'jobs', jobId, 'activity'), { type, text: text.slice(0, 2000), internal, by: uid, byName, at: serverTimestamp() });
}

export async function attachChecklist(jobId: string, t: ChecklistTemplate | null, uid: string, byName: string, extra: Partial<JobChecklist> = {}) {
  const data = {
    templateId: t?.id ?? null,
    name: t?.name ?? 'New checklist',
    category: t?.category ?? 'custom',
    blocksCompletion: t?.blocksCompletion ?? false,
    dueDate: '',
    assignedTo: null,
    items: instantiateItems(t?.items ?? []),
    completedAt: null,
    ...extra,
  };
  const r = await addDoc(collection(firebase().db, 'jobs', jobId, 'checklists'), { ...data, createdAt: serverTimestamp(), createdBy: uid, ...stamp(uid) });
  await logActivity(jobId, uid, byName, 'checklist', `Checklist added: ${data.name}`);
  return r.id;
}

export async function saveChecklist(jobId: string, c: JobChecklist, uid: string) {
  const { id, ...rest } = c;
  const current = await getDoc(doc(firebase().db, 'jobs', jobId, 'checklists', id));
  await setDoc(doc(firebase().db, 'jobs', jobId, 'checklists', id), {
    ...rest, createdAt: current.get('createdAt') ?? null, createdBy: current.get('createdBy') ?? uid, ...stamp(uid),
  });
}

/** Resizes (and strips location data from) a photo, then stores it with the job. */
export async function uploadJobPhoto(jobId: string, file: File, uid: string): Promise<ItemPhoto> {
  const { large } = await preparePortfolioPhoto(file);
  const path = `jobs/${jobId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const r = ref(firebase().storage, path);
  await uploadBytes(r, large, { contentType: 'image/jpeg' });
  return { path, url: await getDownloadURL(r), at: new Date().toISOString(), by: uid };
}

/** Shows the customer a price in the portal (office staff only). Pass null to stop showing it. */
export async function shareQuote(jobId: string, quote: number | null, note: string, uid: string, byName: string) {
  const r = doc(firebase().db, 'jobs', jobId, 'shared', 'quote');
  if (quote == null) {
    await deleteDoc(r);
    await logActivity(jobId, uid, byName, 'quote', 'Quote hidden from the customer portal');
  } else {
    await setDoc(r, { quote, note: note.slice(0, 1000), sharedAt: serverTimestamp(), sharedBy: uid });
    await logActivity(jobId, uid, byName, 'quote', `Quote shared with the customer: ${money(quote)}`);
  }
}

export type Message = { id: string; text: string; from: 'staff' | 'customer'; by: string; byName: string; at: { toDate(): Date } | null };

export function sendMessage(jobId: string, from: 'staff' | 'customer', uid: string, byName: string, text: string) {
  return addDoc(collection(firebase().db, 'jobs', jobId, 'messages'), { text: text.trim().slice(0, 2000), from, by: uid, byName: byName.slice(0, 100), at: serverTimestamp() });
}

export const today = () => new Date().toLocaleDateString('en-CA');
export const money = (n: number | null) => (n == null ? '–' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }));
