'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { collection, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { AppIcon } from '@/components/Brand';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { friendlyAuthError, useStaff, STAFF_ROLES } from '@/lib/staff';
import type { ProjectType } from '../../../shared/estimateQuestions';
import { CapacitySample } from './CapacitySample';
import { ago, statusLabel, townName, typesLabel } from './format';
import styles from './admin.module.css';

type Lead = {
  id: string; ref: string; customerName: string; townSlug: string; projectTypes: ProjectType[];
  photoCount: number; leadSafeFlag: boolean; source: string | null; heard: string | null; status: string; createdAt: Timestamp | null;
};

export function AdminApp() {
  const staff = useStaff();

  if (!firebaseConfigured) return <Gate title="Dashboard">The dashboard needs Firebase settings.</Gate>;
  if (staff.status === 'loading') return <RollerLoader label="Checking your sign-in" />;
  if (staff.status === 'signed-out') return <Gate title="Staff dashboard"><Link className="btn btn-primary" href="/staff/sign-in">Sign in</Link></Gate>;
  if (!staff.enrolled) return <Gate title="One more step">Customer information is only shown to staff who use two-step sign-in. <Link className="btn btn-primary" href="/staff/two-step">Set up two-step sign-in</Link></Gate>;
  if (!staff.twoStep) return <Gate title="Sign in with your code">This session didn’t use your authenticator code. <button className="btn btn-primary" onClick={() => signOut(firebase().auth)}>Sign out and sign in again</button></Gate>;
  if (!staff.role || !STAFF_ROLES.includes(staff.role)) return <NoRole email={staff.email} />;
  return <Dashboard role={staff.role} email={staff.email} />;
}

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="section">
      <div className="wrap stack" style={{ '--gap': '18px', maxWidth: 560 } as React.CSSProperties}>
        <AppIcon size={48} />
        <h1>{title}</h1>
        <div className="stack" style={{ '--gap': '14px' } as React.CSSProperties}>{children}</div>
      </div>
    </section>
  );
}

function NoRole({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function claim() {
    setBusy(true); setMsg('');
    try {
      await httpsCallable(firebase().functions, 'claimOwner')();
      await firebase().auth.currentUser?.getIdToken(true); // pick up the new role
    } catch (e) { setMsg(friendlyAuthError(e)); } finally { setBusy(false); }
  }
  return (
    <Gate title="No staff access yet">
      <p>{email} is signed in with two-step, but has no staff role. The owner can give you access.</p>
      <p className="muted">Are you the owner setting this up for the first time?</p>
      <button className="btn btn-primary" onClick={claim} disabled={busy}>{busy ? 'Checking…' : 'I’m the owner: claim owner access'}</button>
      {msg && <p style={{ color: 'var(--danger)', fontWeight: 600 }} role="alert">{msg}</p>}
      <button className="btn" onClick={() => signOut(firebase().auth)}>Sign out</button>
    </Gate>
  );
}

function Dashboard({ role, email }: { role: string; email: string }) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = query(collection(firebase().db, 'estimateRequests'), orderBy('createdAt', 'desc'), limit(100));
    return onSnapshot(q, (snap) => setLeads(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lead, 'id'>) }))), (e) => setError(friendlyAuthError(e)));
  }, []);

  const isNew = (l: Lead) => l.status === 'new';
  const weekAgo = Date.now() - 7 * 86400000;

  return (
    <div className={styles.shell}>
      <aside className={styles.side} aria-label="Dashboard sections">
        <p className={styles.sideHead}><AppIcon size={28} /> Paragon · Staff</p>
        <ul>
          <li aria-current="page">Leads</li>
          {['Estimates & quotes', 'Projects', 'Schedule', 'Customers', 'Photos', 'Reviews', 'Crew', 'Applications'].map((s) => <li key={s} className={styles.later}>{s}<span>later</span></li>)}
        </ul>
        <p className={styles.sideFoot}>{email}<br />{role}<br /><button className={styles.linkBtn} onClick={() => signOut(firebase().auth)}>Sign out</button></p>
      </aside>
      <div className={styles.main}>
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
                <thead><tr><th>Ref</th><th>Customer</th><th>Town</th><th>Project</th><th>Photos</th><th>Pre-1978</th><th>Source</th><th>Status</th><th>Age</th></tr></thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l.id}>
                      <td className={styles.mono}><Link href={`/admin/lead?id=${l.id}`}>{l.ref}</Link></td>
                      <td>{l.customerName}</td><td>{townName(l.townSlug)}</td><td>{typesLabel(l.projectTypes)}</td><td>{l.photoCount}</td>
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
        {role === 'owner' && <StaffRoles />}
        <CapacitySample />
      </div>
    </div>
  );
}

function StaffRoles() {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('estimator');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    try {
      await httpsCallable(firebase().functions, 'setStaffRole')({ email, role });
      setMsg(role === 'none' ? `${email} no longer has staff access.` : `${email} is now ${role}. They must sign out and back in.`);
      setEmail('');
    } catch (err) { setMsg(friendlyAuthError(err)); } finally { setBusy(false); }
  }
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}><h2>Staff access</h2><span className="muted">Owner only</span></div>
      <form onSubmit={save} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end' }}>
        <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor="se">Staff email</label><input id="se" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label htmlFor="sr">Role</label><select id="sr" value={role} onChange={(e) => setRole(e.target.value)}><option value="estimator">Estimator</option><option value="admin">Admin</option><option value="none">Remove access</option></select></div>
        <button className="btn btn-primary" disabled={busy}>Save</button>
      </form>
      <p className="muted" style={{ marginTop: 10, fontSize: '0.9rem' }}>Create the person’s account first in Firebase console → Authentication → Add user. They then set up two-step sign-in themselves.</p>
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
