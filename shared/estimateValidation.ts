// Validation of an estimate request. Used by the website (to show errors early) and by the
// submitEstimate Cloud Function (the copy that counts: the browser can be bypassed).
import { applies, branches, legacyOptions, projectTypes, timelines, type ProjectType, type Question } from './estimateQuestions';
import { towns } from './towns';

export const CONTACT_PREFS = ['Phone call', 'Text message', 'Email'] as const;
export const BUILT = ['before-1978', '1978-or-later', 'unsure'] as const;
export const SMS_CONSENT_TEXT_V1 =
  'Paragon Painting may text me about this estimate. Message and data rates may apply; reply STOP to opt out.';
export const PHOTO_REMINDER_SMS_TEXT_V1 =
  'Paragon Painting may text me reminders to send photos of this project. Message and data rates may apply; reply STOP to opt out.';
export const MAX_PHOTOS = 30;
export const MAX_PHOTO_MB = 25;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

export type EstimateSubmission = {
  draftId: string;
  projectTypes: ProjectType[];
  built: (typeof BUILT)[number];
  answers: Record<string, string | string[]>;
  notes: string;
  contact: {
    name: string;
    email: string;
    phone: string;
    address: string;
    town: string; // town slug or 'other'
    contactPref: (typeof CONTACT_PREFS)[number];
    timeline: string;
    heard: string;
  };
  smsConsent: boolean;
  source: string | null;
  priority: boolean; // customer wants it done sooner (adds a modest % to the estimate)
  // "Remind me later" on the photos step: no photos now, remind them by text (with consent) or email.
  photosLater: { channel: 'sms' | 'email'; smsConsent: boolean } | null;
  test: boolean; // staff sandbox submission: never a real lead (the server checks the caller is staff)
};

type Result = { ok: true; value: EstimateSubmission } | { ok: false; errors: string[] };

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function digitsOnly(phone: string) {
  const d = phone.replace(/\D/g, '');
  return d.length === 11 && d.startsWith('1') ? d.slice(1) : d;
}

function cleanAnswer(q: Question, raw: unknown): string | string[] | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  switch (q.kind) {
    case 'choice':
      return typeof raw === 'string' && (q.options.includes(raw) || legacyOptions[q.id]?.includes(raw)) ? raw : undefined;
    case 'multi': {
      // A single answer (questions that used to allow only one, Dec 2026) counts as a list of one.
      if (typeof raw === 'string') raw = [raw];
      if (!Array.isArray(raw)) return undefined;
      const picked = [...new Set(raw.filter((x): x is string => typeof x === 'string' && (q.options.includes(x) || !!legacyOptions[q.id]?.includes(x))))];
      return picked.length ? picked : undefined;
    }
    case 'number': {
      const n = Number(raw);
      if (!Number.isInteger(n)) return undefined;
      if ((q.min !== undefined && n < q.min) || (q.max !== undefined && n > q.max)) return undefined;
      return String(n);
    }
    case 'text':
      return str(raw, 500) || undefined;
  }
}

/** Checks and cleans everything the browser sent. Unknown fields are dropped, never stored. */
export function validateEstimate(input: unknown): Result {
  const errors: string[] = [];
  if (!isObj(input)) return { ok: false, errors: ['Request is not an object.'] };

  const draftId = typeof input.draftId === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(input.draftId) ? input.draftId : '';
  if (!draftId) errors.push('Missing draft id.');

  const allowedTypes = projectTypes.map((p) => p.id);
  const types = Array.isArray(input.projectTypes)
    ? [...new Set(input.projectTypes.filter((t): t is ProjectType => typeof t === 'string' && allowedTypes.includes(t as ProjectType)))]
    : [];
  if (!types.length) errors.push('Choose at least one type of project.');

  const built = BUILT.includes(input.built as (typeof BUILT)[number]) ? (input.built as (typeof BUILT)[number]) : null;
  if (!built) errors.push('Tell us roughly when the building was built.');

  const answers: Record<string, string | string[]> = {};
  const rawAnswers = isObj(input.answers) ? input.answers : {};
  for (const t of types) {
    for (const q of branches[t]) {
      const v = cleanAnswer(q, rawAnswers[q.id]);
      if (v !== undefined) answers[q.id] = v;
    }
  }
  // Follow-up questions only count when they apply ("Remove the wallpaper?" only after "Yes").
  for (const t of types) for (const q of branches[t]) if (!applies(q, answers)) delete answers[q.id];

  const c = isObj(input.contact) ? input.contact : {};
  const contact = {
    name: str(c.name, 100),
    email: str(c.email, 254).toLowerCase(),
    phone: digitsOnly(str(c.phone, 30)),
    address: str(c.address, 200),
    town: str(c.town, 40),
    contactPref: (CONTACT_PREFS as readonly string[]).includes(c.contactPref as string) ? (c.contactPref as EstimateSubmission['contact']['contactPref']) : 'Phone call',
    timeline: timelines.includes(c.timeline as string) ? (c.timeline as string) : '',
    heard: str(c.heard, 60),
  };
  if (!contact.name) errors.push('Please enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email)) errors.push('Please enter a valid email address.');
  if (contact.phone.length !== 10) errors.push('Please enter a 10-digit phone number.');
  if (!contact.address) errors.push('Please enter the project address.');
  if (contact.town !== 'other' && !towns.some((t) => t.slug === contact.town)) errors.push('Please choose the town.');
  if (!contact.timeline) errors.push('When would you like the work done?');

  const pl = isObj(input.photosLater) ? input.photosLater : null;
  const photosLater = pl && (pl.channel === 'sms' || pl.channel === 'email')
    ? { channel: pl.channel as 'sms' | 'email', smsConsent: pl.channel === 'sms' && pl.smsConsent === true }
    : null;
  if (photosLater?.channel === 'sms' && !photosLater.smsConsent) errors.push('Tick the box to agree to text reminders, or choose email.');

  const source = typeof input.source === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(input.source) ? input.source : null;

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: { draftId, projectTypes: types, built: built!, answers, notes: str(input.notes, 2000), contact, smsConsent: input.smsConsent === true, source, priority: input.priority === true, photosLater, test: input.test === true },
  };
}
