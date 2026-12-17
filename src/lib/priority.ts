'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { firebase, firebaseConfigured } from './firebase';
import { cleanPriority, priorityOffered, type PrioritySettings } from '../../shared/priority';

/** The owner's priority settings, and whether the estimate offers priority right now (null while loading). */
export function usePriority(): { settings: PrioritySettings; offered: boolean } | null {
  const [v, setV] = useState<{ settings: PrioritySettings; offered: boolean } | null>(null);
  useEffect(() => {
    if (!firebaseConfigured) { setV({ settings: cleanPriority(null), offered: false }); return; }
    const { db } = firebase();
    Promise.all([getDoc(doc(db, 'settings/priority')).catch(() => null), getDoc(doc(db, 'settings/availability')).catch(() => null)])
      .then(([p, a]) => { const s = cleanPriority(p?.data()); setV({ settings: s, offered: priorityOffered(s, a?.get('status') as string | undefined) }); })
      .catch(() => setV({ settings: cleanPriority(null), offered: false }));
  }, []);
  return v;
}
