// Customer portal access, run against the emulators.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

let env: RulesTestEnvironment;
const PAT = 'pat@example.com';
// A session started from an emailed link (the markPortalSession check adds `portal`).
const portal = (email = PAT, extra: Record<string, unknown> = {}) =>
  ({ email, email_verified: true, portal: true, firebase: { sign_in_provider: 'password' }, ...extra }) as unknown as TokenOptions;
// The same email signed in with a password: no `portal` mark.
const passwordSession = { email: PAT, email_verified: true, firebase: { sign_in_provider: 'password' } } as unknown as TokenOptions;
const staff = (role: string) => ({ role, email: 'e@example.com', firebase: { sign_in_provider: 'password' } }) as unknown as TokenOptions;
const pat = () => env.authenticatedContext('pat', portal());
const msg = (from: string, by: string) => ({ text: 'When do you start?', from, by, byName: 'Pat', at: serverTimestamp() });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-paragon',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'jobs/j1'), { number: 101, title: 'Exterior', status: 'scheduled', customerEmail: PAT, assigned: ['crewA'] });
    await setDoc(doc(db, 'jobs/j2'), { number: 102, title: 'Someone else', status: 'scheduled', customerEmail: 'sam@example.com', assigned: [] });
    await setDoc(doc(db, 'jobs/j1/private/office'), { quote: 4200, internalNotes: 'Tight budget' });
    await setDoc(doc(db, 'jobs/j1/shared/quote'), { quote: 4200, note: 'Two coats' });
    await setDoc(doc(db, 'jobs/j1/activity/pub'), { type: 'status', text: 'Scheduled', internal: false, by: 'est1', byName: 'E', at: new Date() });
    await setDoc(doc(db, 'jobs/j1/activity/priv'), { type: 'note', text: 'Customer is picky', internal: true, by: 'est1', byName: 'E', at: new Date() });
    await setDoc(doc(db, 'jobs/j1/checklists/c1'), { name: 'Cleanup', items: [] });
    await setDoc(doc(db, 'jobs/j1/messages/m1'), { text: 'Hi', from: 'staff', by: 'est1', byName: 'E', at: new Date() });
  });
});

describe('Customer portal', () => {
  it('a customer sees their own job, found by their email, and nobody else’s', async () => {
    const db = pat().firestore();
    await assertSucceeds(getDoc(doc(db, 'jobs/j1')));
    await assertSucceeds(getDocs(query(collection(db, 'jobs'), where('customerEmail', '==', PAT))));
    await assertFails(getDoc(doc(db, 'jobs/j2')));
    await assertFails(getDocs(collection(db, 'jobs')));
    await assertFails(getDocs(query(collection(db, 'jobs'), where('customerEmail', '==', 'sam@example.com'))));
  });
  it('the same email signed in with a password, unverified, or anonymous gets nothing', async () => {
    await assertFails(getDoc(doc(env.authenticatedContext('x', passwordSession).firestore(), 'jobs/j1')));
    await assertFails(getDoc(doc(env.authenticatedContext('x', portal(PAT, { email_verified: false })).firestore(), 'jobs/j1')));
    // A staff session (role crew) does see every job since 2026-12-16 (staff see where everyone is
    // working), but never the office quote or notes:
    await assertFails(getDoc(doc(env.authenticatedContext('x', portal(PAT, { role: 'crew' })).firestore(), 'jobs/j1/private/office')));
    await assertFails(getDoc(doc(env.authenticatedContext('x', { firebase: { sign_in_provider: 'anonymous' } } as unknown as TokenOptions).firestore(), 'jobs/j1')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'jobs/j1')));
  });
  it('sees the shared quote, never the office quote, notes or checklists', async () => {
    const db = pat().firestore();
    await assertSucceeds(getDoc(doc(db, 'jobs/j1/shared/quote')));
    await assertFails(getDoc(doc(db, 'jobs/j1/private/office')));
    await assertFails(getDocs(collection(db, 'jobs/j1/checklists')));
    await assertFails(setDoc(doc(db, 'jobs/j1/shared/quote'), { quote: 1, note: '', sharedAt: serverTimestamp(), sharedBy: 'pat' }));
  });
  it('sees only updates not marked staff only', async () => {
    const db = pat().firestore();
    await assertSucceeds(getDocs(query(collection(db, 'jobs/j1/activity'), where('internal', '==', false), orderBy('at', 'desc'), limit(50))));
    await assertSucceeds(getDoc(doc(db, 'jobs/j1/activity/pub')));
    await assertFails(getDoc(doc(db, 'jobs/j1/activity/priv')));
    await assertFails(getDocs(collection(db, 'jobs/j1/activity')));
    await assertFails(addDoc(collection(db, 'jobs/j1/activity'), { type: 'note', text: 'x', internal: false, by: 'pat', byName: 'Pat', at: serverTimestamp() }));
  });
  it('can read and send messages on their job only, as the customer, and never edit them', async () => {
    const db = pat().firestore();
    await assertSucceeds(getDocs(collection(db, 'jobs/j1/messages')));
    await assertSucceeds(addDoc(collection(db, 'jobs/j1/messages'), msg('customer', 'pat')));
    await assertFails(addDoc(collection(db, 'jobs/j1/messages'), msg('staff', 'pat')));
    await assertFails(addDoc(collection(db, 'jobs/j1/messages'), msg('customer', 'someoneElse')));
    await assertFails(addDoc(collection(db, 'jobs/j2/messages'), msg('customer', 'pat')));
    await assertFails(getDocs(collection(db, 'jobs/j2/messages')));
    await assertFails(updateDoc(doc(db, 'jobs/j1/messages/m1'), { text: 'changed' }));
  });
  it('cannot change the job', async () => {
    await assertFails(updateDoc(doc(pat().firestore(), 'jobs/j1'), { status: 'completed' }));
  });
  it('office staff share or hide the quote and reply; crew cannot see prices or messages', async () => {
    const office = env.authenticatedContext('est1', staff('estimator')).firestore();
    await assertSucceeds(setDoc(doc(office, 'jobs/j1/shared/quote'), { quote: 4500, note: 'Updated', sharedAt: serverTimestamp(), sharedBy: 'est1' }));
    await assertFails(setDoc(doc(office, 'jobs/j1/shared/other'), { quote: 4500, note: '', sharedAt: serverTimestamp(), sharedBy: 'est1' }));
    await assertSucceeds(addDoc(collection(office, 'jobs/j1/messages'), msg('staff', 'est1')));
    await assertFails(addDoc(collection(office, 'jobs/j1/messages'), msg('customer', 'est1')));
    await assertSucceeds(deleteDoc(doc(office, 'jobs/j1/shared/quote')));
    const crew = env.authenticatedContext('crewA', staff('crew')).firestore();
    await assertFails(getDoc(doc(crew, 'jobs/j1/shared/quote')));
    await assertFails(getDocs(collection(crew, 'jobs/j1/messages')));
  });
});
