'use client';

import { useEffect, useState } from 'react';

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** A price that counts up from zero when it first appears (instant for people who prefer less motion). */
export function CountUp({ value, ms = 1400, delay = 0 }: { value: number; ms?: number; delay?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(value); return; }
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      const eased = 1 - Math.pow(1 - t, 3);
      // Round to $10 while moving so the digits don't flicker, then land exactly on the price.
      setShown(t < 1 ? Math.round((value * eased) / 10) * 10 : value);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, delay]);
  return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(shown)}</span>;
}
