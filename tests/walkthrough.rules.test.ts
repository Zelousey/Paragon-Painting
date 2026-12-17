// Walk-throughs: office staff create and edit; crew read only; customers and visitors see nothing.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
const tok = (role: string, provider = 'password') => ({ role, firebase: { sign_in_provider: provider } }) as unknown as TokenOptions;
const office = () => env.authenticatedContext('est1', tok('estimator'));
const owner = () => env.authenticatedContext('own1', tok('owner'));
const crew = () => env.authenticatedContext('crewA', tok('crew'));
const portal = () => env.authenticatedContext('cust1', { email: 'c@example.com', firebase: { sign_in_provider: 'custom' } } as unknown as TokenOptions);

const wt = (uid: string, extra: Record<string, unknown> = {}) => ({
  title: 'Pat – 1 Main St', customerName: 'Pat', address: '1 Main St', townSlug: 'holland', leadId: null, jobId: 'j1', customerId: null, propertyId: null,
  rooms: [{ id: 'r1', name: 'Kitchen', aliases: [] }], transcript: '', status: 'draft',
  createdAt: serverTimestamp(), createdBy: uid, updatedAt: serverTimestamp(), updatedBy: uid, ...extra,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-paragon', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'walkthroughs/w1'), { ...wt('est1'), createdAt: new Date(), updatedAt: new Date() }); });
});

describe('walkthroughs', () => {
  it('office staff create and update; the creator and date can’t be changed', async () => {
    await assertSucceeds(setDoc(doc(office().firestore(), 'walkthroughs/w2'), wt('est1')));
    await assertSucceeds(updateDoc(doc(office().firestore(), 'walkthroughs/w1'), { rooms: [], updatedAt: serverTimestamp(), updatedBy: 'est1' }));
    await assertFails(updateDoc(doc(office().firestore(), 'walkthroughs/w1'), { createdBy: 'est1x', updatedAt: serverTimestamp(), updatedBy: 'est1' }));
    await assertFails(setDoc(doc(office().firestore(), 'walkthroughs/w3'), wt('someoneElse')));
  });
  it('rejects unknown fields, too many rooms and bad statuses (no prices stored here)', async () => {
    await assertFails(setDoc(doc(office().firestore(), 'walkthroughs/w4'), wt('est1', { quote: 5000 })));
    await assertFails(setDoc(doc(office().firestore(), 'walkthroughs/w5'), wt('est1', { rooms: Array.from({ length: 61 }, (_, i) => ({ id: String(i) })) })));
    await assertFails(setDoc(doc(office().firestore(), 'walkthroughs/w6'), wt('est1', { status: 'paid' })));
  });
  it('crew can read but not change; customers and visitors can’t read', async () => {
    await assertSucceeds(getDoc(doc(crew().firestore(), 'walkthroughs/w1')));
    await assertFails(updateDoc(doc(crew().firestore(), 'walkthroughs/w1'), { rooms: [], updatedAt: serverTimestamp(), updatedBy: 'crewA' }));
    await assertFails(getDoc(doc(portal().firestore(), 'walkthroughs/w1')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'walkthroughs/w1')));
  });
  it('only an owner or admin deletes', async () => {
    await assertFails(deleteDoc(doc(office().firestore(), 'walkthroughs/w1')));
    await assertSucceeds(deleteDoc(doc(owner().firestore(), 'walkthroughs/w1')));
  });
});
