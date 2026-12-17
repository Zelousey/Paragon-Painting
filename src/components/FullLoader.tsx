import { RollerLoader } from './RollerLoader';
import styles from './RollerLoader.module.css';

/** A page-sized loading screen (cream, logo painting in): nothing else on the page shows through. */
export function FullLoader({ label = 'Loading' }: { label?: string }) {
  return <div className={styles.full}><RollerLoader label={label} /></div>;
}

/**
 * Opens a page with the logo for a moment, then fades into it (owner, 2026-12-17: "transition to the
 * creamy background, display the logo... transition smoothly"). CSS only; skipped for reduced motion.
 */
export function IntroCover({ label = 'Getting your estimate ready' }: { label?: string }) {
  return <div className={styles.cover} aria-hidden="true"><RollerLoader label={label} /></div>;
}
