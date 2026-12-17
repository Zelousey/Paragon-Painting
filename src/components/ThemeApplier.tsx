'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cleanTheme, DEFAULT_THEME, PRESETS, themeVars, type Theme } from '../../shared/theme';

// Applies the website theme (Dashboard → Settings → Website theme) on the public pages. The saved theme is
// read straight from Firestore's REST API (no SDK on public pages), cached in this browser so the next visit
// starts in the right colors (THEME_BOOT), and overridden by an owner's preview while they try one. The
// staff dashboard always keeps the standard look.
export const THEME_CACHE = 'paragon.theme';
export const THEME_PREVIEW = 'paragon.themePreview';
const STAFF_PATH = /^\/(admin|staff|join)(\/|$)/;

/** Runs before the page paints: applies the cached (or previewed) theme with no flash. */
export const THEME_BOOT = `try{if(!/^\\/(admin|staff|join)(\\/|$)/.test(location.pathname)){var p=localStorage.getItem('${THEME_PREVIEW}'),c=p||localStorage.getItem('${THEME_CACHE}');if(c){var t=JSON.parse(c),v=t.vars||{},r=document.documentElement;for(var k in v)if(/^--[a-z0-9-]+$/.test(k)&&/^[#a-z0-9 ,.()%-]+$/i.test(v[k]))r.style.setProperty(k,v[k]);if(t.mode)r.dataset.mode=t.mode;if(t.style)r.dataset.style=t.style;}}}catch(e){}`;

const applied = new Set<string>();
export function applyTheme(t: Theme | null) {
  const r = document.documentElement;
  for (const k of applied) r.style.removeProperty(k);
  applied.clear();
  delete r.dataset.mode; delete r.dataset.style;
  if (!t) return; // standard look
  for (const [k, v] of Object.entries(themeVars(t))) { r.style.setProperty(k, v); applied.add(k); }
  r.dataset.mode = t.mode; r.dataset.style = t.style;
}
export const cacheOf = (t: Theme) => JSON.stringify({ vars: themeVars(t), mode: t.mode, style: t.style });

function docUrl() {
  const emu = process.env.NEXT_PUBLIC_USE_EMULATORS === '1';
  const pid = emu ? 'demo-paragon' : process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!pid) return null;
  const path = `projects/${pid}/databases/(default)/documents/settings/theme`;
  return emu ? `http://127.0.0.1:8080/v1/${path}` : `https://firestore.googleapis.com/v1/${path}?key=${key}`;
}

/** Reads settings/theme; null when none is saved. */
export async function loadSavedTheme(): Promise<{ theme: Theme; preset: string } | null> {
  const url = docUrl();
  if (!url) return null;
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) return null;
  const f = (await r.json()).fields ?? {};
  const str = (v: unknown) => (v as { stringValue?: string } | undefined)?.stringValue;
  const m = f.colors?.mapValue?.fields ?? {};
  const colors = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, str(v)]));
  return { theme: cleanTheme({ colors, mode: str(f.mode), style: str(f.style) }), preset: str(f.preset) ?? 'custom' };
}

export function ThemeApplier() {
  const path = usePathname();
  const [preview, setPreview] = useState<string | null>(null);
  const [saved, setSaved] = useState<Theme | null>(null);

  useEffect(() => {
    loadSavedTheme().then((t) => {
      const theme = t?.theme ?? DEFAULT_THEME;
      try { localStorage.setItem(THEME_CACHE, cacheOf(theme)); } catch { /* ignore */ }
      setSaved(theme);
    }).catch(() => setSaved(DEFAULT_THEME));
  }, []);

  // Apply on every page change: the theme on public pages, the standard look on the dashboard.
  useEffect(() => {
    if (STAFF_PATH.test(path)) { applyTheme(null); setPreview(null); return; }
    let p: { name?: string; theme?: unknown } | null = null;
    try { p = JSON.parse(localStorage.getItem(THEME_PREVIEW) ?? 'null'); } catch { /* ignore */ }
    if (p) { applyTheme(cleanTheme(p.theme)); setPreview(p.name ?? 'Custom'); }
    else { setPreview(null); if (saved) applyTheme(saved); }
  }, [path, saved]);

  if (!preview) return null;
  const stop = () => { try { localStorage.removeItem(THEME_PREVIEW); } catch { /* ignore */ } location.reload(); };
  return (
    <div role="status" data-noselect style={{ position: 'fixed', left: 8, bottom: 8, zIndex: 200, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', maxWidth: 'calc(100vw - 16px)', padding: '6px 10px', borderRadius: 10, background: 'rgba(17, 24, 39, 0.94)', color: '#fff', fontSize: '0.8rem', boxShadow: '0 8px 24px rgba(0,0,0,0.3)' }}>
      <span><strong>{preview}</strong> · only you see this</span>
      <span style={{ display: 'flex', gap: 6 }}>
        {PRESETS.map((x) => (
          <button key={x.id} title={x.name} aria-label={`Preview ${x.name}`} onClick={() => { try { localStorage.setItem(THEME_PREVIEW, JSON.stringify({ name: x.name, theme: x.theme, ...JSON.parse(cacheOf(x.theme)) })); } catch { /* ignore */ } applyTheme(x.theme); setPreview(x.name); }}
            style={{ width: 22, height: 22, borderRadius: '50%', border: preview === x.name ? '2px solid #fff' : '1px solid rgba(255,255,255,0.4)', background: `linear-gradient(135deg, ${x.theme.colors.background} 50%, ${x.theme.colors.blue} 50%)`, cursor: 'pointer', padding: 0 }} />
        ))}
      </span>
      <Link href="/admin/settings#theme" style={{ color: '#9cc3ff' }}>Settings</Link>
      <button onClick={stop} style={{ background: '#fff', color: '#111827', border: 0, borderRadius: 8, padding: '4px 8px', cursor: 'pointer', font: 'inherit' }}>Stop</button>
    </div>
  );
}
