'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { AppIcon } from '@/components/Brand';
import { IconCalendar, IconCamera, IconClipboard, IconMenu, IconToday } from '@/components/Icons';
import { useScrollLock } from '@/lib/useScrollLock';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { friendlyAuthError, useStaff, STAFF_ROLES, isOwnerRole, roleLabel } from '@/lib/staff';
import styles from './admin.module.css';

/** `role` is what the screens show (an owner can switch to "view as staff" for testing); `realRole` is the account's. */
export type StaffUser = { uid: string; email: string; role: string; realRole: string };

// Owner testing: see the dashboard the way staff see it. Only changes what's shown; the account keeps
// its real permissions.
const VIEW_AS = 'paragon.viewAs';
const readViewAs = () => { try { return localStorage.getItem(VIEW_AS); } catch { return null; } };
export function setViewAs(v: 'crew' | null) {
  try { if (v) localStorage.setItem(VIEW_AS, v); else localStorage.removeItem(VIEW_AS); } catch { /* ignore */ }
  window.location.reload();
}

/** Owner and admin can change the website; estimators can view. */
export const canEdit = (role: string) => role === 'owner' || role === 'admin';

/** Shows the page only to signed-in staff; otherwise explains the next step. */
export function StaffGate({ children }: { children: (s: StaffUser) => React.ReactNode }) {
  const staff = useStaff();
  if (!firebaseConfigured) return <Gate title="Dashboard">The dashboard needs Firebase settings.</Gate>;
  if (staff.status === 'loading') return <RollerLoader label="Checking your sign-in" />;
  if (staff.status === 'signed-out') return <Gate title="Staff dashboard"><Link className="btn btn-primary" href="/staff/sign-in">Sign in</Link></Gate>;
  if (!staff.role || !STAFF_ROLES.includes(staff.role)) return <NoRole email={staff.email} />;
  return <ViewAs uid={staff.user.uid} email={staff.email} role={staff.role}>{children}</ViewAs>;
}

function ViewAs({ uid, email, role, children }: { uid: string; email: string; role: string; children: (s: StaffUser) => React.ReactNode }) {
  const [asStaff, setAsStaff] = useState(false);
  useEffect(() => { setAsStaff(isOwnerRole(role) && readViewAs() === 'crew'); }, [role]);
  return <>{children({ uid, email, role: asStaff ? 'crew' : role, realRole: role })}</>;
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

// Who sees what. Owner = running the business; Staff = doing the jobs (Today, Jobs, Before & After,
// Calendar). Leads, estimates, pricing, templates and settings are owner-only.
const NAV: { href: string; label: string; show: (role: string) => boolean }[] = [
  { href: '/admin', label: 'Today', show: () => true },
  { href: '/admin/leads', label: 'Leads', show: isOwnerRole },
  { href: '/admin/estimates', label: 'Estimates', show: isOwnerRole },
  { href: '/admin/reviews', label: 'Reviews', show: isOwnerRole },
  { href: '/admin/jobs', label: 'Jobs', show: () => true },
  { href: '/admin/walkthroughs', label: 'Walk-throughs', show: () => true },
  { href: '/admin/tablet', label: 'Tablet mode', show: () => true },
  { href: '/admin/photos', label: 'Before & After', show: () => true },
  { href: '/admin/calendar', label: 'Calendar', show: () => true },
  { href: '/admin/checklists', label: 'Checklist templates', show: isOwnerRole },
  { href: '/admin/projects', label: 'Projects & map', show: (r) => r === 'owner' || r === 'admin' },
  { href: '/admin/settings', label: 'Settings', show: (r) => r === 'owner' || r === 'admin' },
];
// Bottom tab bar on phones: the four things crews use all day.
const TABS = [
  { href: '/admin', label: 'Today', icon: <IconToday /> },
  { href: '/admin/jobs', label: 'Jobs', icon: <IconClipboard /> },
  { href: '/admin/photos', label: 'Pictures', icon: <IconCamera /> },
  { href: '/admin/calendar', label: 'Calendar', icon: <IconCalendar /> },
];

/** Dashboard layout: navy sidebar + main area. */
export function AdminShell({ active, staff, children }: { active: string; staff: StaffUser; children: React.ReactNode }) {
  const [more, setMore] = useState(false);
  useScrollLock(more);
  const items = NAV.filter((n) => n.show(staff.role));
  const tabs = TABS.filter((t) => items.some((n) => n.href === t.href));
  const signOutNow = () => { if (confirm('Sign out on this device?')) signOut(firebase().auth); };
  return (
    <div className={styles.shell}>
      <aside className={styles.side} aria-label="Dashboard sections">
        <p className={styles.sideHead}><AppIcon size={30} tone="dark" /> Paragon · {roleLabel(staff.role)}</p>
        <ul>
          {items.map((n) => <li key={n.href} aria-current={active === n.href ? 'page' : undefined}><Link href={n.href} className={styles.navLink}>{n.label}</Link></li>)}
        </ul>
        {isOwnerRole(staff.realRole) && <ViewAsSwitch staff={staff} />}
        <p className={styles.sideFoot}>{staff.email}<br />{roleLabel(staff.realRole)}<br /><button className={styles.linkBtn} onClick={signOutNow}>Sign out</button></p>
      </aside>
      <div className={styles.main}>
        {staff.role !== staff.realRole && (
          <p className={styles.viewAsBar}>You’re seeing the <strong>staff</strong> dashboard (testing). <button onClick={() => setViewAs(null)}>Back to the owner view</button></p>
        )}
        {children}
      </div>

      {/* Phones: app-style tab bar at the bottom. */}
      <nav className={styles.tabbar} aria-label="Dashboard sections">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className={styles.tabItem} aria-current={active === t.href ? 'page' : undefined}>
            <span aria-hidden="true" className={styles.tabIcon}>{t.icon}</span>{t.label}
          </Link>
        ))}
        <button className={styles.tabItem} aria-expanded={more} aria-controls="more-sheet" onClick={() => setMore(true)}>
          <span aria-hidden="true" className={styles.tabIcon}><IconMenu /></span>More
        </button>
      </nav>
      {more && (
        <div className={styles.sheetBack} onClick={() => setMore(false)}>
          <div id="more-sheet" className={styles.sheet} role="dialog" aria-modal="true" aria-label="All sections" onClick={(e) => e.stopPropagation()}>
            <ul>
              {items.map((n) => <li key={n.href}><Link href={n.href} onClick={() => setMore(false)} aria-current={active === n.href ? 'page' : undefined}>{n.label}</Link></li>)}
            </ul>
            {isOwnerRole(staff.realRole) && <ViewAsSwitch staff={staff} />}
            <p className="muted" style={{ fontSize: '0.88rem' }}>Signed in as {staff.email} ({roleLabel(staff.realRole)}). You stay signed in on this phone until you sign out.</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn" onClick={signOutNow}>Sign out</button>
              <button className="btn btn-primary" onClick={() => setMore(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Owner testing: switch between the owner and staff dashboards, or see a job as the customer does. */
function ViewAsSwitch({ staff }: { staff: StaffUser }) {
  const asStaff = staff.role !== staff.realRole;
  return (
    <div className={styles.viewAs}>
      <p>View as</p>
      <div role="group" aria-label="View the dashboard as">
        <button aria-pressed={!asStaff} onClick={() => asStaff && setViewAs(null)}>Owner</button>
        <button aria-pressed={asStaff} onClick={() => !asStaff && setViewAs('crew')}>Staff</button>
        <Link href="/portal">Customer</Link>
      </div>
    </div>
  );
}
