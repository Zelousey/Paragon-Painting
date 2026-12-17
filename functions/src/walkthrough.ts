import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { GoogleGenAI, Type } from '@google/genai';
import { db } from './admin';
import { takeDailyQuota } from './rateLimit';
import { TEXT_MODELS, withModel } from './gemini';
import { MAX_ROOMS, newRoom, type Room } from '../../shared/walkthrough';
import { ACTIONS, sanitizeOps, voicePrompt } from '../../shared/walkthroughVoice';

// Gemini (Vertex AI, billed to the Firebase project's Google Cloud account; no API key). "fake" is for
// the emulators: the text is read as JSON ops, so tests can check everything around the model.
const MODEL = defineString('WALKTHROUGH_MODEL', { default: 'gemini-3.8-flash' });
const LOCATION = defineString('WALKTHROUGH_LOCATION', { default: 'global' });
const OFFICE = ['owner', 'admin', 'estimator'];

const str = { type: Type.STRING };
const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    ops: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING, enum: [...ACTIONS] },
          room: str, spoken: str, newName: str, aliases: { type: Type.ARRAY, items: str }, allRooms: { type: Type.BOOLEAN }, extra: { type: Type.BOOLEAN },
          floor: str, location: str, size: str, height: str, measurements: str,
          surface: str, include: str, color: str, product: str, sheen: str, coats: { type: Type.INTEGER },
          prepAdd: { type: Type.ARRAY, items: str }, prepRemove: { type: Type.ARRAY, items: str },
          noteField: str, note: str, // checked against NOTE_FIELDS in sanitizeOps
          question: str, options: { type: Type.ARRAY, items: str }, heard: str,
        },
        required: ['action'],
      },
    },
  },
  required: ['ops'],
};

/** Rooms sent by the tablet are only context for the model: rebuilt here with known fields and limits. */
function cleanRooms(raw: unknown): Room[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_ROOMS).flatMap((r, i) => {
    if (!r || typeof r !== 'object') return [];
    const o = r as Record<string, unknown>;
    const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
    const room = newRoom(s(o.name, 60) || `Room ${i + 1}`, i, s(o.id, 20) || `r${i}`);
    room.aliases = Array.isArray(o.aliases) ? o.aliases.map((a) => s(a, 40)).filter(Boolean).slice(0, 12) : [];
    room.floor = s(o.floor, 30); room.size = s(o.size, 10); if (o.extra === true) room.extra = true;
    room.prep = Array.isArray(o.prep) ? (o.prep.map((p) => s(p, 20)).filter(Boolean).slice(0, 10) as Room['prep']) : [];
    if (o.surfaces && typeof o.surfaces === 'object') {
      for (const [k, v] of Object.entries(o.surfaces as Record<string, unknown>).slice(0, 12)) {
        if (!v || typeof v !== 'object') continue;
        const x = v as Record<string, unknown>;
        (room.surfaces as Record<string, unknown>)[s(k, 20)] = { include: x.include === true ? true : x.include === false ? false : null, color: s(x.color, 80), product: '', sheen: s(x.sheen, 20), coats: null };
      }
    }
    return [room];
  });
}

/**
 * Voice walk-through: one chunk of what the owner said → requests ("ops") for the "To confirm" tray.
 * Nothing is saved here; the tablet shows the proposals and saves only what the owner confirms.
 */
export const walkthroughParse = onCall(
  { region: 'us-east1', invoker: 'public', maxInstances: 5, timeoutSeconds: 60, memory: '256MiB' },
  async (req) => {
    const t = req.auth?.token as { role?: string; firebase?: { sign_in_provider?: string } } | undefined;
    if (!req.auth?.uid || !t || !OFFICE.includes(String(t.role ?? '')) || t.firebase?.sign_in_provider === 'anonymous') {
      throw new HttpsError('permission-denied', 'Sign in to the dashboard as the owner or office staff to use voice.');
    }
    const d = (req.data ?? {}) as Record<string, unknown>;
    const id = typeof d.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(d.id) ? d.id : '';
    const text = typeof d.text === 'string' ? d.text.trim().slice(0, 6000) : '';
    const recent = typeof d.recent === 'string' ? d.recent.slice(-2000) : '';
    const lastRoom = typeof d.lastRoom === 'string' ? d.lastRoom.slice(0, 20) : '';
    const hint = typeof d.hint === 'string' ? d.hint.replace(/[\u0000-\u001f]/g, ' ').slice(0, 80) : '';
    if (!id || !text) throw new HttpsError('invalid-argument', 'Nothing to understand yet.');
    if (!(await db.doc(`walkthroughs/${id}`).get()).exists) throw new HttpsError('not-found', 'That walk-through was not found.');
    await takeDailyQuota('walkthrough', [req.auth.uid], 600).catch((e) => {
      if (e instanceof HttpsError && e.code === 'resource-exhausted') throw new HttpsError('resource-exhausted', 'Voice has been used a lot today. You can keep going by tapping, and voice works again tomorrow.');
      throw e;
    });
    const rooms = cleanRooms(d.rooms);

    if (MODEL.value() === 'fake') {
      let raw: unknown = [];
      try { raw = JSON.parse(text); } catch { /* plain words: no ops in test mode */ }
      return { ops: sanitizeOps(raw), model: 'fake' };
    }
    try {
      const project = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT;
      const ai = new GoogleGenAI({ vertexai: true, project, location: LOCATION.value() });
      const t0 = Date.now();
      const { result: res, model } = await withModel('walkthrough', [MODEL.value(), ...TEXT_MODELS], (m) => ai.models.generateContent({
        model: m,
        contents: [{ role: 'user', parts: [{ text: voicePrompt(rooms, recent, lastRoom, text, hint) }] }],
        config: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.1, maxOutputTokens: 16384 },
      }));
      let parsed: unknown = [];
      try { parsed = JSON.parse(res.text ?? '{}'); } catch { logger.warn('walkthrough: not JSON', { text: res.text?.slice(0, 200) }); }
      const ops = sanitizeOps(parsed);
      logger.info('walkthrough parsed', { model, ms: Date.now() - t0, chars: text.length, ops: ops.length, tokens: res.usageMetadata?.totalTokenCount });
      return { ops, model };
    } catch (e) {
      if (e instanceof HttpsError) throw e;
      const msg = String(e);
      logger.error('walkthrough failed', { e: msg.slice(0, 1000) });
      const why = /PERMISSION_DENIED|403/.test(msg) ? 'AI-PERMISSION' : /NOT_FOUND|404/.test(msg) ? 'AI-MODEL' : /RESOURCE_EXHAUSTED|429/.test(msg) ? 'AI-BUSY' : /billing/i.test(msg) ? 'AI-BILLING' : 'AI-ERROR';
      throw new HttpsError('unavailable', `Couldn’t understand that just now; what you said is kept. Try again in a moment. (${why})`);
    }
  },
);
