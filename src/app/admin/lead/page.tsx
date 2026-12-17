'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { doc, getDoc, type DocumentData } from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, useStaff, isOfficeRole } from '@/lib/staff';
import { branches, type ProjectType } from '../../../../shared/estimateQuestions';
import { phoneDisplay, statusLabel, townName, typesLabel } from '../format';
import { LeadReview } from './LeadReview';
import { StaffGate, AdminShell } from '../StaffGate';
import styles from '../admin.module.css';

export default function LeadPage() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/leads" staff={staff}><Suspense fallback={<RollerLoader />}><Lead /></Suspense></AdminShell>}</StaffGate>;
}

function Lead() {
  const id = useSearchParams().get('id') ?? '';
  const staff = useStaff();
  const [data, setData] = useState<{ req: DocumentData; customer?: DocumentData; property?: DocumentData; photos: string[] } | null>(null);
  const [error, setError] = useState('');
  const allowed = staff.status === 'signed-in' && isOfficeRole(staff.role);

  useEffect(() => {
    if (!allowed || !id) return;
    (async () => {
      try {
        const { db, storage } = firebase();
        const r = await getDoc(doc(db, 'estimateRequests', id));
        if (!r.exists()) return setError('Request not found.');
        const req = r.data();
        const [c, p] = await Promise.all([getDoc(doc(db, 'customers', req.customerId)), getDoc(doc(db, 'properties', req.propertyId))]);
        const photos = await Promise.all((req.photos ?? []).map((ph: { path: string }) => getDownloadURL(ref(storage, ph.path)).catch(() => '')));
        setData({ req, customer: c.data(), property: p.data(), photos });
      } catch (e) { setError(friendlyAuthError(e)); }
    })();
  }, [allowed, id]);

  if (staff.status === 'loading') return <RollerLoader label="Checking your sign-in" />;
  if (!allowed) return <section className="section"><div className="wrap"><p>Staff only. <Link href="/admin">Go to the dashboard</Link>.</p></div></section>;
  if (error) return <section className="section"><div className="wrap"><p role="alert">{error}</p><Link href="/admin/leads">← Leads</Link></div></section>;
  if (!data) return <RollerLoader label="Loading request" />;

  const { req, customer, property, photos } = data;
  const types = req.projectTypes as ProjectType[];
  const answered = types.flatMap((t) => branches[t].filter((q) => req.answers?.[q.id] !== undefined).map((q) => ({ q: q.label, a: req.answers[q.id] })));
  const built = { 'before-1978': 'Before 1978', '1978-or-later': '1978 or later', unsure: 'Not sure' }[req.built as string] ?? req.built;

  return (
    <section>
      <div className="stack" style={{ '--gap': '22px' } as React.CSSProperties}>
        <p className="eyebrow"><Link href="/admin/leads">Leads</Link> / {req.ref}</p>
        <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)' }}>{customer?.name ?? req.customerName} · {townName(req.townSlug)}</h1>
        <p><span className={styles.status} data-s={statusLabel[req.status] ?? req.status}>{statusLabel[req.status] ?? req.status}</span> &nbsp;{typesLabel(types)} · {req.photoCount} photos · received {req.createdAt?.toDate().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</p>
        <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><Link className="btn btn-primary" href={`/admin/jobs/edit?id=new&lead=${id}`}>Create job from this request</Link><Link className="btn" href={`/admin/walkthrough?lead=${id}`}>Walk-through (rooms)</Link></p>
        {staff.status === 'signed-in' && <LeadReview id={id} req={req} uid={staff.user.uid} />}
        {req.leadSafeFlag && <p className={styles.preview}><strong>Built {built.toLowerCase()}.</strong> Plan for lead-safe work practices before quoting.</p>}

        <div className="grid grid-2">
          <div className={styles.panel}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: 10 }}>Contact</h2>
            <p>
              {customer?.phone && <><a href={`tel:+1${customer.phone}`}>{phoneDisplay(customer.phone)}</a><br /></>}
              {customer?.email && <><a href={`mailto:${customer.email}`}>{customer.email}</a><br /></>}
              Prefers: {req.contactPref}{customer?.smsConsent?.granted ? ' · OK to text' : ' · no texting consent'}
            </p>
            <p style={{ marginTop: 10 }}>{property?.address}<br />{townName(req.townSlug)}, MA</p>
            <p className="muted" style={{ marginTop: 10 }}>Timeline: {req.timeline}<br />Source: {req.source ?? req.heard ?? '–'}</p>
          </div>
          <div className={styles.panel}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: 10 }}>Answers</h2>
            <dl style={{ margin: 0, display: 'grid', gap: 8 }}>
              <div><dt className="muted" style={{ fontSize: '0.88rem' }}>Built</dt><dd style={{ margin: 0 }}>{built}</dd></div>
              {answered.map((x) => <div key={x.q}><dt className="muted" style={{ fontSize: '0.88rem' }}>{x.q}</dt><dd style={{ margin: 0 }}>{Array.isArray(x.a) ? x.a.join(', ') : x.a}</dd></div>)}
              {req.notes && <div><dt className="muted" style={{ fontSize: '0.88rem' }}>Notes</dt><dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{req.notes}</dd></div>}
            </dl>
          </div>
        </div>

        <h2 style={{ fontSize: '1.4rem' }}>Photos</h2>
        <PhotoRequest id={id} req={req} />
        {photos.length ? (
          <div className={styles.photos}>
            {photos.map((u, i) => u ? (
              <a key={i} href={u} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt={`Customer photo ${i + 1}`} loading="lazy" />
              </a>
            ) : <div key={i} className="skeleton" />)}
          </div>
        ) : <p className="muted">No photos with this request.</p>}
        <p className="muted" style={{ fontSize: '0.88rem' }}>Customer photos are private: don’t share or publish them without the customer’s written permission.</p>
      </div>
    </section>
  );
}

