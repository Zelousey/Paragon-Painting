'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { StaffGate, AdminShell } from './StaffGate';
import { Today } from './Today';
import { TabletOffer } from './TabletOffer';
import type { ProjectType } from '../../../shared/estimateQuestions';
import { CapacitySample } from './CapacitySample';
import { ago, statusLabel, townName, typesLabel } from './format';
import styles from './admin.module.css';

type Lead = {
  id: string; ref: string; customerName: string; townSlug: string; projectTypes: ProjectType[];
  photoCount: number; photoStatus?: string; leadSafeFlag: boolean; source: string | null; heard: string | null; status: string; createdAt: Timestamp | null;
  estimate?: { low: number; high: number; priced: boolean }; followUp?: { choice: string };
};

export function AdminApp() {
  return <StaffGate>{(staff) => <AdminShell active="/admin" staff={staff}><TabletOffer /><Today staff={staff} /></AdminShell>}</StaffGate>;
}

export function LeadsApp() {
  return (
    <StaffGate>
      {(staff) => (
        <AdminShell active="/admin/leads" staff={staff}>
          {isOfficeRole(staff.role) ? <Dashboard role={staff.role} /> : <p>Leads are for office staff. <Link href="/admin">Back to today</Link>.</p>}
        </AdminShell>
      )}
    </StaffGate>
  );
}

function Dashboard({ role }: { role: string }) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = query(collection(firebase().db, 'estimateRequests'), orderBy('createdAt', 'desc'), limit(100));
    return onSnapshot(q, (snap) => setLeads(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lead, 'id'>) }))), (e) => setError(friendlyAuthError(e)));
  }, []);

  const isNew = (l: Lead) => l.status === 'new';
  const weekAgo = Date.now() - 7 * 86400000;

  return (
    <>
        <h1 className={styles.h1}>Leads</h1>
        {error && <p className={styles.preview} role="alert">{error}</p>}
        <div className={styles.stats}>
          <Stat n={leads ? String(leads.filter(isNew).length) : '–'} l="New leads" sub="need a first look" />
          <Stat n={leads ? String(leads.filter((l) => (l.createdAt?.toMillis() ?? 0) > weekAgo).length) : '–'} l="This week" sub="requests in the last 7 days" />
          <Stat n={leads ? String(leads.filter((l) => l.leadSafeFlag).length) : '–'} l="Pre-1978 / unsure" sub="plan lead-safe work" />
        </div>
        <section className={styles.panel}>
          <div className={styles.panelHead}><h2>Estimate requests</h2><span className="muted">Newest first · updates live</span></div>
          {!leads ? (
            <div className="stack">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 40 }} />)}</div>
          ) : leads.length === 0 ? (
            <p className="muted">No requests yet. They appear here the moment a customer presses “Send”.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th>Ref</th><th>Customer</th><th>Town</th><th>Project</th><th>Estimate</th><th>Photos</th><th>Pre-1978</th><th>Source</th><th>Status</th><th>Age</th></tr></thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l.id}>
                      <td className={styles.mono}><Link href={`/admin/lead?id=${l.id}`}>{l.ref}</Link></td>
                      <td>{l.customerName}{l.followUp && <span className={styles.flag} style={{ marginLeft: 6 }}>{l.followUp.choice === 'inspection' ? 'Wants visit' : 'Wants exact price'}</span>}</td><td>{townName(l.townSlug)}</td><td>{typesLabel(l.projectTypes)}</td><td>{l.estimate?.priced ? `$${l.estimate.low.toLocaleString()}–$${l.estimate.high.toLocaleString()}` : '–'}</td><td>{l.photoStatus === 'awaiting' ? <span className={styles.flag} title="Photos requested — awaiting customer">Awaiting photos</span> : l.photoCount}</td>
                      <td>{l.leadSafeFlag ? <span className={styles.flag}>Pre-1978</span> : '–'}</td>
                      <td className="muted">{l.source ?? l.heard ?? '–'}</td>
                      <td><span className={styles.status} data-s={statusLabel[l.status] ?? l.status}>{statusLabel[l.status] ?? l.status}</span></td>
                      <td className="muted">{ago(l.createdAt?.toDate() ?? null)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <CapacitySample />
    </>
  );
}

/** The ready-to-send invitation message (owner, 2026-12-16: "a copy and pastable message"). */
export function inviteMessage(name: string, role: 'owner' | 'crew', link: string) {
  const first = name.trim().split(' ')[0];
  return [
    `Hi${first ? ` ${first}` : ''}! I set you up on the Paragon Painting website${role === 'owner' ? ' as an owner (you can see everything)' : ' (your jobs, checklists, schedule and before & after pictures)'}.`,
    '',
    `1. Open this link: ${link}`,
    '2. Check your name, choose a password (at least 8 characters), type it again, and tap "Create my account".',
    '3. Keep it on your phone like an app:',
    '   iPhone: in Safari, tap the Share button (square with an arrow), then "Add to Home Screen".',
    '   Android: in Chrome, tap the ⋮ menu, then "Add to Home screen".',
    '',
    'Next time, just open "Paragon Staff" from your home screen. You stay signed in.',
    'The link works once, for 7 days. Forgot your password later? Tap "Forgot your password?" on the sign-in page.',
  ].join('\n');
}

