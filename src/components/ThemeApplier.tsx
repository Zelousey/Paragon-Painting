'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cleanColors, PRESETS, themeVars, type ThemeColors } from '../../shared/theme';

// Applies the website theme (Dashboard → Settings → Website theme). The saved theme is read straight
// from Firestore's REST API (no SDK on public pages), cached in this browser so the next visit starts
// in the right colors (see THEME_BOOT), and overridden by an owner's preview while they're trying one.
export const THEME_CACHE = 'paragon.theme';
export const THEME_PREVIEW = 'paragon.themePreview';

/** Runs before the page paints: applies the cached (or previewed) colors with no flash. */
export const THEME_BOOT = `try{var p=localStorage.getItem('${THEME_PREVIEW}'),c=p||localStorage.getItem('${THEME_CACHE}');if(c){var v=JSON.parse(c).vars||{};for(var k in v)if(/^--[a-z0-9-]+$/.test(k)&&/^#[0-9a-f]{6}$/i.test(v[k]))document.documentElement.style.setProperty(k,v[k]);}}catch(e){}`;

export function applyColors(c: ThemeColors) {
  for (const [k, v] of Object.entries(themeVars(c))) document.documentElement.style.setProperty(k, v);
}

function docUrl() {
  const emu = process.env.NEXT_PUBLIC_USE_EMULATORS === '1';
  const pid = emu ? 'demo-paragon' : process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!pid) return null;
  const path = `projects/${pid}/databases/(default)/documents/settings/theme`;
  return emu ? `http://127.0.0.1:8080/v1/${path}` : `https://firestore.googleapis.com/v1/${path}?key=${key}`;
}

/** Reads settings/theme; null when none is saved. */
export async function loadSavedTheme(): Promise<{ colors: ThemeColors; preset: string } | null> {
  const url = docUrl();
  if (!url) return null;
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) return null;
  const f = (await r.json()).fields ?? {};
  const m = f.colors?.mapValue?.fields ?? {};
  return { colors: cleanColors(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, (v as { stringValue?: string }).stringValue]))), preset: f.preset?.stringValue ?? 'custom' };
}

export function ThemeApplier() {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    let p: { name?: string; colors?: unknown } | null = null;
    try { p = JSON.parse(localStorage.getItem(THEME_PREVIEW) ?? 'null'); } catch { /* ignore */ }
    if (p) { applyColors(cleanColors(p.colors)); setPreview(p.name ?? 'Custom colors'); }
    loadSavedTheme().then((t) => {
      const colors = t?.colors ?? PRESETS[0].colors;
      try { localStorage.setItem(THEME_CACHE, JSON.stringify({ vars: themeVars(colors) })); } catch { /* ignore */ }
      if (!p) applyColors(colors);
    }).catch(() => undefined);
  }, []);
  if (!preview) return null;
  const stop = () => { try { localStorage.removeItem(THEME_PREVIEW); } catch { /* ignore */ } location.reload(); };
  return (
    <div role="status" style={{ position: 'fixed', left: 12, bottom: 12, zIndex: 200, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', maxWidth: 'calc(100vw - 24px)', padding: '10px 14px', borderRadius: 12, background: '#111827', color: '#fff', fontSize: '0.9rem', boxShadow: '0 10px 30px rgba(0,0,0,0.3)' }}>
      <span>Previewing theme: <strong>{preview}</strong> (only you see this)</span>
      <Link href="/admin/settings#theme" style={{ color: '#9cc3ff' }}>Back to settings</Link>
      <button onClick={stop} style={{ background: '#fff', color: '#111827', border: 0, borderRadius: 8, padding: '6px 10px', cursor: 'pointer', font: 'inherit' }}>Stop preview</button>
    </div>
  );
}
