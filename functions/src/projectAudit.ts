import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { db, FieldValue } from './admin';

/** Writes an audit-log line whenever a portfolio project is created, changed or deleted. */
export const auditProjectWrites = onDocumentWritten({ document: 'publicProjects/{id}', region: 'us-east1' }, async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  const action = !before ? 'project.created' : !after ? 'project.deleted' : 'project.updated';
  const changed = before && after ? Object.keys({ ...before, ...after }).filter((k) => k !== 'updatedAt' && JSON.stringify(before[k]) !== JSON.stringify(after[k])) : [];
  await db.collection('auditLog').add({
    action,
    entity: 'publicProjects',
    entityId: event.params.id,
    actor: { uid: (after ?? before)?.updatedBy ?? null, role: null, anonymous: false },
    details: { title: (after ?? before)?.title ?? null, published: after?.published ?? null, changed },
    at: FieldValue.serverTimestamp(),
  });
});
