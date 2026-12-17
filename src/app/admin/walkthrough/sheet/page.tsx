'use client';

// Printable room sheet for the crew (no prices).
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { doc, onSnapshot } from 'firebase/firestore';
import { RollerLoader } from '@/components/RollerLoader';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { StaffGate, AdminShell } from '../../StaffGate';
import { RoomSheet } from '../RoomSheet';
import type { Walkthrough } from '../../../../../shared/walkthrough';

export default function SheetPage() {
  return <StaffGate>{(staff) => <AdminShell active="/admin/walkthroughs" staff={staff}><Suspense fallback={<RollerLoader />}><Sheet /></Suspense></AdminShell>}</StaffGate>;
}

function Sheet() {
  const id = useSearchParams().get('id') ?? '';
  const [w, setW] = useState<Walkthrough | null>(null);
  const [error, setError] = useState('');
  useEffect(() => (id ? onSnapshot(doc(firebase().db, 'walkthroughs', id), (s) => (s.exists() ? setW({ ...(s.data() as Omit<Walkthrough, 'id'>), id: s.id }) : setError('Not found.')), (e) => setError(friendlyAuthError(e))) : undefined), [id]);
  if (error) return <p role="alert">{error}</p>;
  if (!w) return <RollerLoader label="Loading the room sheet" />;
  return (
    <div className="stack" style={{ '--gap': '16px' } as React.CSSProperties}>
      <p className="eyebrow no-print"><Link href={`/admin/walkthrough?id=${w.id}`}>← Room map</Link></p>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.6rem, 3.4vw, 2.2rem)' }}>Room sheet · {w.customerName || w.title}</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>{w.address}{w.address ? ' · ' : ''}{w.rooms.length} room{w.rooms.length === 1 ? '' : 's'} · Paragon Painting</p>
        </div>
        <button type="button" className="btn no-print" onClick={() => window.print()}>Print</button>
      </div>
      <RoomSheet rooms={w.rooms} />
    </div>
  );
}
