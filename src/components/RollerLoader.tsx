import styles from './RollerLoader.module.css';

// Brand loader (owner, 2026-12-17: "use the logo and have it paint in"): a faint logo, painted in by a
// brush stroke sweeping across, over and over. CSS only; the full logo, still, for reduced motion.
export function RollerLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <div className={styles.logo} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.ghost} src="/brand/paragon-logo-400.webp" alt="" width={220} height={68} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.paint} src="/brand/paragon-logo-400.webp" alt="" width={220} height={68} />
        <span className={styles.brush} />
      </div>
      <span className={styles.label}>{label}</span>
    </div>
  );
}
