// Jobs, checklists, activity and templates: office staff vs crew, run against the emulators.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { ref, uploadBytes, getBytes } from 'firebase/storage';

let env: RulesTestEnvironment;
const tok = (role: string, provider = 'password') => ({ role, firebase: { sign_in_provider: provider } }) as unknown as TokenOptions;
const img = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const office = () => env.authenticatedContext('est1', tok('estimator'));
const owner = () => env.authenticatedContext('own1', tok('owner'));
const crewOn = () => env.authenticatedContext('crewA', tok('crew')); // assigned to job j1
const crewOff = () => env.authenticatedContext('crewB', tok('crew')); // not assigned

const job = (uid: string, extra: Record<string, unknown> = {}) => ({
  number: 101, title: 'Exterior repaint', status: 'scheduled', customerName: 'Pat', customerPhone: '', customerEmail: '',
  address: '1 Main St', townSlug: 'holland', description: '', startDate: '2026-12-10', dueDate: '', completedAt: null,
  assigned: ['crewA'], leadId: null, createdAt: serverTimestamp(), createdBy: uid, updatedAt: serverTimestamp(), updatedBy: uid, ...extra,
});
const item = { id: 'i1', title: 'Sweep', description: '', kind: 'task', required: true, requirePhoto: false, done: false, doneBy: null, doneByName: null, doneAt: null, assignee: null, note: '', value: '', photos: [] };
const checklist = (uid: string, extra: Record<string, unknown> = {}) => ({
  templateId: null, name: 'Daily cleanup', category: 'daily_cleanup', blocksCompletion: true, dueDate: '', assignedTo: null,
  items: [item], completedAt: null, createdAt: null, createdBy: 'est1', updatedAt: serverTimestamp(), updatedBy: uid, ...extra,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-paragon',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'jobs/j1'), { ...job('est1'), updatedAt: new Date(), createdAt: new Date() });
    await setDoc(doc(db, 'jobs/j1/private/office'), { quote: 4200, internalNotes: 'Tight budget' });
    await setDoc(doc(db, 'jobs/j1/checklists/c1'), { ...checklist('est1'), updatedAt: new Date() });
    await setDoc(doc(db, 'jobs/j1/activity/a1'), { type: 'note', text: 'hi', internal: true, by: 'est1', byName: 'E', at: new Date() });
    await setDoc(doc(db, 'checklistTemplates/t1'), { name: 'Prep', category: 'prep', description: '', items: [], blocksCompletion: false });
    await setDoc(doc(db, 'users/crewA'), { email: 'a@example.com', role: 'crew' });
  });
});

describe('Firestore: jobs', () => {
  it('office staff create jobs and take job numbers; crew and anonymous sessions cannot', async () => {
    await assertSucceeds(setDoc(doc(office().firestore(), 'jobs/j2'), job('est1', { number: 102 })));
    await assertSucceeds(setDoc(doc(office().firestore(), 'counters/jobs'), { next: 102 }));
    await assertSucceeds(updateDoc(doc(office().firestore(), 'counters/jobs'), { next: 103 }));
    await assertFails(updateDoc(doc(office().firestore(), 'counters/jobs'), { next: 50 }));
    await assertFails(setDoc(doc(crewOn().firestore(), 'jobs/j3'), job('crewA')));
    await assertFails(setDoc(doc(env.authenticatedContext('est1', tok('estimator', 'anonymous')).firestore(), 'jobs/j3'), job('est1')));
  });
  it('money and unknown fields cannot go on the job itself', async () => {
    await assertFails(setDoc(doc(office().firestore(), 'jobs/j2'), job('est1', { quote: 5000 })));
    await assertFails(setDoc(doc(office().firestore(), 'jobs/j2'), job('est1', { status: 'done' })));
    await assertFails(setDoc(doc(office().firestore(), 'jobs/j2'), job('someoneElse')));
  });
  it('staff see every job (where everyone is working), assigned or not; anonymous sessions see none', async () => {
    await assertSucceeds(getDoc(doc(crewOn().firestore(), 'jobs/j1')));
    await assertSucceeds(getDoc(doc(crewOff().firestore(), 'jobs/j1')));
    await assertSucceeds(getDocs(query(collection(crewOn().firestore(), 'jobs'), where('assigned', 'array-contains', 'crewA'))));
    await assertSucceeds(getDocs(collection(crewOn().firestore(), 'jobs')));
    await assertFails(getDocs(collection(env.authenticatedContext('v', tok('', 'anonymous')).firestore(), 'jobs')));
  });
  it('crew cannot edit the job or change its number; office can edit', async () => {
    await assertFails(updateDoc(doc(crewOn().firestore(), 'jobs/j1'), { status: 'completed', updatedAt: serverTimestamp(), updatedBy: 'crewA' }));
    await assertSucceeds(updateDoc(doc(office().firestore(), 'jobs/j1'), { status: 'in_progress', updatedAt: serverTimestamp(), updatedBy: 'est1' }));
    await assertFails(updateDoc(doc(office().firestore(), 'jobs/j1'), { number: 999, updatedAt: serverTimestamp(), updatedBy: 'est1' }));
  });
  it('only owner/admin delete jobs', async () => {
    await assertFails(deleteDoc(doc(office().firestore(), 'jobs/j1')));
    await assertSucceeds(deleteDoc(doc(owner().firestore(), 'jobs/j1')));
  });
  it('quote and internal notes: office only, never crew', async () => {
    await assertSucceeds(getDoc(doc(office().firestore(), 'jobs/j1/private/office')));
    await assertFails(getDoc(doc(crewOn().firestore(), 'jobs/j1/private/office')));
    await assertFails(setDoc(doc(crewOn().firestore(), 'jobs/j1/private/office'), { quote: 1, internalNotes: '', updatedAt: serverTimestamp(), updatedBy: 'crewA' }));
    await assertSucceeds(setDoc(doc(office().firestore(), 'jobs/j1/private/office'), { quote: 4500, internalNotes: 'ok', updatedAt: serverTimestamp(), updatedBy: 'est1' }));
  });
  it('staff names are readable by any staff member', async () => {
    await assertSucceeds(getDoc(doc(crewOff().firestore(), 'users/crewA')));
    await assertFails(getDoc(doc(env.authenticatedContext('v', tok('', 'anonymous')).firestore(), 'users/crewA')));
  });
});

