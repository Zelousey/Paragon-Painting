'use client';

import { useId, useState, type CSSProperties } from 'react';
import styles from './BeforeAfter.module.css';

// Before/after comparison with a paint-roller handle. The control underneath is a real
// range input, so it works with a keyboard and screen readers.
export function BeforeAfter({ before, after, label, ratio = '3 / 4' }: { before: string; after: string; label: string; ratio?: string }) {
  const [pos, setPos] = useState(50);
  const id = useId();
  return (
    <figure className={styles.figure}>
      <div className={styles.frame} style={{ '--ratio': ratio, '--pos': `${pos}%` } as CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.layer} src={before} alt="" aria-hidden="true" draggable={false} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={`${styles.layer} ${styles.after}`} src={after} alt="" aria-hidden="true" draggable={false} />
        <span className={`${styles.tag} ${styles.tagLeft}`} aria-hidden="true">Before</span>
        <span className={`${styles.tag} ${styles.tagRight}`} aria-hidden="true">After</span>
        <div className={styles.handle} aria-hidden="true">
          <svg viewBox="0 0 40 64" className={styles.roller}>
            <rect x="6" y="2" width="28" height="18" rx="2" fill="var(--accent)" />
            <rect x="18" y="20" width="4" height="16" fill="#3b3b36" />
            <rect x="15" y="36" width="10" height="26" rx="3" fill="#2a2a26" />
          </svg>
        </div>
        <label htmlFor={id} className="sr-only">Slide to compare before and after: {label}</label>
        <input id={id} className={styles.range} type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} />
      </div>
      <figcaption className={styles.caption}>{label}</figcaption>
    </figure>
  );
}
