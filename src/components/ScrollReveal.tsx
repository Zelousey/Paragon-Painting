'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Sections marked data-reveal fade and slide up a little as they scroll into view. Hiding only
 * starts once this script runs (html.reveal-ready), so without JavaScript everything is visible.
 * Skipped entirely for people who prefer less motion.
 */
export function ScrollReveal() {
  const path = usePathname();
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const root = document.documentElement;
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]:not([data-shown])'));
    const vh = window.innerHeight;
    // Anything already on screen is shown straight away, so nothing blinks on page load.
    for (const el of els) if (el.getBoundingClientRect().top < vh * 0.92) el.dataset.shown = '';
    root.classList.add('reveal-ready');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { (e.target as HTMLElement).dataset.shown = ''; io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((el) => { if (!('shown' in el.dataset)) io.observe(el); });
    return () => io.disconnect();
  }, [path]);
  return null;
}
