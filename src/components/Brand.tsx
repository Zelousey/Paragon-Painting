// Paragon Painting brand marks, drawn in SVG so they stay sharp at any size.
//  - AppIcon: the owner's app-icon concept (navy tile, white house outline, blue brush stroke).
//    Use wherever the logo is small: favicon, phone home screen, avatars, labels.
//  - VanLogo: the lettering from the side of the van (white brush lettering on a blue brush
//    stroke). Use as the main logo on the site, signs, stickers and documents.
// References: docs/brand/app-icon-concept.jpg, docs/brand/van-logo-reference.jpg

import { useId } from 'react';

// Deterministic jitter so the brush edges render the same on the server and in the browser.
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function brushPanelPath(w: number, h: number, seed = 7) {
  const r = rng(seed);
  const pts: string[] = [];
  const steps = 26;
  // top edge, slightly rising to the right
  for (let i = 0; i <= steps; i++) pts.push(`${(i / steps) * w},${4 + r() * 5 - (i / steps) * 3}`);
  // ragged right end (bristles)
  for (let i = 1; i < 9; i++) pts.push(`${w - r() * 26 - (i % 2 ? 0 : 12)},${(i / 9) * h}`);
  // bottom edge
  for (let i = steps; i >= 0; i--) pts.push(`${(i / steps) * w},${h - 4 - r() * 6 + (i / steps) * 2}`);
  // ragged left end
  for (let i = 8; i > 0; i--) pts.push(`${r() * 22 + (i % 2 ? 0 : 10)},${(i / 9) * h}`);
  return `M${pts.join('L')}Z`;
}

function streaks(w: number, h: number, seed = 11) {
  const r = rng(seed);
  return Array.from({ length: 14 }, (_, i) => {
    const y = 6 + (i / 14) * (h - 12) + r() * 3;
    const left = r() < 0.5;
    const len = 18 + r() * 46;
    return { x: left ? -6 - r() * 10 : w - len + 16 + r() * 10, y, len, hgt: 1.2 + r() * 2.4 };
  });
}

type VanLogoProps = { size?: 'sm' | 'md' | 'lg'; powerWashing?: boolean; phone?: string; className?: string; title?: string };

export function VanLogo({ size = 'md', powerWashing = false, phone, className, title = 'Paragon Painting' }: VanLogoProps) {
  const W = 360;
  const H = powerWashing || phone ? (phone ? 178 : 132) : 112;
  const panelH = phone ? 128 : H;
  const heights = { sm: 54, md: 72, lg: 160 };
  return (
    <svg viewBox={`-20 -6 ${W + 40} ${H + 12}`} height={heights[size]} className={className} role="img" aria-label={title} style={{ overflow: 'visible', display: 'block' }}>
      <g transform="rotate(-2.5 180 60)">
        <path d={brushPanelPath(W, panelH)} fill="var(--brand-blue, #2a62c4)" />
        {streaks(W, panelH).map((s, i) => (
          <rect key={i} x={s.x} y={s.y} width={s.len} height={s.hgt} fill="var(--brand-blue, #2a62c4)" opacity={0.75} />
        ))}
        {phone && <path d={brushPanelPath(W * 0.86, 58, 3)} transform={`translate(${W * 0.04} ${panelH - 6})`} fill="var(--brand-blue, #2a62c4)" opacity={0.92} />}
        <g fill="#fff" fontFamily="'Permanent Marker', 'Comic Sans MS', cursive">
          <text x="58" y="32" fontSize="21" textLength="124" lengthAdjust="spacingAndGlyphs">PARAGON</text>
          <text x="30" y={powerWashing || phone ? 86 : 90} fontSize="60" textLength="296" lengthAdjust="spacingAndGlyphs">PAINTING</text>
          {(powerWashing || phone) && <text x="150" y="114" fontSize="15" textLength="150" lengthAdjust="spacingAndGlyphs">&amp; Power Washing</text>}
          {phone && <text x="34" y={panelH + 38} fontSize="34" letterSpacing="1">{phone}</text>}
        </g>
      </g>
    </svg>
  );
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
