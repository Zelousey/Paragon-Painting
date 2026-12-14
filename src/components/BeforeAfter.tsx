'use client';

import { useId, useState, type CSSProperties } from 'react';
import styles from './BeforeAfter.module.css';

// Before/after comparison with a paint-roller handle. The control underneath is a real
// range input, so it works with a keyboard and screen readers.
// Pass the small versions (≈640 px) too, so phones and small slots get a right-sized photo: browsers
// (Safari especially) make big photos look grainy when they shrink them a lot.
export function BeforeAfter({ before, after, beforeSm, afterSm, sizes = '(max-width: 700px) 100vw, 720px', label, ratio = '3 / 4' }: {
  before: string; after: string; beforeSm?: string; afterSm?: string; sizes?: string; label: string; ratio?: string;
}) {
  const set = (sm: string | undefined, lg: string) => (sm && sm !== lg ? `${sm} 640w, ${lg} 1600w` : undefined);
  const [pos, setPos] = useState(50);
  const id = useId();
  return (
    <figure className={styles.figure}>
      <div className={styles.frame} style={{ '--ratio': ratio, '--pos': `${pos}%` } as CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.layer} src={before} srcSet={set(beforeSm, before)} sizes={sizes} alt="" aria-hidden="true" draggable={false} decoding="async" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={`${styles.layer} ${styles.after}`} src={after} srcSet={set(afterSm, after)} sizes={sizes} alt="" aria-hidden="true" draggable={false} decoding="async" />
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
