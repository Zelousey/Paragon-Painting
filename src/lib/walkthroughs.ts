import { serverTimestamp } from 'firebase/firestore';
import type { Walkthrough } from '../../shared/walkthrough';

/** A new walkthroughs/{id} document (fields match the Firestore rules). */
export function newWalkthroughDoc(base: Partial<Walkthrough>, uid: string) {
  const title = [base.customerName, base.address].filter(Boolean).join(' – ') || 'New walk-through';
  return {
    title: title.slice(0, 120), customerName: base.customerName ?? '', address: base.address ?? '', townSlug: base.townSlug ?? '',
    leadId: base.leadId ?? null, jobId: base.jobId ?? null, customerId: base.customerId ?? null, propertyId: base.propertyId ?? null,
    rooms: [], transcript: '', status: 'draft',
    createdAt: serverTimestamp(), createdBy: uid, updatedAt: serverTimestamp(), updatedBy: uid,
  };
}


/** The walk-through for a job: linked to the job, or to the lead the job came from. */
export async function findWalkthroughForJob(job: { id: string; leadId: string | null }) {
  const { collection, getDocs, limit, query, where } = await import('firebase/firestore');
  const { firebase } = await import('./firebase');
  const db = firebase().db;
  const byJob = await getDocs(query(collection(db, 'walkthroughs'), where('jobId', '==', job.id), limit(1)));
  if (!byJob.empty) return { id: byJob.docs[0].id, linked: true };
  if (!job.leadId) return null;
  const byLead = await getDocs(query(collection(db, 'walkthroughs'), where('leadId', '==', job.leadId), limit(1)));
  return byLead.empty ? null : { id: byLead.docs[0].id, linked: false };
}
