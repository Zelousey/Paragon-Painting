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

