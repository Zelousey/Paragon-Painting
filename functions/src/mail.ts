import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import nodemailer from 'nodemailer';
import { db, FieldValue } from './admin';

// Email notifications for new estimate requests.
//
// Sending uses the owner's own mailbox (Gmail or Yahoo) through an "app password" the owner
// creates in their email account and pastes into the dashboard (Settings). It is stored in
// privateSettings/mail, which no browser can read (Firestore rules deny everything there); only
// these functions read it. With no app password saved, nothing is sent and the request is still
// saved and shown on the dashboard.

const NOTIFY_EMAILS = defineString('NOTIFY_EMAILS', { default: '' });
const SITE_URL = defineString('SITE_URL', { default: '' });

const SMTP = {
  gmail: { host: 'smtp.gmail.com', port: 465 },
  yahoo: { host: 'smtp.mail.yahoo.com', port: 465 },
} as const;
type Service = keyof typeof SMTP;

const isEmail = (e: unknown): e is string => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 254;

export async function recipients(): Promise<string[]> {
  const saved = (await db.doc('settings/notifications').get()).get('emails');
  const list = Array.isArray(saved) && saved.length ? saved : NOTIFY_EMAILS.value().split(',');
  return [...new Set(list.map((e: string) => String(e).trim().toLowerCase()).filter(isEmail))];
}

async function transport() {
  const s = (await db.doc('privateSettings/mail').get()).data();
  if (!s?.user || !s?.pass || !(s.service in SMTP)) return null;
  const { host, port } = SMTP[s.service as Service];
  return { from: `"Paragon Painting website" <${s.user}>`, t: nodemailer.createTransport({ host, port, secure: true, auth: { user: s.user, pass: s.pass } }) };
}

/** Sends to the notification list. Never throws: a mail problem must not lose a customer's request. */
export async function notify(subject: string, text: string): Promise<'sent' | 'not-configured' | 'failed'> {
  try {
    const [tr, to] = await Promise.all([transport(), recipients()]);
    if (!tr || !to.length) { logger.info('notification not sent: email not set up', { subject }); return 'not-configured'; }
    await tr.t.sendMail({ from: tr.from, to: to.join(', '), subject, text });
    return 'sent';
  } catch (e) {
    logger.error('notification email failed', { subject, error: String(e) });
    return 'failed';
  }
}

/** Sends one email to one person (sign-in codes). Returns false when email isn't set up or sending failed. */
export async function sendTo(to: string, subject: string, text: string): Promise<boolean> {
  try {
    const tr = await transport();
    // Local emulators only: no real mailbox, so the email is kept in testOutbox for the tests to read.
    if (!tr && process.env.FUNCTIONS_EMULATOR === 'true') { await db.collection('testOutbox').add({ to, subject, text, at: FieldValue.serverTimestamp() }); return true; }
    if (!tr) { logger.warn('email to customer not sent: mailbox not set up', { subject }); return false; }
    // Replies from customers go to the business mailbox, whichever account sends (owner, 2026-12-16).
    await tr.t.sendMail({ from: tr.from.replace('Paragon Painting website', 'Paragon Painting'), replyTo: '"Paragon Painting" <paragonpainting@yahoo.com>', to, subject, text });
    return true;
  } catch (e) {
    logger.error('email to customer failed', { subject, error: String(e) });
    return false;
  }
}

export const dashboardLink = (path: string) => `${SITE_URL.value().replace(/\/$/, '')}${path}`;

function requireRole(req: CallableRequest, roles: string[]) {
  const role = String(req.auth?.token.role ?? '');
  const provider = (req.auth?.token.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
  if (!req.auth || provider === 'anonymous' || !roles.includes(role)) throw new HttpsError('permission-denied', 'Only the owner or an admin can change email settings.');
  return req.auth.uid;
}

/** Owner/admin: save the sending mailbox and app password, and/or the list of who gets notified. */
export const saveMailSettings = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 2 }, async (req) => {
  const uid = requireRole(req, ['owner', 'admin']);
  const d = (req.data ?? {}) as { service?: string; user?: string; pass?: string; emails?: unknown };
  if (d.emails !== undefined) {
    if (!Array.isArray(d.emails) || d.emails.length > 10 || !d.emails.every(isEmail)) throw new HttpsError('invalid-argument', 'Enter up to 10 valid email addresses.');
    await db.doc('settings/notifications').set({ emails: d.emails.map((e) => e.toLowerCase()), updatedAt: FieldValue.serverTimestamp(), updatedBy: uid });
  }
  if (d.user !== undefined || d.pass !== undefined) {
    if (!(String(d.service) in SMTP) || !isEmail(d.user) || typeof d.pass !== 'string' || d.pass.replace(/\s/g, '').length < 12 || d.pass.length > 64) {
      throw new HttpsError('invalid-argument', 'Choose Gmail or Yahoo, enter the mailbox address, and paste the 16-character app password.');
    }
    await db.doc('privateSettings/mail').set({ service: d.service, user: d.user.toLowerCase(), pass: d.pass.replace(/\s/g, ''), updatedAt: FieldValue.serverTimestamp(), updatedBy: uid });
  }
  return { ok: true };
});

/** Owner/admin: what's set up (never the password), and optionally send a test email. */
export const mailStatus = onCall({ region: 'us-east1', invoker: 'public', maxInstances: 2 }, async (req) => {
  requireRole(req, ['owner', 'admin']);
  const s = (await db.doc('privateSettings/mail').get()).data();
  const to = await recipients();
  let test: string | null = null;
  if ((req.data as { sendTest?: boolean } | null)?.sendTest) {
    test = await notify('Test email from your Paragon Painting website', `This is a test. New estimate requests will be emailed to: ${to.join(', ')}.\n\nDashboard: ${dashboardLink('/admin/leads')}`);
  }
  return { configured: !!(s?.user && s?.pass), service: s?.service ?? null, user: s?.user ?? null, recipients: to, test };
});
