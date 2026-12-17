// Website themes (owner, 2026-12-17: "a button so I can look at different themes"). A theme is five
// colors; the rest of the palette is worked out from them. Saved in Firestore settings/theme (public read,
// owners write) and applied in the browser by src/components/ThemeApplier.tsx.

export type ThemeColors = {
  background: string; // page background (--paper)
  cards: string; // cards and panels (--card)
  text: string; // main text (--ink)
  dark: string; // dark sections: hero, footer, call-to-action band (--navy)
  blue: string; // buttons, links, highlights (--brand-blue, --accent)
};

export const LOGO_BLUE = '#347ac4'; // measured from the brush logo

export const PRESETS: { id: string; name: string; note: string; colors: ThemeColors }[] = [
  { id: 'paragon', name: 'Paragon Blue', note: 'The current look', colors: { background: '#f5f7fa', cards: '#ffffff', text: '#0e1a2e', dark: '#0a2148', blue: '#2a62c4' } },
  { id: 'logo', name: 'Logo Blue', note: 'Buttons and links in the logo’s blue', colors: { background: '#f4f8fc', cards: '#ffffff', text: '#0f1d33', dark: '#133a6b', blue: LOGO_BLUE } },
  { id: 'white', name: 'Crisp White', note: 'Bright white pages', colors: { background: '#ffffff', cards: '#ffffff', text: '#111827', dark: '#0a2148', blue: LOGO_BLUE } },
  { id: 'cream', name: 'Warm Cream', note: 'Softer, warmer background', colors: { background: '#faf6ee', cards: '#fffdf9', text: '#1f2430', dark: '#1d2d4a', blue: '#2a62c4' } },
  { id: 'slate', name: 'Slate & Sky', note: 'Cool grays, lighter blue', colors: { background: '#f1f3f6', cards: '#ffffff', text: '#111827', dark: '#1f2a37', blue: '#3b82c4' } },
  { id: 'bold', name: 'Bold Navy', note: 'Deeper navy, stronger blue', colors: { background: '#eef3fa', cards: '#ffffff', text: '#0b1628', dark: '#06183a', blue: '#1f5fbf' } },
];

export const DEFAULT_THEME = PRESETS[0];
export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
export const COLOR_KEYS: (keyof ThemeColors)[] = ['background', 'cards', 'text', 'dark', 'blue'];

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => `#${c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`;
/** a mixed with b: t = 0 gives a, 1 gives b. */
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };

/** The CSS variables for a theme (the ones globals.css defines). */
export function themeVars(c: ThemeColors): Record<string, string> {
  return {
    '--paper': c.background,
    '--paper-2': mix(c.background, c.text, 0.06),
    '--card': c.cards,
    '--ink': c.text,
    '--ink-2': mix(c.text, c.background, 0.18),
    '--muted': mix(c.text, c.background, 0.45),
    '--line': mix(c.background, c.text, 0.14),
    '--line-soft': mix(c.background, c.text, 0.08),
    '--navy': c.dark,
    '--brand-blue': c.blue,
    '--accent': c.blue,
    '--accent-hover': mix(c.blue, '#000000', 0.18),
    '--brush-light': mix(c.blue, '#ffffff', 0.35),
    '--ochre': mix(c.blue, '#ffffff', 0.35),
  };
}

/** Saved or previewed colors, checked: anything missing or odd falls back to the default theme. */
export function cleanColors(x: unknown): ThemeColors {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  return Object.fromEntries(COLOR_KEYS.map((k) => [k, isHex(o[k]) ? (o[k] as string).toLowerCase() : DEFAULT_THEME.colors[k]])) as ThemeColors;
}
