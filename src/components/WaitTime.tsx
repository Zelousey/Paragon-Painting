'use client';

import { useAvailability } from '@/lib/availability';
import { availabilityText } from '../../shared/availability';
import styles from './WaitTime.module.css';

/** "Estimated scheduling availability" line shown beside a price. Renders nothing until staff set it. */
export function WaitTime({ compact = false }: { compact?: boolean }) {
  const a = useAvailability();
  if (!a) return null;
  return (
    <div className={styles.wait} data-status={a.status} data-compact={compact || undefined}>
      <span className={styles.dot} aria-hidden="true" />
      <div>
        <p className={styles.label}>Estimated scheduling availability</p>
        <p className={styles.text}>{availabilityText(a)}</p>
        {a.note && <p className={styles.note}>{a.note}</p>}
      </div>
    </div>
  );
}