describe('Firestore: job checklists and activity', () => {
  const ticked = (uid: string) => [{ ...item, done: true, doneBy: uid, doneByName: 'A', doneAt: '2026-12-02T10:00:00Z' }];
  it('staff can read and tick items on any job (owner, 2026-12-16: staff see every job)', async () => {
    await assertSucceeds(getDoc(doc(crewOn().firestore(), 'jobs/j1/checklists/c1')));
    await assertSucceeds(getDoc(doc(crewOff().firestore(), 'jobs/j1/checklists/c1')));
    await assertSucceeds(updateDoc(doc(crewOn().firestore(), 'jobs/j1/checklists/c1'), { items: ticked('crewA'), updatedAt: serverTimestamp(), updatedBy: 'crewA' }));
    await assertSucceeds(updateDoc(doc(crewOff().firestore(), 'jobs/j1/checklists/c1'), { items: ticked('crewB'), updatedAt: serverTimestamp(), updatedBy: 'crewB' }));
  });
  it('crew cannot rename, unblock, add or remove items, create or delete checklists', async () => {
    const c = doc(crewOn().firestore(), 'jobs/j1/checklists/c1');
    await assertFails(updateDoc(c, { blocksCompletion: false, updatedAt: serverTimestamp(), updatedBy: 'crewA' }));
    await assertFails(updateDoc(c, { items: [], updatedAt: serverTimestamp(), updatedBy: 'crewA' }));
    await assertFails(deleteDoc(c));
    await assertFails(setDoc(doc(crewOn().firestore(), 'jobs/j1/checklists/c2'), checklist('crewA')));
  });
  it('office staff attach, edit and remove checklists', async () => {
    await assertSucceeds(setDoc(doc(office().firestore(), 'jobs/j1/checklists/c2'), checklist('est1')));
    await assertSucceeds(updateDoc(doc(office().firestore(), 'jobs/j1/checklists/c2'), { blocksCompletion: false, updatedAt: serverTimestamp(), updatedBy: 'est1' }));
    await assertSucceeds(deleteDoc(doc(office().firestore(), 'jobs/j1/checklists/c2')));
    await assertFails(setDoc(doc(office().firestore(), 'jobs/j1/checklists/c3'), checklist('est1', { secret: 1 })));
  });
  it('activity is append-only, signed by its author', async () => {
    const add = (ctx: ReturnType<typeof office>, by: string) =>
      addDoc(collection(ctx.firestore(), 'jobs/j1/activity'), { type: 'note', text: 'Primer done', internal: true, by, byName: 'X', at: serverTimestamp() });
    await assertSucceeds(add(crewOn(), 'crewA'));
    await assertFails(add(crewOn(), 'est1'));
    await assertSucceeds(add(crewOff(), 'crewB'));
    await assertFails(add(env.authenticatedContext('v', tok('', 'anonymous')), 'v'));
    await assertFails(updateDoc(doc(office().firestore(), 'jobs/j1/activity/a1'), { text: 'changed' }));
    await assertFails(deleteDoc(doc(owner().firestore(), 'jobs/j1/activity/a1')));
  });
});