/** "Remind me later": photos requested from the customer, and the reminders (functions/src/photoRequests.ts). */
function PhotoRequest({ id, req }: { id: string; req: DocumentData }) {
  const pr = req.photoRequest as { channel?: string; sent?: number; stopped?: boolean; stoppedBy?: string | null; lastError?: string | null; nextAt?: { toDate(): Date } | null } | null | undefined;
  const [stopped, setStopped] = useState(!!pr?.stopped);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (!pr && req.photoStatus !== 'awaiting') return null;
  const awaiting = req.photoStatus === 'awaiting';
  async function toggle() {
    setBusy(true); setMsg('');
    try { await httpsCallable(firebase().functions, 'photoRequestAction')({ id, action: stopped ? 'resume' : 'stop' }); setStopped(!stopped); }
    catch (e) { setMsg(friendlyAuthError(e)); } finally { setBusy(false); }
  }
  return (
    <div className={styles.panel} style={{ borderLeft: `4px solid ${awaiting ? 'var(--ochre)' : 'var(--ok)'}` }}>
      <p><strong>{awaiting ? 'Photos requested — awaiting customer' : 'Photos received from the customer'}</strong></p>
      {pr && (
        <p className="muted" style={{ fontSize: '0.92rem', marginTop: 6 }}>
          Asked to be reminded by {pr.channel === 'sms' ? 'text (agreed to text reminders)' : 'email'}.
          {pr.channel === 'sms' && ' Texting isn’t set up on the website yet, so reminders go by email: text them yourself if you can.'}
          {' '}Reminders sent: {pr.sent ?? 0}.
          {awaiting && !stopped && pr.nextAt && ` Next: ${pr.nextAt.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}.`}
          {stopped && ` Reminders stopped${pr.stoppedBy ? ` (${pr.stoppedBy})` : ''}.`}
          {pr.lastError && ` Last problem: ${pr.lastError}.`}
        </p>
      )}
      {awaiting && pr && <button className="btn" style={{ marginTop: 10 }} disabled={busy} onClick={toggle}>{stopped ? 'Resume reminders' : 'Stop reminders'}</button>}
      {msg && <p role="alert">{msg}</p>}
    </div>
  );
}

