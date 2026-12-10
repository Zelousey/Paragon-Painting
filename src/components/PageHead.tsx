import styles from './PageHead.module.css';

/** Navy title band at the top of inner pages, matching the homepage hero. */
export function PageHead({ title, lede, crumb, children }: { title: string; lede?: React.ReactNode; crumb?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className={styles.band}>
      <div className={`wrap ${styles.inner}`}>
        {crumb && <p className={styles.crumb}>{crumb}</p>}
        <h1 className={styles.h}>{title}</h1>
        {lede && <p className={styles.lede}>{lede}</p>}
        {children}
      </div>
    </header>
  );
}
