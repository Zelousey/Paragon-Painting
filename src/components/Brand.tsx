// Paragon Painting brand marks.
//  - The owner's house logo (chosen 2026-12-15): a roof with a chimney, a four-pane window and a blue
//    paint drip, over "PARAGON / PAINTING / POWER WASHING". Redrawn as SVG from the owner's image so
//    it stays sharp. Used in the footer (Logo), the browser tab and the staff app icon (AppIcon).
//  - The owner's original brush-lettering logo (OriginalLogo, below) stays in the site header.
// `tone="light"` for white or light backgrounds, `tone="dark"` for navy backgrounds.

const NAVY = '#0a2148';
const BLUE = '#2a7de1';
const GREY = '#8d939c';

type Tone = 'light' | 'dark';

/** The house mark on its own (roof, chimney, window, paint drip). viewBox 120 x 92. */
function HouseMarkPaths({ tone }: { tone: Tone }) {
  const ink = tone === 'dark' ? '#fff' : NAVY;
  const line = tone === 'dark' ? '#b9c3d1' : GREY;
  const drip = tone === 'dark' ? '#5aa2f0' : BLUE;
  return (
    <>
      {/* roof */}
      <path d="M8 60 L60 14 L112 60" fill="none" stroke={ink} strokeWidth="9" strokeLinejoin="miter" />
      {/* chimney */}
      <rect x="84" y="24" width="11" height="22" fill={ink} />
      <rect x="80" y="19" width="19" height="6" fill={ink} />
      {/* inner roof line: grey on the left, blue paint on the right */}
      <path d="M22 66 V62 L60 28" fill="none" stroke={line} strokeWidth="4.5" strokeLinejoin="miter" />
      <path d="M60 28 L91 56" fill="none" stroke={drip} strokeWidth="5" strokeLinecap="round" />
      {/* paint drips */}
      <path d="M80 47 q2 6 0 14 a3 3 0 0 0 6 0 q-1-6 1-9 z" fill={drip} />
      <path d="M88 54 q1.5 5 0 12 a2.6 2.6 0 0 0 5.2 0 q-.8-5 .8-9 z" fill={drip} />
      {/* window */}
      <rect x="51.5" y="44" width="7.5" height="7.5" fill={ink} />
      <rect x="61" y="44" width="7.5" height="7.5" fill={ink} />
      <rect x="51.5" y="53.5" width="7.5" height="7.5" fill={ink} />
      <rect x="61" y="53.5" width="7.5" height="7.5" fill={ink} />
    </>
  );
}

export function AppIcon({ size = 40, tone = 'light', rounded = true, className }: { size?: number; tone?: Tone; rounded?: boolean; className?: string }) {
  // Light: navy house on a white tile with a thin border. Dark: white house on a navy tile.
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={className} role="img" aria-label="Paragon Painting">
      <rect x="1" y="1" width="118" height="118" rx={rounded ? 26 : 0} fill={tone === 'dark' ? NAVY : '#fff'} stroke={tone === 'dark' ? 'none' : '#d3dbe6'} strokeWidth="2" />
      <g transform="translate(9 20) scale(0.85)"><HouseMarkPaths tone={tone} /></g>
    </svg>
  );
}

/** The full logo: house mark over PARAGON / PAINTING / POWER WASHING. Height sets the size. */
export function Logo({ height = 120, tone = 'light', className }: { height?: number; tone?: Tone; className?: string; priority?: boolean }) {
  const ink = tone === 'dark' ? '#fff' : '#111';
  const width = Math.round((height * 300) / 244);
  return (
    <svg viewBox="0 0 300 244" width={width} height={height} className={className} role="img" aria-label="Paragon Painting & Power Washing" style={{ display: 'block' }}>
      <g transform="translate(60 0) scale(1.5)"><HouseMarkPaths tone={tone} /></g>
      <text x="150" y="176" textAnchor="middle" fill={ink} textLength="272" lengthAdjust="spacingAndGlyphs"
        style={{ font: '400 50px Georgia, "Times New Roman", "Noto Serif", serif' }}>PARAGON</text>
      <text x="150" y="210" textAnchor="middle" fill={ink} textLength="172" lengthAdjust="spacing"
        style={{ font: '700 26px var(--sans), system-ui, sans-serif' }}>PAINTING</text>
      <text x="150" y="238" textAnchor="middle" fill={ink} textLength="204" lengthAdjust="spacing"
        style={{ font: '600 19px var(--sans), system-ui, sans-serif' }}>POWER WASHING</text>
    </svg>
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
