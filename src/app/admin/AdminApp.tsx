'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError, isOfficeRole } from '@/lib/staff';
import { StaffGate, AdminShell } from './StaffGate';
import { Today } from './Today';
import type { ProjectType } from '../../../shared/estimateQuestions';
import { CapacitySample } from './CapacitySample';
import { ago, statusLabel, townName, typesLabel } from './format';
import styles from './admin.module.css';

type Lead = {
  id: string; ref: string; customerName: string; townSlug: string; projectTypes: ProjectType[];
  photoCount: number; leadSafeFlag: boolean; source: string | null; heard: string | null; status: string; createdAt: Timestamp | null;
  estimate?: { low: number; high: number; priced: boolean }; followUp?: { choice: string };
};

export function AdminApp() {
  return <StaffGate>{(staff) => <AdminShell active="/admin" staff={staff}><Today staff={staff} /></AdminShell>}</StaffGate>;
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
                      <td>{l.customerName}{l.followUp && <span className={styles.flag} style={{ marginLeft: 6 }}>{l.followUp.choice === 'inspection' ? 'Wants visit' : 'Wants exact price'}</span>}</td><td>{townName(l.townSlug)}</td><td>{typesLabel(l.projectTypes)}</td><td>{l.estimate?.priced ? `$${l.estimate.low.toLocaleString()}–$${l.estimate.high.toLocaleString()}` : '–'}</td><td>{l.photoCount}</td>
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
    </>
  );
}

function StaffRoles() {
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
      <div className={styles.panelHead}><h2>Owner &amp; staff access</h2><span className="muted">Two owners and one staff member</span></div>
      <form onSubmit={save} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end' }}>
        <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor="se">Their email</label><input id="se" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="sn">Name (shown on jobs)</label><input id="sn" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label htmlFor="sr">Role</label><select id="sr" value={role} onChange={(e) => setRole(e.target.value)}><option value="crew">Staff (jobs, checklists, pictures)</option><option value="owner">Owner (everything)</option><option value="none">Remove access</option></select></div>
        <button className="btn btn-primary" disabled={busy}>Save</button>
      </form>
      <p className="muted" style={{ marginTop: 10, fontSize: '0.9rem' }}>Create the person’s account first in Firebase console → Authentication → Add user. They sign in with that email and password.</p>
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
