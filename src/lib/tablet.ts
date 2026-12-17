'use client';

// Tablet mode: a touch screen at least 600 px on its short side (Android tablets, iPads).
import { useEffect, useState } from 'react';

export const TABLET_PREF = 'paragon.tabletMode'; // 'always' | 'no' (per device)

export function useIsTablet() {
  const [tablet, setTablet] = useState(false);
  useEffect(() => {
    const check = () => setTablet(window.matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) >= 600);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  return tablet;
}

export function tabletPref(): string {
  try { return localStorage.getItem(TABLET_PREF) ?? ''; } catch { return ''; }
}
export function setTabletPref(v: 'always' | 'no' | '') {
  try { if (v) localStorage.setItem(TABLET_PREF, v); else localStorage.removeItem(TABLET_PREF); } catch { /* private mode */ }
}
