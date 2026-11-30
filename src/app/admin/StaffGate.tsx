'use client';

import Link from 'next/link';
import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { AppIcon } from '@/components/Brand';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { friendlyAuthError, useStaff, STAFF_ROLES } from '@/lib/staff';
import styles from './admin.module.css';

export type StaffUser = { uid: string; email: string; role: string };

/** Owner and admin can change the website; estimators can view. */
export const canEdit = (role: string) => role === 'owner' || role === 'admin';

/** Shows the page only to staff signed in with two-step; otherwise explains the next step. */
export function StaffGate({ children }: { children: (s: StaffUser) => React.ReactNode }) {
  const staff = useStaff();
  if (!firebaseConfigured) return <Gate title="Dashboard">The dashboard needs Firebase settings.</Gate>;
  if (staff.status === 'loading') return <RollerLoader label="Checking your sign-in" />;
  if (staff.status === 'signed-out') return <Gate title="Staff dashboard"><Link className="btn btn-primary" href="/staff/sign-in">Sign in</Link></Gate>;
  if (!staff.enrolled) return <Gate title="One more step">Customer information is only shown to staff who use two-step sign-in. <Link className="btn btn-primary" href="/staff/two-step">Set up two-step sign-in</Link></Gate>;
  if (!staff.twoStep) return <Gate title="Sign in with your code">This session didn’t use your authenticator code. <button className="btn btn-primary" onClick={() => signOut(firebase().auth)}>Sign out and sign in again</button></Gate>;
  if (!staff.role || !STAFF_ROLES.includes(staff.role)) return <NoRole email={staff.email} />;
  return <>{children({ uid: staff.user.uid, email: staff.email, role: staff.role })}</>;
}

export function Gate({ title, children }: { title: string; children: React.ReactNode }) {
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

const NAV = [
  { href: '/admin', label: 'Leads' },
  { href: '/admin/projects', label: 'Projects & map' },
];
const LATER = ['Estimates & quotes', 'Jobs & schedule', 'Customers', 'Reviews', 'Crew', 'Applications'];

/** Dashboard layout: navy sidebar + main area. */
export function AdminShell({ active, staff, children }: { active: string; staff: StaffUser; children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <aside className={styles.side} aria-label="Dashboard sections">
        <p className={styles.sideHead}><AppIcon size={28} /> Paragon · Staff</p>
        <ul>
          {NAV.map((n) => <li key={n.href} aria-current={active === n.href ? 'page' : undefined}><Link href={n.href} className={styles.navLink}>{n.label}</Link></li>)}
          {LATER.map((s) => <li key={s} className={styles.later}>{s}<span>later</span></li>)}
        </ul>
        <p className={styles.sideFoot}>{staff.email}<br />{staff.role}<br /><button className={styles.linkBtn} onClick={() => signOut(firebase().auth)}>Sign out</button></p>
      </aside>
      <div className={styles.main}>{children}</div>
    </div>
  );
}
