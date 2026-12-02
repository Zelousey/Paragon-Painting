import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineBoolean } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { db, bucket, FieldValue } from './admin';
import { addAudit } from './audit';
import { takeDailyQuota } from './rateLimit';
import { validateEstimate, MAX_PHOTOS, MAX_PHOTO_MB, PHOTO_TYPES, SMS_CONSENT_TEXT_V1 } from '../../shared/estimateValidation';

// Turn on once App Check (reCAPTCHA) is set up for the real site (docs/FIREBASE_SETUP.md).
const ENFORCE_APP_CHECK = defineBoolean('ENFORCE_APP_CHECK', { default: false });

export const SCHEMA_VERSION = 1;

/**
 * The website calls this once the visitor presses "Send my request". The visitor is signed in
 * anonymously and has already uploaded photos to estimate-uploads/{uid}/{draftId}/.
 * Everything the browser sent is validated again here; photos are checked from Storage
 * itself (not from what the browser says), then copied to a server-only folder.
 */
export const submitEstimate = onCall(
  { region: 'us-east1', invoker: 'public', enforceAppCheck: ENFORCE_APP_CHECK, maxInstances: 5, timeoutSeconds: 120, memory: '512MiB' },
  async (req) => {
    const uid = req.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Please reload the page and try again.');

    const v = validateEstimate(req.data);
    if (!v.ok) throw new HttpsError('invalid-argument', v.errors.join(' '));
    const s = v.value;

    await takeDailyQuota('estimate', [`uid:${uid}`, `phone:${s.contact.phone}`, `email:${s.contact.email}`], 3);

    // Photos: read what is actually in the visitor's draft folder.
    const prefix = `estimate-uploads/${uid}/${s.draftId}/`;
    const [files] = await bucket().getFiles({ prefix });
    const photos = files
      .filter((f) => PHOTO_TYPES.includes(String(f.metadata.contentType)) && Number(f.metadata.size) <= MAX_PHOTO_MB * 1024 * 1024)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .slice(0, MAX_PHOTOS);
    const onlyCommercial = s.projectTypes.every((t) => t === 'commercial');
    if (!photos.length && !onlyCommercial) throw new HttpsError('failed-precondition', 'Your photos did not arrive. Please add them again.');

    // Reference number EST-<year>-<0001>, counted per year.
    const year = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(0, 4);
    const counterRef = db.collection('counters').doc(`estimateRequests-${year}`);
    const n = await db.runTransaction(async (tx) => {
      const c = ((await tx.get(counterRef)).get('next') as number | undefined) ?? 1;
      tx.set(counterRef, { next: c + 1 });
      return c;
    });
    const ref = `EST-${year}-${String(n).padStart(4, '0')}`;
    const requestRef = db.collection('estimateRequests').doc();

    // Copy originals to the server-only folder (never overwritten), then remove the uploads.
    const stored = [];
    for (const [i, f] of photos.entries()) {
      const base = f.name.split('/').pop()!;
      const dest = `estimates/${requestRef.id}/originals/${String(i + 1).padStart(2, '0')}-${base.replace(/^[0-9]{1,2}-/, '')}`;
      await f.copy(bucket().file(dest));
      stored.push({ path: dest, contentType: f.metadata.contentType ?? null, size: Number(f.metadata.size), md5: f.metadata.md5Hash ?? null, uploadedAt: f.metadata.timeCreated ?? null });
    }

    // Customer: reuse an existing record with the same phone or email.
    const existing =
      (await db.collection('customers').where('phone', '==', s.contact.phone).limit(1).get()).docs[0] ??
      (await db.collection('customers').where('email', '==', s.contact.email).limit(1).get()).docs[0];
    const customerRef = existing?.ref ?? db.collection('customers').doc();
    const propertyRef = db.collection('properties').doc();
    const now = FieldValue.serverTimestamp();

    const batch = db.batch();
    batch.set(
      customerRef,
      {
        name: s.contact.name,
        email: s.contact.email,
        phone: s.contact.phone,
        contactPref: s.contact.contactPref,
        ...(existing ? {} : { createdAt: now, firstSource: s.source ?? s.contact.heard ?? null }),
        updatedAt: now,
        ...(s.smsConsent ? { smsConsent: { granted: true, at: now, text: SMS_CONSENT_TEXT_V1, via: 'estimate-form' } } : {}),
      },
      { merge: true },
    );
    batch.set(propertyRef, {
      customerId: customerRef.id,
      address: s.contact.address, // private: never copied to public collections
      townSlug: s.contact.town,
      built: s.built,
      createdAt: now,
    });
    batch.set(requestRef, {
      ref,
      status: 'new',
      schemaVersion: SCHEMA_VERSION,
      projectTypes: s.projectTypes,
      built: s.built,
      leadSafeFlag: s.built !== '1978-or-later',
      answers: s.answers,
      notes: s.notes,
      timeline: s.contact.timeline,
      contactPref: s.contact.contactPref,
      townSlug: s.contact.town,
      customerId: customerRef.id,
      customerName: s.contact.name, // shown in the leads list without a second read
      propertyId: propertyRef.id,
      photos: stored,
      photoCount: stored.length,
      source: s.source,
      heard: s.contact.heard || null,
      submittedBy: uid,
      createdAt: now,
      statusHistory: [{ to: 'new', at: new Date().toISOString(), by: 'customer' }],
    });
    addAudit(batch, {
      action: 'estimate.submitted',
      entity: 'estimateRequests',
      entityId: requestRef.id,
      actor: { uid, role: null, anonymous: req.auth?.token.firebase?.sign_in_provider === 'anonymous' },
      details: { ref, photoCount: stored.length, projectTypes: s.projectTypes, source: s.source },
    });
    await batch.commit();

    await Promise.all(files.map((f) => f.delete({ ignoreNotFound: true }).catch((e) => logger.warn('upload cleanup failed', { name: f.name, e: String(e) }))));
    logger.info('estimate submitted', { ref, id: requestRef.id, photos: stored.length });
    return { ref };
  },
);
