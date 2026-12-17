'use client';

import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { THEME_CACHE, THEME_PREVIEW, cacheOf, loadSavedTheme } from '@/components/ThemeApplier';
import { COLOR_KEYS, LOGO_BLUE, PRESETS, STYLES, contrast, type Theme, type ThemeColors } from '../../../shared/theme';
import styles from './admin.module.css';

const LABELS: Record<keyof ThemeColors, string> = { background: 'Page background', cards: 'Cards and panels', text: 'Text', dark: 'Dark sections (top banner, footer)', blue: 'Main blue (buttons, links)' };

/** Settings → Website theme: try a whole look on the real site, then use it for everyone. */
export function ThemeSettings({ uid }: { uid: string }) {
  const [saved, setSaved] = useState<{ theme: Theme; preset: string } | null>(null);
  const [custom, setCustom] = useState<Theme>(PRESETS[0].theme);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { loadSavedTheme().then((t) => { const s = t ?? { theme: PRESETS[0].theme, preset: 'paragon' }; setSaved(s); setCustom(s.theme); }).catch(() => undefined); }, []);

  function preview(name: string, theme: Theme) {
    try { localStorage.setItem(THEME_PREVIEW, JSON.stringify({ name, theme, ...JSON.parse(cacheOf(theme)) })); } catch { /* ignore */ }
    window.location.href = '/'; // see it on the home page; a bar there switches themes or leads back here
  }
  async function useForEveryone(preset: string, theme: Theme) {
    if (!confirm('Use this theme on the website for everyone?')) return;
    setBusy(true); setMsg('');
    try {
      await setDoc(doc(firebase().db, 'settings', 'theme'), { preset, colors: theme.colors, mode: theme.mode, style: theme.style, updatedAt: serverTimestamp(), updatedBy: uid });
      try { localStorage.removeItem(THEME_PREVIEW); localStorage.setItem(THEME_CACHE, cacheOf(theme)); } catch { /* ignore */ }
      setSaved({ theme, preset }); setMsg('Saved. Visitors see it on their next page.');
    } catch (e) { setMsg(friendlyAuthError(e)); } finally { setBusy(false); }
  }
  const lowContrast = contrast(custom.colors.text, custom.colors.background) < 4.5 || contrast(custom.colors.text, custom.colors.cards) < 4.5;

  return (
    <section className={styles.panel} id="theme">
      <div className={styles.panelHead}><h2>Website theme</h2><span className="muted">{saved ? `In use: ${PRESETS.find((p) => p.id === saved.preset)?.name ?? 'Your own'}` : 'Loading…'}</span></div>
      <p className="muted" style={{ marginBottom: 14 }}>Each theme changes the colors, light or dark mode, and the look: corners, spacing, shadows, header and headings. Tap <strong>Preview</strong> to see it on the real website (only you see it), then <strong>Use for everyone</strong>. The staff dashboard keeps its usual look.</p>
      <div className={styles.themeGrid}>
        {PRESETS.map((p) => (
          <div key={p.id} className={styles.themeCard} data-on={saved?.preset === p.id || undefined}>
            <ThemeMini t={p.theme} />
            <div style={{ padding: '10px 12px 12px' }}>
              <strong>{p.name}</strong>{saved?.preset === p.id && <span className={styles.flag} style={{ marginLeft: 6 }}>In use</span>}
              <p className="muted" style={{ fontSize: '0.86rem' }}>{p.note} · {p.theme.mode === 'dark' ? 'Dark' : 'Light'}, {STYLES.find((s) => s.id === p.theme.style)?.name}</p>
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <button className="btn" onClick={() => preview(p.name, p.theme)}>Preview</button>
                <button className="btn btn-primary" disabled={busy || saved?.preset === p.id} onClick={() => useForEveryone(p.id, p.theme)}>Use for everyone</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <h3 style={{ marginTop: 22 }}>Make your own</h3>
      <div className={styles.themeCustom}>
        <div className="stack" style={{ '--gap': '14px' } as React.CSSProperties}>
          <div className={styles.row}>
            <div className="field"><span style={{ fontWeight: 600 }}>Mode</span>
              <div role="group" aria-label="Mode" style={{ display: 'flex', gap: 8 }}>
                {(['light', 'dark'] as const).map((m) => <button key={m} className={`btn ${custom.mode === m ? 'btn-primary' : ''}`} aria-pressed={custom.mode === m} onClick={() => setCustom({ ...custom, mode: m, colors: m === 'dark' && custom.mode !== 'dark' ? PRESETS.find((x) => x.id === 'dark')!.theme.colors : m === 'light' && custom.mode !== 'light' ? PRESETS[0].theme.colors : custom.colors })}>{m === 'light' ? 'Light' : 'Dark'}</button>)}
              </div>
            </div>
            <div className="field"><label htmlFor="th-style">Style</label>
              <select id="th-style" value={custom.style} onChange={(e) => setCustom({ ...custom, style: e.target.value as Theme['style'] })}>
                {STYLES.map((s) => <option key={s.id} value={s.id}>{s.name}: {s.note}</option>)}
              </select>
            </div>
          </div>
          <div className={styles.formGrid}>
            {COLOR_KEYS.map((k) => (
              <div className="field" key={k}>
                <label htmlFor={`th-${k}`}>{LABELS[k]}</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input id={`th-${k}`} type="color" value={custom.colors[k]} onChange={(e) => setCustom({ ...custom, colors: { ...custom.colors, [k]: e.target.value } })} style={{ width: 56, height: 40, padding: 2 }} />
                  <code>{custom.colors[k]}</code>
                  {k === 'blue' && custom.colors.blue !== LOGO_BLUE && <button className="btn" style={{ minHeight: 34 }} onClick={() => setCustom({ ...custom, colors: { ...custom.colors, blue: LOGO_BLUE } })}>Logo blue</button>}
                </div>
              </div>
            ))}
          </div>
          {lowContrast && <p role="alert" style={{ color: 'var(--danger)', fontWeight: 600 }}>The text color is hard to read on this background. Pick a darker (or, in dark mode, lighter) text color.</p>}
        </div>
        <ThemeMini t={custom} />
      </div>
      <div className={styles.row} style={{ marginTop: 12 }}>
        <button className="btn" onClick={() => preview('Your own', custom)}>Preview mine</button>
        <button className="btn btn-primary" disabled={busy || lowContrast} onClick={() => useForEveryone('custom', custom)}>Use mine for everyone</button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </section>
  );
}

/** A tiny picture of the site in this theme: header, dark banner, page, a card and a button. */
function ThemeMini({ t }: { t: Theme }) {
  const c = t.colors;
  const r = t.style === 'crisp' ? 0 : t.style === 'warm' ? 10 : t.style === 'bold' ? 3 : 6;
  const btnR = t.style === 'crisp' ? 0 : t.style === 'warm' ? 6 : 999;
  const header = t.style === 'bold' ? c.dark : t.mode === 'dark' ? c.cards : '#ffffff';
  return (
    <div aria-hidden="true" style={{ background: c.background, borderBottom: '1px solid rgba(0,0,0,0.08)', minWidth: 180 }}>
      <div style={{ background: header, padding: '7px 10px', display: 'flex', justifyContent: 'space-between', borderBottom: `1px solid ${t.mode === 'dark' ? '#2a2f37' : 'rgba(0,0,0,0.08)'}` }}>
        <div style={{ width: 36, height: 8, borderRadius: 2, background: c.blue }} />
        <div style={{ width: 50, height: 6, borderRadius: 3, background: t.style === 'bold' || t.mode === 'dark' ? '#fff' : c.text, opacity: 0.5, marginTop: 1 }} />
      </div>
      <div style={{ background: c.dark, padding: '12px 12px 14px' }}>
        <div style={{ width: '55%', height: t.style === 'bold' ? 10 : 8, borderRadius: 4, background: '#fff', opacity: 0.92 }} />
        <div style={{ width: 54, height: 14, borderRadius: btnR, background: c.blue, marginTop: 8 }} />
      </div>
      <div style={{ padding: t.style === 'crisp' ? 16 : 12, display: 'grid', gap: 6 }}>
        <div style={{ width: '70%', height: 7, borderRadius: 4, background: c.text }} />
        <div style={{ background: c.cards, border: `1px solid ${t.mode === 'dark' ? '#2a2f37' : 'rgba(0,0,0,0.09)'}`, borderRadius: r, padding: 8, boxShadow: t.style === 'crisp' ? 'none' : '0 3px 8px rgba(0,0,0,0.08)' }}>
          <div style={{ width: '80%', height: 5, borderRadius: 3, background: c.text, opacity: 0.55 }} />
          <div style={{ width: 40, height: 10, borderRadius: btnR, background: c.blue, marginTop: 6 }} />
        </div>
      </div>
    </div>
  );
}