/** Owner: invite someone (an emailed or texted link; functions/src/invites.ts). */
export function InviteStaff() {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'owner' | 'crew'>('crew');
  const [made, setMade] = useState<{ link: string; emailed: boolean; email: string; name: string; role: 'owner' | 'crew' } | null>(null);
  const [pending, setPending] = useState<{ id: string; email: string; role: string; name: string; expires: number }[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const call = (data: unknown) => httpsCallable<unknown, Record<string, unknown>>(firebase().functions, 'staffInvites')(data);
  const load = () => call({ action: 'list' }).then((r) => setPending(r.data.invites as typeof pending)).catch(() => undefined);
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(''); setMade(null);
    try {
      const r = await call({ action: 'create', email, name, role });
      setMade({ link: r.data.link as string, emailed: !!r.data.emailed, email, name, role }); setEmail(''); setName(''); load();
    } catch (err) { setMsg(friendlyAuthError(err)); } finally { setBusy(false); }
  }
  const text = made ? inviteMessage(made.name, made.role, made.link) : '';
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}><h2>Invite someone</h2><span className="muted">They open a link and choose a password</span></div>
      <form onSubmit={create} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end' }}>
        <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor="ie">Their email</label><input id="ie" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="in">Their name</label><input id="in" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label htmlFor="ir">Role</label><select id="ir" value={role} onChange={(e) => setRole(e.target.value as 'owner' | 'crew')}><option value="crew">Staff (jobs, checklists, pictures)</option><option value="owner">Owner (everything)</option></select></div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create invitation'}</button>
      </form>
      {msg && <p role="alert" style={{ marginTop: 8 }}>{msg}</p>}
      {made && (
        <div className={styles.inviteMade} role="status">
          <p><strong>Invitation ready for {made.email}.</strong> {made.emailed ? 'We emailed it to them. You can also text them the link:' : 'Email isn’t set up, so send them this link yourself (text or email):'}</p>
          <input readOnly value={made.link} onFocus={(e) => e.target.select()} aria-label="Invitation link" />
          <label htmlFor="inv-msg" style={{ fontWeight: 600 }}>Message to send them (copy and paste)</label>
          <textarea id="inv-msg" readOnly value={text} onFocus={(e) => e.target.select()} style={{ minHeight: 190, fontSize: '0.92rem' }} />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => navigator.clipboard?.writeText(text).then(() => setMsg('Message copied. Paste it into a text or email.'))}>Copy message</button>
            <button className="btn" onClick={() => navigator.clipboard?.writeText(made.link).then(() => setMsg('Link copied.'))}>Copy link only</button>
            <a className="btn" href={`sms:?&body=${encodeURIComponent(text)}`}>Text it</a>
            <a className="btn" href={`mailto:${made.email}?subject=${encodeURIComponent('Paragon Painting dashboard')}&body=${encodeURIComponent(text)}`}>Email it</a>
          </div>
          <p className="muted" style={{ fontSize: '0.88rem' }}>The link works once, for 7 days.</p>
        </div>
      )}
      {pending.length > 0 && (
        <ul className={styles.inviteList}>
          {pending.map((i) => (
            <li key={i.id}>
              <span>{i.name || i.email} · {i.role === 'owner' ? 'Owner' : 'Staff'} · waiting, expires {new Date(i.expires).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
              <button className="btn" onClick={() => call({ action: 'cancel', id: i.id }).then(load)}>Cancel</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function StaffRoles() {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('crew');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    try {
      await httpsCallable(firebase().functions, 'setStaffRole')({ email, role, name });
      setMsg(role === 'none' ? `${email} no longer has access.` : `${email} is now ${role === 'owner' ? 'an owner' : 'staff'}. They must sign out and back in.`);
      setEmail(''); setName('');
    } catch (err) { setMsg(friendlyAuthError(err)); } finally { setBusy(false); }
  }
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}><h2>Change someone’s access</h2><span className="muted">Two owners and one staff member</span></div>
      <form onSubmit={save} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end' }}>
        <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor="se">Their email</label><input id="se" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="sn">Name (shown on jobs)</label><input id="sn" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label htmlFor="sr">Role</label><select id="sr" value={role} onChange={(e) => setRole(e.target.value)}><option value="crew">Staff (jobs, checklists, pictures)</option><option value="owner">Owner (everything)</option><option value="none">Remove access</option></select></div>
        <button className="btn btn-primary" disabled={busy}>Save</button>
      </form>
      <p className="muted" style={{ marginTop: 10, fontSize: '0.9rem' }}>For someone who already has an account. New people: use “Invite someone” above.</p>
      {msg && <p role="status" style={{ marginTop: 8 }}>{msg}</p>}
    </section>
  );
}

function Stat({ n, l, sub }: { n: string; l: string; sub: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statN}>{n}</span>
      <span className={styles.statL}>{l}</span>
      <span className="muted" style={{ fontSize: '0.85rem' }}>{sub}</span>
    </div>
  );
}
