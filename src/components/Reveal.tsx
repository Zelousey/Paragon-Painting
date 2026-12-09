'use client';

import { useEffect, useRef } from 'react';

/** Marks a section with data-inview="true" the first time most of it is on screen (drives the brush-stroke reveal in CSS). */
export function Reveal({ as: Tag = 'section', className, children, id, ...rest }: { as?: 'section' | 'div'; className?: string; id?: string; children: React.ReactNode; 'aria-labelledby'?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { el.dataset.inview = 'true'; return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.dataset.inview = 'true'; io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref as React.RefObject<HTMLElement & HTMLDivElement>} className={className} id={id} {...rest}>{children}</Tag>;
}
