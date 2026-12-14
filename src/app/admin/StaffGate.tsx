'use client';

import Link from 'next/link';
import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { AppIcon } from '@/components/Brand';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { friendlyAuthError, useStaff, STAFF_ROLES, isOfficeRole } from '@/lib/staff';
import styles from './admin.module.css';

export type StaffUser = { uid: string; email: string; role: string };

/** Owner and admin can change the website; estimators can view. */
export const canEdit = (role: string) => role === 'owner' || role === 'admin';

/** Shows the page only to signed-in staff; otherwise explains the next step. */
export function StaffGate({ children }: { children: (s: StaffUser) => React.ReactNode }) {
  const staff = useStaff();
  if (!firebaseConfigured) return <Gate title="Dashboard">The dashboard needs Firebase settings.</Gate>;
  if (staff.status === 'loading') return <RollerLoader label="Checking your sign-in" />;
  if (staff.status === 'signed-out') return <Gate title="Staff dashboard"><Link className="btn btn-primary" href="/staff/sign-in">Sign in</Link></Gate>;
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
      <p>{email} is signed in, but has no staff role yet. The owner can give you access.</p>
      <p className="muted">Are you the owner setting this up for the first time?</p>
      <button className="btn btn-primary" onClick={claim} disabled={busy}>{busy ? 'Checking…' : 'I’m the owner: claim owner access'}</button>
      {msg && <p style={{ color: 'var(--danger)', fontWeight: 600 }} role="alert">{msg}</p>}
      <button className="btn" onClick={() => signOut(firebase().auth)}>Sign out</button>
    </Gate>
  );
}

// Who sees what: crew only get Jobs and Checklists; the portfolio editor is owner/admin.
const NAV: { href: string; label: string; show: (role: string) => boolean }[] = [
  { href: '/admin', label: 'Today', show: () => true },
  { href: '/admin/leads', label: 'Leads', show: isOfficeRole },
  { href: '/admin/estimates', label: 'Estimates', show: isOfficeRole },
  { href: '/admin/jobs', label: 'Jobs', show: () => true },
  { href: '/admin/calendar', label: 'Calendar', show: () => true },
  { href: '/admin/checklists', label: 'Checklists', show: () => true },
  { href: '/admin/projects', label: 'Projects & map', show: (r) => r === 'owner' || r === 'admin' },
  { href: '/admin/settings', label: 'Settings', show: (r) => r === 'owner' || r === 'admin' },
];
const LATER = ['Customers', 'Messages', 'Reviews', 'Reports'];

/** Dashboard layout: navy sidebar + main area. */
export function AdminShell({ active, staff, children }: { active: string; staff: StaffUser; children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <aside className={styles.side} aria-label="Dashboard sections">
        <p className={styles.sideHead}><AppIcon size={28} /> Paragon · Staff</p>
        <ul>
          {NAV.filter((n) => n.show(staff.role)).map((n) => <li key={n.href} aria-current={active === n.href ? 'page' : undefined}><Link href={n.href} className={styles.navLink}>{n.label}</Link></li>)}
          {LATER.map((s) => <li key={s} className={styles.later}>{s}<span>later</span></li>)}
        </ul>
        <p className={styles.sideFoot}>{staff.email}<br />{staff.role}<br /><button className={styles.linkBtn} onClick={() => signOut(firebase().auth)}>Sign out</button></p>
      </aside>
      <div className={styles.main}>{children}</div>
    </div>
  );
}
