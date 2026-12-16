'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { firebase } from './firebase';
import { HIDE_AFTER_DAYS, daysSince, isAvailability, type Availability } from '../../shared/availability';

/** The schedule availability staff set on the dashboard, or null when it isn't set (then nothing is shown). */
export function useAvailability() {
  const [a, setA] = useState<Availability | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const snap = await getDoc(doc(firebase().db, 'settings/availability'));
        const d = snap.data();
        const updatedMs = (d?.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.();
        // An old setting is no longer shown to customers (the owner gets a reminder on Today).
        if (live && isAvailability(d) && daysSince(updatedMs) <= HIDE_AFTER_DAYS) setA({ status: d.status, weeksMin: d.weeksMin, weeksMax: d.weeksMax, note: typeof d.note === 'string' ? d.note : undefined, updatedMs });
      } catch { /* not set or offline: show nothing */ }
    })();
    return () => { live = false; };
  }, []);
  return a;
}