describe('Firestore: checklist templates', () => {
  const tpl = (uid: string) => ({ name: 'Deck prep', category: 'prep', description: '', items: [], blocksCompletion: false, updatedAt: serverTimestamp(), updatedBy: uid });
  it('all staff read; office writes; crew and visitors cannot', async () => {
    await assertSucceeds(getDoc(doc(crewOff().firestore(), 'checklistTemplates/t1')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'checklistTemplates/t1')));
    await assertSucceeds(setDoc(doc(office().firestore(), 'checklistTemplates/t2'), tpl('est1')));
    await assertFails(setDoc(doc(crewOn().firestore(), 'checklistTemplates/t3'), tpl('crewA')));
    await assertFails(deleteDoc(doc(crewOn().firestore(), 'checklistTemplates/t1')));
    await assertSucceeds(deleteDoc(doc(office().firestore(), 'checklistTemplates/t1')));
  });
});

describe('Storage: job photos', () => {
  it('staff upload and read job photos; visitors cannot; no overwrite', async () => {
    await assertSucceeds(uploadBytes(ref(crewOn().storage(), 'jobs/j1/1-a.jpg'), img, { contentType: 'image/jpeg' }));
    await assertSucceeds(getBytes(ref(office().storage(), 'jobs/j1/1-a.jpg')));
    await assertFails(uploadBytes(ref(crewOn().storage(), 'jobs/j1/1-a.jpg'), img, { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(env.authenticatedContext('v', tok('', 'anonymous')).storage(), 'jobs/j1/2-a.jpg'), img, { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(crewOn().storage(), 'jobs/j1/3-a.txt'), new Uint8Array([1]), { contentType: 'text/plain' }));
  });
});

describe('Firestore: job photos', () => {
  const photo = (uid: string, extra: Record<string, unknown> = {}) => ({
    kind: 'before', caption: '', path: 'jobs/j1/photos/1-a.jpg', pathSm: 'jobs/j1/photos/1-a-sm.jpg', url: 'u', urlSm: 'u',
    by: uid, byName: 'A', at: serverTimestamp(), ...extra,
  });
  it('staff add photos to any job, signed as themselves; visitors cannot', async () => {
    await assertSucceeds(setDoc(doc(crewOn().firestore(), 'jobs/j1/photos/p1'), photo('crewA')));
    await assertSucceeds(setDoc(doc(crewOff().firestore(), 'jobs/j1/photos/p2'), photo('crewB')));
    await assertFails(setDoc(doc(env.authenticatedContext('v', tok('', 'anonymous')).firestore(), 'jobs/j1/photos/p6'), photo('v')));
    await assertFails(setDoc(doc(crewOn().firestore(), 'jobs/j1/photos/p3'), photo('someoneElse')));
    await assertFails(setDoc(doc(crewOn().firestore(), 'jobs/j1/photos/p4'), photo('crewA', { kind: 'selfie' })));
    await assertFails(setDoc(doc(crewOn().firestore(), 'jobs/j1/photos/p5'), photo('crewA', { path: 'jobs/OTHER/photos/x.jpg' })));
  });
  it('relabel/delete: your own photo or office staff; nobody else; never the file path', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'jobs/j1/photos/q1'), { ...photo('crewA'), at: new Date() });
      await setDoc(doc(c.firestore(), 'jobs/j1/photos/q2'), { ...photo('est1'), at: new Date() });
    });
    await assertSucceeds(updateDoc(doc(crewOn().firestore(), 'jobs/j1/photos/q1'), { kind: 'after' }));
    await assertFails(updateDoc(doc(crewOn().firestore(), 'jobs/j1/photos/q2'), { kind: 'after' }));
    await assertFails(updateDoc(doc(office().firestore(), 'jobs/j1/photos/q1'), { path: 'jobs/j1/photos/evil.jpg' }));
    await assertSucceeds(updateDoc(doc(office().firestore(), 'jobs/j1/photos/q1'), { caption: 'North side' }));
    await assertSucceeds(getDoc(doc(crewOff().firestore(), 'jobs/j1/photos/q1')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'jobs/j1/photos/q1')));
    await assertFails(deleteDoc(doc(crewOn().firestore(), 'jobs/j1/photos/q2')));
    await assertSucceeds(deleteDoc(doc(crewOn().firestore(), 'jobs/j1/photos/q1')));
    await assertSucceeds(deleteDoc(doc(office().firestore(), 'jobs/j1/photos/q2')));
  });
  it('storage: office can delete a job photo file, crew cannot', async () => {
    await env.withSecurityRulesDisabled(async (c) => { await uploadBytes(ref(c.storage(), 'jobs/j1/photos/del.jpg'), img, { contentType: 'image/jpeg' }); });
    const { deleteObject } = await import('firebase/storage');
    await assertFails(deleteObject(ref(crewOn().storage(), 'jobs/j1/photos/del.jpg')));
    await assertSucceeds(deleteObject(ref(office().storage(), 'jobs/j1/photos/del.jpg')));
  });
});
