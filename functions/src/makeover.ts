import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { GoogleGenAI, Modality } from '@google/genai';
import { db, FieldValue } from './admin';
import { checkMakeover, makeoverPrompt, makeoverRefusal, mergeMakeover, type MakeoverUsage } from '../../shared/makeover';
import { emailKey, sessionEmail } from './signInCode';
import { IMAGE_MODELS, withModel } from './gemini';

// The image model and where it runs (Vertex AI, billed to the Firebase project's Google Cloud account;
// no API key: the function's own service account signs the call). "fake" returns the photo unchanged,
// for the local emulators and tests.
const MODEL = defineString('MAKEOVER_MODEL', { default: 'gemini-3.1-flash-image' });
const LOCATION = defineString('MAKEOVER_LOCATION', { default: 'global' });
const STAFF = ['owner', 'admin', 'estimator', 'crew'];

const todayET = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

/**
 * Takes one picture from the account's allowance and the site's daily/monthly totals, all in one
 * transaction (so refreshing or calling the function directly can't get around it). Returns a function
 * that gives the picture back if making it fails.
 */
async function takeOne(uid: string, email: string, staff: boolean): Promise<{ giveBack: () => Promise<void>; left: number | null }> {
  const today = todayET(), month = today.slice(0, 7);
  const settingsRef = db.doc('settings/makeover'), userRef = db.doc(`makeoverUsage/${uid}`), siteRef = db.doc(`makeoverStats/${month}`);
  let left: number | null = null;
  await db.runTransaction(async (tx) => {
    const [s, u, site] = await Promise.all([tx.get(settingsRef), tx.get(userRef), tx.get(siteRef)]);
    const settings = mergeMakeover(s.data());
    const usage: MakeoverUsage = { total: u.get('total') ?? 0, day: u.get('day') ?? '', dayCount: u.get('dayCount') ?? 0, month: u.get('month') ?? '', monthCount: u.get('monthCount') ?? 0 };
    const siteDay = (site.get(`days.${today.slice(8)}`) as number | undefined) ?? 0;
    const why = makeoverRefusal(settings, usage, { dayCount: siteDay, monthCount: site.get('count') ?? 0 }, today, staff);
    if (why) throw new HttpsError('resource-exhausted', why);
    left = staff ? null : Math.max(0, settings.freePerAccount - usage.total - 1);
    tx.set(userRef, {
      email, staff, total: usage.total + 1,
      day: today, dayCount: (usage.day === today ? usage.dayCount : 0) + 1,
      month, monthCount: (usage.month === month ? usage.monthCount : 0) + 1,
      lastAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    tx.set(siteRef, { count: FieldValue.increment(1), days: { [today.slice(8)]: FieldValue.increment(1) }, costCents: settings.costCents, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  });
  const giveBack = async () => {
    await db.doc(`makeoverUsage/${uid}`).set({ total: FieldValue.increment(-1), dayCount: FieldValue.increment(-1), monthCount: FieldValue.increment(-1) }, { merge: true });
    await db.doc(`makeoverStats/${month}`).set({ count: FieldValue.increment(-1), failed: FieldValue.increment(1), days: { [today.slice(8)]: FieldValue.increment(-1) } }, { merge: true });
  };
  return { giveBack, left };
}

/**
 * "See it in a new color": the visitor's photo + what to paint in which colours → a freshly painted
 * version of the photo. Needs an email sign-in (the customer-portal link) or a staff account. The photo
 * is sent to the model and returned; Paragon doesn't store it.
 */
export const makeoverPhoto = onCall(
  { region: 'us-east1', invoker: 'public', maxInstances: 5, timeoutSeconds: 120, memory: '512MiB' },
  async (req) => {
    const t = req.auth?.token as { portal?: boolean; role?: string; email?: string; email_verified?: boolean; firebase?: { sign_in_provider?: string } } | undefined;
    // Who's asking: an owner/staff account signed in to the dashboard (no limits), a customer signed in
    // with an emailed code (session token), or a customer-portal session.
    const staff = !!t && !!req.auth?.uid && STAFF.includes(String(t.role ?? '')) && t.firebase?.sign_in_provider !== 'anonymous';
    const portal = !!t && !!req.auth?.uid && t.portal === true && t.email_verified === true && !!t.email;
    const codeEmail = staff || portal ? null : await sessionEmail(req.data?.session);
    if (!staff && !portal && !codeEmail) throw new HttpsError('unauthenticated', 'Please sign in with your email first.');
    const uid = codeEmail ? emailKey(codeEmail) : req.auth!.uid;
    const who = codeEmail ?? String(t?.email ?? '').toLowerCase();
    const v = checkMakeover(req.data);
    if (!v.ok) throw new HttpsError('invalid-argument', v.error);
    const r = v.value;

    const { giveBack, left } = await takeOne(uid, who, staff);
    try {
      if (MODEL.value() === 'fake') return { image: r.image, mime: r.mime, model: 'fake', left };
      const project = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT;
      const ai = new GoogleGenAI({ vertexai: true, project, location: LOCATION.value() });
      const t0 = Date.now();
      const { result: res, model } = await withModel('makeover', [MODEL.value(), ...IMAGE_MODELS], (m) => ai.models.generateContent({
        model: m,
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType: r.mime, data: r.image } }, { text: makeoverPrompt(r) }] }],
        config: { responseModalities: [Modality.IMAGE, Modality.TEXT], temperature: 0.4 },
      }));
      const img = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
      if (!img?.data) {
        logger.warn('makeover: no image returned', { finish: res.candidates?.[0]?.finishReason, text: res.text?.slice(0, 200) });
        throw new HttpsError('unavailable', 'We couldn’t make a new look from that photo. Try another photo, or fewer parts at once.');
      }
      logger.info('makeover done', { model, ms: Date.now() - t0, scene: r.scene, parts: r.choices.map((c) => c.part) });
      return { image: img.data, mime: img.mimeType ?? 'image/png', model, left };
    } catch (e) {
      await giveBack().catch(() => undefined);
      if (e instanceof HttpsError) throw e;
      const msg = String(e);
      logger.error('makeover failed', { e: msg.slice(0, 1000) });
      // Shown so the owner can send a screenshot: which part of Google refused.
      const why = /PERMISSION_DENIED|403/.test(msg) ? 'AI-PERMISSION' : /NOT_FOUND|404/.test(msg) ? 'AI-MODEL' : /RESOURCE_EXHAUSTED|429/.test(msg) ? 'AI-BUSY' : /billing/i.test(msg) ? 'AI-BILLING' : 'AI-ERROR';
      throw new HttpsError('unavailable', `The painting preview isn’t working right now. Please try again in a minute. (${why})`);
    }
  },
);
