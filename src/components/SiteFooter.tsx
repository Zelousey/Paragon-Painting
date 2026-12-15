import Link from 'next/link';
import { site, credentials } from '@/content/site';
import { Logo } from './Brand';
import { services } from '@/content/services';
import styles from './SiteFooter.module.css';

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`wrap ${styles.grid}`}>
        <div className="stack">
          <Logo height={128} tone="dark" />
          <p className="muted">Based in {site.base}. Serving towns within about 40 minutes.</p>
          <p>
            {site.phones.map((ph) => (
              <span key={ph.tel}><a href={`tel:${ph.tel}`}>{ph.display}</a><br /></span>
            ))}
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
            <li><Link href="/colors">Color tool</Link></li>
            <li><Link href="/about">About</Link></li>
            <li><Link href="/careers">Careers</Link></li>
            <li><Link href="/contact">Contact</Link></li>
          </ul>
        </div>
        <div>
          <p className={styles.head}>Start a project</p>
          <p className="muted" style={{ marginBottom: 14 }}>Send a few photos from your phone and see a preliminary price range right away.</p>
          <Link href="/estimate" className={styles.footCta}>Get an Estimate</Link>
          {credentials.length > 0 && <ul className="muted" style={{ marginTop: 16 }}>{credentials.map((c) => <li key={c}>{c}</li>)}</ul>}
        </div>
      </div>
      <div className={`wrap ${styles.legal}`}>
        <span>© {new Date().getFullYear()} {site.name}</span>
        <span><Link href="/portal">Customer login</Link> · <Link href="/admin">Staff</Link></span>
      </div>
    </footer>
  );
}
