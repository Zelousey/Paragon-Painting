'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import styles from './SiteHeader.module.css';

const nav = [
  { href: '/services', label: 'Services' },
  { href: '/work', label: 'Our work' },
  { href: '/areas', label: 'Areas' },
  { href: '/about', label: 'About' },
  { href: '/careers', label: 'Careers' },
];

export function Wordmark() {
  // Text wordmark until the real logo file arrives.
  return (
    <span className={styles.wordmark}>
      <span className={styles.mark} aria-hidden="true" />
      Paragon<span className={styles.wmLight}> Painting</span>
    </span>
  );
}

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const inEstimate = path?.startsWith('/estimate');
  const inAdmin = path?.startsWith('/admin');

  return (
    <>
      <header className={styles.header}>
        <div className={`wrap ${styles.bar}`}>
          <Link href="/" className={styles.home} aria-label="Paragon Painting, home">
            <Wordmark />
          </Link>
          <nav className={styles.nav} aria-label="Main">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} aria-current={path?.startsWith(n.href) ? 'page' : undefined}>
                {n.label}
              </Link>
            ))}
          </nav>
          {!inEstimate && (
            <Link href="/estimate" className={`btn btn-primary ${styles.cta}`}>
              Get an estimate
            </Link>
          )}
          <button className={styles.menuBtn} aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)}>
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
        {open && (
          <nav id="mobile-nav" className={styles.mobileNav} aria-label="Main">
            {nav.map((n) => (
              <Link key={n.href} href={n.href}>{n.label}</Link>
            ))}
            <Link href="/contact">Contact</Link>
          </nav>
        )}
      </header>
      {!inEstimate && !inAdmin && (
        <div className={styles.mobileCta}>
          <Link href="/estimate" className="btn btn-primary">Get an estimate from your phone</Link>
        </div>
      )}
    </>
  );
}
