'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { services } from '@/content/services';
import { OriginalLogo } from './Brand';
import { IconChevron } from './Icons';
import styles from './SiteHeader.module.css';

const nav = [
  { href: '/work', label: 'Our Work' },
  { href: '/areas', label: 'Areas' },
  { href: '/about', label: 'About' },
  { href: '/careers', label: 'Careers' },
];

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [svcOpen, setSvcOpen] = useState(false);
  const svcRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); setSvcOpen(false); }, [path]);
  useEffect(() => {
    if (!svcOpen) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !svcRef.current?.contains(e.target as Node)) setSvcOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [svcOpen]);
  const inEstimate = path?.startsWith('/estimate');
  const inAdmin = path?.startsWith('/admin') || path?.startsWith('/staff');

  return (
    <>
      <header className={styles.header} style={{ viewTransitionName: 'site-header' }}>
        <div className={`wrap ${styles.bar}`}>
          <Link href="/" className={styles.home} aria-label="Paragon Painting, home">
            <OriginalLogo height={64} priority />
          </Link>
          <nav className={styles.nav} aria-label="Main">
            <Link href="/" aria-current={path === '/' ? 'page' : undefined}>Home</Link>
            <div className={styles.dd} ref={svcRef} onMouseLeave={() => setSvcOpen(false)}>
              <button
                className={styles.ddBtn}
                aria-expanded={svcOpen}
                aria-controls="svc-menu"
                aria-current={path?.startsWith('/services') ? 'page' : undefined}
                onClick={() => setSvcOpen((o) => !o)}
                onMouseEnter={() => setSvcOpen(true)}
              >
                Services <IconChevron />
              </button>
              {svcOpen && (
                <ul id="svc-menu" className={styles.ddMenu}>
                  {services.map((s) => <li key={s.slug}><Link href={`/services/${s.slug}`}>{s.name}</Link></li>)}
                  <li className={styles.ddAll}><Link href="/services">All services</Link></li>
                  <li><Link href="/colors">Try colors on your photo</Link></li>
                </ul>
              )}
            </div>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} aria-current={path?.startsWith(n.href) ? 'page' : undefined}>{n.label}</Link>
            ))}
          </nav>
          {!inEstimate && <Link href="/estimate" className={styles.cta}>Get an Estimate</Link>}
          {path !== '/' && <Link href="/" className={styles.homeBtn}>Home</Link>}
          <button className={styles.menuBtn} aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)}>
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
        {open && (
          <nav id="mobile-nav" className={styles.mobileNav} aria-label="Main">
            <Link href="/">Home</Link>
            <Link href="/services">Services</Link>
            <Link href="/colors">Color tool</Link>
            {nav.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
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
