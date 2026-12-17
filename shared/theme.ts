// Website themes (owner, 2026-12-16/17: "selecting a theme should feel like selecting a different website
// design"). A theme is five colors, a mode (light or dark) and a style that changes the shapes, spacing,
// shadows, header and type. Everything else is worked out from those. Saved in Firestore settings/theme
// (public read, owners write) and applied in the browser by src/components/ThemeApplier.tsx. The staff
// dashboard always uses the standard look.

export type ThemeMode = 'light' | 'dark';
export type ThemeStyle = 'classic' | 'crisp' | 'warm' | 'bold';
export type ThemeColors = {
  background: string; // page background (--paper)
  cards: string; // cards and panels (--card)
  text: string; // main text (--ink)
  dark: string; // dark sections: hero, page headers, footer, call-to-action band (--navy)
  blue: string; // buttons, links, highlights (--brand-blue, --accent)
};
export type Theme = { colors: ThemeColors; mode: ThemeMode; style: ThemeStyle };

export const LOGO_BLUE = '#347ac4'; // measured from the brush logo

export const STYLES: { id: ThemeStyle; name: string; note: string }[] = [
  { id: 'classic', name: 'Classic', note: 'Rounded cards, pill buttons, soft shadows' },
  { id: 'crisp', name: 'Crisp', note: 'Square corners, hairline borders, no shadows, more white space' },
  { id: 'warm', name: 'Warm', note: 'Softly rounded, warm shadows, relaxed type' },
  { id: 'bold', name: 'Bold', note: 'Dark header, heavy headings, strong contrast' },
];

export const PRESETS: { id: string; name: string; note: string; theme: Theme }[] = [
  { id: 'paragon', name: 'Paragon Blue', note: 'The original look', theme: { mode: 'light', style: 'classic', colors: { background: '#f5f7fa', cards: '#ffffff', text: '#0e1a2e', dark: '#0a2148', blue: '#2a62c4' } } },
  { id: 'logo', name: 'Logo Blue', note: 'Buttons and links in the logo’s blue', theme: { mode: 'light', style: 'classic', colors: { background: '#f4f8fc', cards: '#ffffff', text: '#0f1d33', dark: '#133a6b', blue: LOGO_BLUE } } },
  { id: 'white', name: 'Crisp White', note: 'Bright, minimal, square and airy', theme: { mode: 'light', style: 'crisp', colors: { background: '#ffffff', cards: '#ffffff', text: '#111418', dark: '#111827', blue: LOGO_BLUE } } },
  { id: 'cream', name: 'Warm Professional', note: 'Cream, soft and welcoming, blue accents', theme: { mode: 'light', style: 'warm', colors: { background: '#f6efe3', cards: '#fffaf2', text: '#2a2520', dark: '#22314a', blue: '#2d5fa6' } } },
  { id: 'dark', name: 'Dark Professional', note: 'Charcoal, high contrast, elegant', theme: { mode: 'dark', style: 'classic', colors: { background: '#121417', cards: '#1b1e23', text: '#eceff3', dark: '#0a0b0d', blue: '#5b9cf0' } } },
  { id: 'slate', name: 'Slate & Sky', note: 'Cool grays, lighter blue', theme: { mode: 'light', style: 'crisp', colors: { background: '#eef1f5', cards: '#ffffff', text: '#111827', dark: '#1f2a37', blue: '#3b82c4' } } },
  { id: 'bold', name: 'Bold Navy', note: 'Navy header, heavy type, strong blue', theme: { mode: 'light', style: 'bold', colors: { background: '#eef3fa', cards: '#ffffff', text: '#0b1628', dark: '#06183a', blue: '#1f5fbf' } } },
];

export const DEFAULT_THEME: Theme = PRESETS[0].theme;
export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
export const COLOR_KEYS: (keyof ThemeColors)[] = ['background', 'cards', 'text', 'dark', 'blue'];

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => `#${c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`;
/** a mixed with b: t = 0 gives a, 1 gives b. */
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG contrast ratio between two colors. */
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const STYLE_VARS: Record<ThemeStyle, Record<string, string>> = {
  classic: { '--radius': '2px', '--radius-card': '14px', '--radius-btn': '999px', '--section-pad': 'clamp(56px, 9vw, 112px)', '--heading-weight': '700', '--heading-tracking': '-0.022em', '--nav-transform': 'none', '--nav-tracking': '0' },
  crisp: { '--radius': '0px', '--radius-card': '2px', '--radius-btn': '2px', '--section-pad': 'clamp(72px, 11vw, 136px)', '--heading-weight': '600', '--heading-tracking': '-0.03em', '--nav-transform': 'uppercase', '--nav-tracking': '0.08em' },
  warm: { '--radius': '8px', '--radius-card': '18px', '--radius-btn': '12px', '--section-pad': 'clamp(60px, 9vw, 116px)', '--heading-weight': '700', '--heading-tracking': '-0.012em', '--nav-transform': 'none', '--nav-tracking': '0.01em' },
  bold: { '--radius': '4px', '--radius-card': '6px', '--radius-btn': '999px', '--section-pad': 'clamp(56px, 8vw, 104px)', '--heading-weight': '800', '--heading-tracking': '-0.036em', '--nav-transform': 'uppercase', '--nav-tracking': '0.05em' },
};

