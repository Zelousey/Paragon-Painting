// Paragon Painting brand marks.
//  - Logo: the owner's logo image (docs/brand/logo-original.jpg), background removed, served
//    from public/brand/. This is THE logo: use it as-is, never redrawn.
//  - AppIcon: the owner's app-icon concept (navy tile, white house outline, blue brush stroke).
//    Use wherever the logo is small: favicon, phone home screen, avatars, labels.
// References: docs/brand/app-icon-concept.jpg, docs/brand/van-logo-reference.jpg

import { useId } from 'react';

const LOGO_W = 1206, LOGO_H = 374;

export function Logo({ height = 56, className, priority }: { height?: number; className?: string; priority?: boolean }) {
  const width = Math.round((height * LOGO_W) / LOGO_H);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={height > 90 ? '/brand/paragon-logo-800.webp' : '/brand/paragon-logo-400.webp'}
      srcSet={height > 90 ? '/brand/paragon-logo.png 2x' : '/brand/paragon-logo-800.webp 2x'}
      width={width}
      height={height}
      alt="Paragon Painting & Power Washing"
      className={className}
      fetchPriority={priority ? 'high' : undefined}
      style={{ display: 'block', height, width: 'auto', maxWidth: '100%' }}
    />
  );
}

// Deterministic jitter so the brush edges render the same on the server and in the browser.
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function AppIcon({ size = 40, rounded = true, className }: { size?: number; rounded?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  const r = rng(5);
  const bristles = Array.from({ length: 9 }, (_, i) => ({ y: 64 + i * 3.2 + r() * 1.5, x: 8 + r() * 14, len: 10 + r() * 18 }));
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label="Paragon Painting">
      <defs>
        <linearGradient id={`bg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d2a5a" />
          <stop offset="1" stopColor="#071a3b" />
        </linearGradient>
        <linearGradient id={`st${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#3a78c8" />
          <stop offset="0.6" stopColor="#5d9fe3" />
          <stop offset="1" stopColor="#8cc0f2" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx={rounded ? 22 : 0} fill={`url(#bg${id})`} />
      {/* house outline */}
      <path d="M17 44 L50 19 L83 44" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter" />
      <path d="M27 37 V74" stroke="#fff" strokeWidth="5" />
      <path d="M73 37 V55" stroke="#fff" strokeWidth="5" />
      <g fill="#fff">
        <rect x="45" y="36" width="4.4" height="4.4" /><rect x="50.6" y="36" width="4.4" height="4.4" />
        <rect x="45" y="41.6" width="4.4" height="4.4" /><rect x="50.6" y="41.6" width="4.4" height="4.4" />
      </g>
      {/* brush stroke sweeping up to the right */}
      <path d="M14 86 C 32 66, 58 56, 92 52 L 91 60 C 64 62, 40 72, 22 92 Z" fill={`url(#st${id})`} />
      {bristles.map((b, i) => (
        <path key={i} d={`M${b.x} ${b.y + 20} q ${b.len * 0.6} -${b.len * 0.5} ${b.len * 1.6} -${b.len * 0.9}`} stroke="#4f8fd8" strokeWidth={0.9 + (i % 3) * 0.4} fill="none" opacity={0.8} />
      ))}
    </svg>
  );
}

/** Typographic wordmark: works on light and dark backgrounds (colour follows `currentColor`). */
export function Wordmark({ className, size = 1 }: { className?: string; size?: number }) {
  return (
    <span className={className} style={{ display: 'inline-grid', lineHeight: 1, gap: `${0.32 * size}rem`, color: 'currentColor' }} aria-label="Paragon Painting & Power Washing" role="img">
      <span style={{ font: `800 ${2.1 * size}rem/0.9 var(--display)`, letterSpacing: '-0.035em' }}>Paragon</span>
      <span style={{ font: `600 ${0.78 * size}rem/1 var(--sans)`, letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.85 }}>Painting &amp; Power Washing</span>
    </span>
  );
}
