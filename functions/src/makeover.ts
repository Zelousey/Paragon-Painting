import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { GoogleGenAI, Modality } from '@google/genai';
import { takeDailyQuota } from './rateLimit';
import { checkMakeover, makeoverPrompt } from '../../shared/makeover';

// The image model and where it runs (Vertex AI, billed to the Firebase project's Google Cloud account;
// no API key: the function's own service account signs the call). "fake" returns the photo unchanged,
// for the local emulators and tests.
const MODEL = defineString('MAKEOVER_MODEL', { default: 'gemini-2.5-flash-image' });
const LOCATION = defineString('MAKEOVER_LOCATION', { default: 'global' });

// Cost guard: about 4–5 cents per picture. Per visitor per day, and for the whole site per day.
const PER_VISITOR = 8;
const PER_DAY = 250;

/**
 * "See it in a new color": the visitor's photo + what to paint in which colours → a freshly painted
 * version of the photo. The photo is sent to the model and returned; Paragon doesn't store it.
 */
export const makeoverPhoto = onCall(
  { region: 'us-east1', invoker: 'public', maxInstances: 5, timeoutSeconds: 120, memory: '512MiB' },
  async (req) => {
    const uid = req.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Please reload the page and try again.');
    const v = checkMakeover(req.data);
    if (!v.ok) throw new HttpsError('invalid-argument', v.error);
    const r = v.value;

    const ip = req.rawRequest?.ip ?? '';
    try {
      await takeDailyQuota('makeover', [uid, ...(ip ? [`ip:${ip}`] : [])], PER_VISITOR);
      await takeDailyQuota('makeover-site', ['all'], PER_DAY);
    } catch {
      throw new HttpsError('resource-exhausted', 'That’s all the new looks we can make for you today. Call us and we’ll happily talk colours, or try again tomorrow.');
    }

    if (MODEL.value() === 'fake') return { image: r.image, mime: r.mime, model: 'fake' };

    const project = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT;
    const ai = new GoogleGenAI({ vertexai: true, project, location: LOCATION.value() });
    const t0 = Date.now();
    try {
      const res = await ai.models.generateContent({
        model: MODEL.value(),
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType: r.mime, data: r.image } }, { text: makeoverPrompt(r) }] }],
        config: { responseModalities: [Modality.IMAGE, Modality.TEXT], temperature: 0.4 },
      });
      const img = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
      if (!img?.data) {
        logger.warn('makeover: no image returned', { finish: res.candidates?.[0]?.finishReason, text: res.text?.slice(0, 200) });
        throw new HttpsError('unavailable', 'We couldn’t make a new look from that photo. Try another photo, or fewer parts at once.');
      }
      logger.info('makeover done', { ms: Date.now() - t0, scene: r.scene, parts: r.choices.map((c) => c.part) });
      return { image: img.data, mime: img.mimeType ?? 'image/png', model: MODEL.value() };
    } catch (e) {
      if (e instanceof HttpsError) throw e;
      logger.error('makeover failed', { e: String(e).slice(0, 500) });
      throw new HttpsError('unavailable', 'The painting preview is busy right now. Please try again in a minute.');
    }
  },
);
