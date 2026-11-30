import styles from './RollerLoader.module.css';

// Brand loader: the roller dips in the tray and makes one stroke. CSS only; static bar for reduced motion.
export function RollerLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <svg viewBox="0 0 220 70" className={styles.svg} aria-hidden="true">
        <path d="M6 58 h40 l-6 10 h-28 z" fill="#c9c1b0" />
        <rect x="10" y="58" width="32" height="4" fill="var(--accent)" />
        <rect className={styles.stroke} x="52" y="30" width="160" height="14" fill="var(--accent)" />
        <g className={styles.roller}>
          <rect x="0" y="26" width="16" height="22" rx="2" fill="var(--accent)" />
          <path d="M8 26 V12 H26 V2" stroke="#3b3b36" strokeWidth="3" fill="none" />
        </g>
      </svg>
      <span className={styles.label}>{label}</span>
    </div>
  );
}
