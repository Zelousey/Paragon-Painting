'use client';

// Tablet mode: big tiles for the field. Full screen, cream glass, minimal typing.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { isOfficeRole } from '@/lib/staff';
import { setTabletPref, tabletPref } from '@/lib/tablet';
import { StaffGate, type StaffUser } from '../StaffGate';
import { ago } from '../format';
import type { Walkthrough } from '../../../../shared/walkthrough';
import { IconCalendar, IconCamera, IconClipboard, IconHouse, IconMic, IconRooms, IconStar } from '@/components/Icons';
import styles from './tablet.module.css';

export default function TabletPage() {
  return <StaffGate>{(staff) => <Home staff={staff} />}</StaffGate>;
}

type Tile = { href: string; title: string; sub: string; icon: React.ReactNode };

function Home({ staff }: { staff: StaffUser }) {
  const office = isOfficeRole(staff.role);
  const [recent, setRecent] = useState<(Walkthrough & { updatedAt: Timestamp | null })[]>([]);
  const [always, setAlways] = useState(false);
  useEffect(() => setAlways(tabletPref() === 'always'), []);
  useEffect(() => onSnapshot(query(collection(firebase().db, 'walkthroughs'), orderBy('updatedAt', 'desc'), limit(4)),
    (s) => setRecent(s.docs.map((d) => ({ ...(d.data() as Omit<Walkthrough & { updatedAt: Timestamp | null }, 'id'>), id: d.id })).filter((w) => w.status !== 'archived')), () => {}), []);

  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const tiles: Tile[] = office ? [
    { href: '/admin/walkthroughs?new=1', title: 'New walk-through', sub: 'Talk through a job, room by room', icon: <IconMic size={40} /> },
    { href: '/admin/walkthroughs', title: 'Saved walk-throughs', sub: 'Room maps and estimates', icon: <IconRooms size={40} /> },
    { href: '/admin/leads', title: 'Customers & requests', sub: 'Estimate requests and their homes', icon: <IconHouse size={40} /> },
    { href: '/admin', title: 'Today & schedule', sub: 'Jobs today and coming up', icon: <IconCalendar size={40} /> },
    { href: '/admin/jobs', title: 'Jobs', sub: 'Current, future and past', icon: <IconClipboard size={40} /> },
    { href: '/admin/rate', title: 'Customer rating', sub: 'Hand the tablet to the customer', icon: <IconStar size={40} /> },
  ] : [
    { href: '/admin', title: 'Today', sub: 'Where you’re working', icon: <IconCalendar size={40} /> },
    { href: '/admin/jobs', title: 'Jobs', sub: 'Room sheets, checklists, updates', icon: <IconClipboard size={40} /> },
    { href: '/admin/walkthroughs', title: 'Room sheets', sub: 'Colors, finishes and prep by room', icon: <IconRooms size={40} /> },
    { href: '/admin/photos', title: 'Before & after', sub: 'Add job photos', icon: <IconCamera size={40} /> },
    { href: '/admin/rate', title: 'Customer rating', sub: 'Hand the tablet to the customer', icon: <IconStar size={40} /> },
  ];

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <div>
          <p className={styles.brand}>Paragon Painting</p>
          <h1>{hello}</h1>
          <p className={styles.date}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <div className={styles.topLinks}>
          <label className={styles.always}><input type="checkbox" checked={always} onChange={(e) => { setAlways(e.target.checked); setTabletPref(e.target.checked ? 'always' : ''); }} /> Open this on start</label>
          <Link href="/admin" onClick={() => { try { sessionStorage.setItem('paragon.tabletSkip', '1'); } catch { /* ok */ } }} className={styles.full}>Full dashboard</Link>
        </div>
      </header>
      <nav className={styles.tiles} aria-label="Tablet menu">
        {tiles.map((t) => (
          <Link key={t.title} href={t.href} className={styles.tile}>
            <span className={styles.icon} aria-hidden="true">{t.icon}</span>
            <strong>{t.title}</strong>
            <span>{t.sub}</span>
          </Link>
        ))}
      </nav>
      {recent.length > 0 && (
        <section className={styles.recent} aria-label="Recent walk-throughs">
          <h2>Recent walk-throughs</h2>
          <div className={styles.recentList}>
            {recent.map((w) => (
              <Link key={w.id} href={`/admin/walkthrough?id=${w.id}`} className={styles.recentItem}>
                <strong>{w.customerName || w.title}</strong>
                <span>{w.rooms.length} room{w.rooms.length === 1 ? '' : 's'} · {ago(w.updatedAt?.toDate() ?? null)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
