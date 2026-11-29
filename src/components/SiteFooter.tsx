import Link from 'next/link';
import { site } from '@/content/site';
import { services } from '@/content/services';
import styles from './SiteFooter.module.css';

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`wrap ${styles.grid}`}>
        <div className="stack">
          <p className={styles.name}>{site.name}</p>
          <p className="muted">Based in {site.base}. Serving towns within about 40 minutes.</p>
          <p>
            <a href={`tel:${site.phone.replace(/[^0-9]/g, '')}`}>{site.phone}</a>
            <br />
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </p>
        </div>
        <div>
          <p className={styles.head}>Services</p>
          <ul>
            {services.slice(0, 6).map((s) => (
              <li key={s.slug}><Link href={`/services/${s.slug}`}>{s.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className={styles.head}>Company</p>
          <ul>
            <li><Link href="/work">Our work</Link></li>
            <li><Link href="/areas">Areas we serve</Link></li>
            <li><Link href="/about">About</Link></li>
            <li><Link href="/careers">Careers</Link></li>
            <li><Link href="/contact">Contact</Link></li>
          </ul>
        </div>
        <div>
          <p className={styles.head}>Credentials</p>
          <ul className="muted">
            <li>{site.hic}</li>
            <li>{site.leadSafe}</li>
            <li>{site.insured}</li>
          </ul>
        </div>
      </div>
      <div className={`wrap ${styles.legal}`}>
        <span>© {new Date().getFullYear()} {site.name}</span>
        <span><Link href="/admin">Staff</Link></span>
      </div>
    </footer>
  );
}
