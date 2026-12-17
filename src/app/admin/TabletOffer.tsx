'use client';

// On a tablet: offer tablet mode (or go straight there when this tablet is set to "Open this on start").
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { setTabletPref, tabletPref, useIsTablet } from '@/lib/tablet';
import styles from './admin.module.css';

export function TabletOffer() {
  const tablet = useIsTablet();
  const router = useRouter();
  const [pref, setPref] = useState<string | null>(null);
  useEffect(() => {
    const p = tabletPref();
    setPref(p);
    let skip = false;
    try { skip = sessionStorage.getItem('paragon.tabletSkip') === '1'; } catch { /* ok */ }
    if (p === 'always' && !skip) router.replace('/admin/tablet');
  }, [router]);
  if (!tablet || pref === null || pref === 'no' || pref === 'always') return null;
  return (
    <div className={styles.panel} role="note" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
      <span>On a tablet? <strong>Tablet mode</strong> has big buttons for walk-throughs and the day’s jobs.</span>
      <span className={styles.row}>
        <Link className="btn btn-primary" href="/admin/tablet">Open tablet mode</Link>
        <button type="button" className="btn" onClick={() => { setTabletPref('no'); setPref('no'); }}>Not now</button>
      </span>
    </div>
  );
}
