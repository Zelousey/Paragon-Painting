import type { Transaction, WriteBatch } from 'firebase-admin/firestore';
import { db, FieldValue } from './admin';

export type AuditEntry = {
  action: string; // e.g. 'estimate.submitted', 'role.changed'
  entity: string; // collection name
  entityId: string;
  actor: { uid: string; role: string | null; anonymous: boolean };
  details?: Record<string, unknown>; // never secrets; personal data only where needed
};

/** Adds an append-only audit log line to a batch or transaction (written with the change itself). */
export function addAudit(w: WriteBatch | Transaction, e: AuditEntry) {
  const ref = db.collection('auditLog').doc();
  const doc = { ...e, at: FieldValue.serverTimestamp() };
  if ('commit' in w) (w as WriteBatch).set(ref, doc);
  else (w as Transaction).set(ref, doc);
  return ref.id;
}