/** The CSS variables for a theme (all the ones globals.css defines). */
export function themeVars(t: Theme): Record<string, string> {
  const c = t.colors, dark = t.mode === 'dark';
  const white = '#ffffff';
  const shadowRgb = dark ? '0, 0, 0' : t.style === 'warm' ? '80, 55, 20' : '10, 33, 72';
  const shadowA = dark ? 0.45 : t.style === 'warm' ? 0.1 : 0.08;
  const surface = dark ? mix(c.background, c.text, 0.035) : t.style === 'warm' ? mix(c.background, white, 0.55) : c.cards;
  const header = t.style === 'bold' ? c.dark : dark ? c.cards : t.style === 'warm' ? mix(c.background, white, 0.4) : t.style === 'crisp' ? white : c.cards;
  const headerInk = t.style === 'bold' || (dark && contrast(header, white) > 4.5) ? white : c.text;
  const noteBg = dark ? mix(c.cards, white, 0.04) : t.style === 'warm' ? mix(c.cards, '#fff3d6', 0.3) : '#fffdf6';
  return {
    '--paper': c.background,
    '--paper-2': mix(c.background, c.text, 0.06),
    '--card': c.cards,
    '--ink': c.text,
    '--ink-2': mix(c.text, c.background, dark ? 0.15 : 0.18),
    '--muted': mix(c.text, c.background, dark ? 0.38 : 0.45),
    '--line': mix(c.background, c.text, dark ? 0.16 : 0.14),
    '--line-soft': mix(c.background, c.text, dark ? 0.1 : 0.08),
    // In dark mode the "navy" text color (headings on light panels) must stay readable on charcoal.
    '--navy': c.dark,
    '--brand-blue': c.blue,
    '--accent': c.blue,
    '--accent-hover': dark ? mix(c.blue, white, 0.15) : mix(c.blue, '#000000', 0.18),
    '--accent-ink': contrast(c.blue, white) >= 3 ? white : '#0a0a0a',
    '--brush-light': mix(c.blue, white, 0.35),
    '--ochre': mix(c.blue, white, 0.35),
    '--surface': surface,
    '--tint': dark ? mix(c.cards, c.blue, 0.12) : mix(c.background, c.blue, t.style === 'crisp' ? 0.04 : 0.07),
    '--tint-2': dark ? mix(c.cards, c.blue, 0.2) : mix(c.background, c.blue, 0.13),
    '--header-bg': header,
    '--header-ink': headerInk,
    '--header-border': t.style === 'bold' ? mix(c.dark, white, 0.15) : mix(c.background, c.text, dark ? 0.18 : 0.12),
    '--on-dark': white,
    '--on-dark-2': mix(white, c.dark, 0.22),
    '--input-bg': dark ? mix(c.cards, white, 0.03) : white,
    '--note-bg': noteBg, '--note-line': mix(noteBg, c.blue, dark ? 0.14 : 0.1), '--note-margin': dark ? mix(noteBg, '#ff8a8a', 0.35) : '#f2c4c4', '--note-border': mix(noteBg, c.text, 0.14),
    '--shadow-card': t.style === 'crisp' ? 'none' : `0 10px 30px rgba(${shadowRgb}, ${shadowA})`,
    '--shadow-pop': t.style === 'crisp' ? `0 0 0 1px ${mix(c.background, c.text, 0.14)}` : `0 16px 40px rgba(${shadowRgb}, ${dark ? 0.6 : 0.2})`,
    '--heading-ink': dark ? c.text : c.dark, // headings and labels that used the brand navy
    ...STYLE_VARS[t.style],
  };
}

/** Saved or previewed theme, checked: anything missing or odd falls back to the default theme. */
export function cleanTheme(x: unknown): Theme {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const raw = (o.colors && typeof o.colors === 'object' ? o.colors : o) as Record<string, unknown>; // older saves were colors only
  const colors = Object.fromEntries(COLOR_KEYS.map((k) => [k, isHex(raw[k]) ? (raw[k] as string).toLowerCase() : DEFAULT_THEME.colors[k]])) as ThemeColors;
  const mode: ThemeMode = o.mode === 'dark' ? 'dark' : 'light';
  const style: ThemeStyle = STYLES.some((s) => s.id === o.style) ? (o.style as ThemeStyle) : 'classic';
  return { colors, mode, style };
}
/** @deprecated colors only (kept for old callers). */
export const cleanColors = (x: unknown) => cleanTheme({ colors: x }).colors;
