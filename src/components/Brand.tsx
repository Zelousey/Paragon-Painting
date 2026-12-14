// Paragon Painting brand marks (owner chose the "Roller P" direction, 2026-12-14).
//  - AppIcon: the mark on its own: a "P" drawn as a paint roller in a rounded tile. Used for the
//    browser tab, the staff app icon and small places.
//  - Logo: the mark beside "Paragon / PAINTING & POWER WASHING". `tone="light"` for white or light
//    backgrounds (navy tile, navy name); `tone="dark"` for navy backgrounds (blue tile, white name).
// The owner's original brush-lettering logo (OriginalLogo, below) stays in the site header.

const NAVY = '#0a2148';
const BLUE = '#2a62c4';
const SKY = '#9ec6ef';

export function AppIcon({ size = 40, tone = 'light', rounded = true, className }: { size?: number; tone?: 'light' | 'dark'; rounded?: boolean; className?: string }) {
  const tile = tone === 'dark' ? BLUE : NAVY;
  const roller = tone === 'dark' ? NAVY : BLUE;
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} className={className} role="img" aria-label="Paragon Painting">
      <rect width="96" height="96" rx={rounded ? 22 : 0} fill={tile} />
      <rect x="28" y="20" width="44" height="26" rx="7" fill={roller} stroke="#fff" strokeWidth="4" />
      <path d="M34 46v32" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}

/** The full logo: mark + name. Height sets the size; the width follows. */
export function Logo({ height = 56, tone = 'light', className }: { height?: number; tone?: 'light' | 'dark'; className?: string; priority?: boolean }) {
  const name = tone === 'dark' ? '#fff' : NAVY;
  const sub = tone === 'dark' ? SKY : BLUE;
  return (
    <span className={className} role="img" aria-label="Paragon Painting & Power Washing" style={{ display: 'inline-flex', alignItems: 'center', gap: height * 0.22, height, lineHeight: 1 }}>
      <AppIcon size={height} tone={tone} />
      <span aria-hidden="true" style={{ display: 'grid', gap: height * 0.09 }}>
        <span style={{ font: `800 ${height * 0.5}px/0.9 var(--display)`, letterSpacing: '-0.03em', color: name }}>Paragon</span>
        <span style={{ font: `700 ${Math.max(10.5, height * 0.15)}px/1 var(--sans)`, letterSpacing: height < 70 ? "0.14em" : "0.2em", textTransform: 'uppercase', color: sub, whiteSpace: 'nowrap' }}>Painting &amp; Power Washing</span>
      </span>
    </span>
  );
}

/** Typographic wordmark only (no mark): colour follows `currentColor`. */
export function Wordmark({ className, size = 1 }: { className?: string; size?: number }) {
  return (
    <span className={className} style={{ display: 'inline-grid', lineHeight: 1, gap: `${0.32 * size}rem`, color: 'currentColor' }} aria-label="Paragon Painting & Power Washing" role="img">
      <span style={{ font: `800 ${2.1 * size}rem/0.9 var(--display)`, letterSpacing: '-0.035em' }}>Paragon</span>
      <span style={{ font: `600 ${0.78 * size}rem/1 var(--sans)`, letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.85 }}>Painting &amp; Power Washing</span>
    </span>
  );
}

// The owner's original brush-lettering logo (docs/brand/logo-original.jpg, background removed),
// used as-is in the site header at the owner's request (2026-12-14).
const LOGO_W = 1206, LOGO_H = 374;
export function OriginalLogo({ height = 56, className, priority }: { height?: number; className?: string; priority?: boolean }) {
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
