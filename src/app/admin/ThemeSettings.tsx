'use client';

import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/staff';
import { THEME_CACHE, THEME_PREVIEW, loadSavedTheme } from '@/components/ThemeApplier';
import { COLOR_KEYS, LOGO_BLUE, PRESETS, themeVars, type ThemeColors } from '../../../shared/theme';
import styles from './admin.module.css';

const LABELS: Record<keyof ThemeColors, string> = { background: 'Page background', cards: 'Cards and panels', text: 'Text', dark: 'Dark sections (top banner, footer)', blue: 'Main blue (buttons, links)' };

/** Settings → Website theme: try preset or custom colors on the real site, then use one for everyone. */
export function ThemeSettings({ uid }: { uid: string }) {
  const [saved, setSaved] = useState<{ colors: ThemeColors; preset: string } | null>(null);
  const [custom, setCustom] = useState<ThemeColors>(PRESETS[0].colors);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { loadSavedTheme().then((t) => { const s = t ?? { colors: PRESETS[0].colors, preset: 'paragon' }; setSaved(s); setCustom(s.colors); }).catch(() => undefined); }, []);

  function preview(name: string, colors: ThemeColors) {
    try { localStorage.setItem(THEME_PREVIEW, JSON.stringify({ name, colors, vars: themeVars(colors) })); } catch { /* ignore */ }
    window.location.href = '/'; // see it on the home page; a bar there leads back here
  }
  async function useForEveryone(preset: string, colors: ThemeColors) {
    if (!confirm('Use this theme on the website for everyone?')) return;
    setBusy(true); setMsg('');
    try {
      await setDoc(doc(firebase().db, 'settings', 'theme'), { preset, colors, updatedAt: serverTimestamp(), updatedBy: uid });
      try { localStorage.removeItem(THEME_PREVIEW); localStorage.setItem(THEME_CACHE, JSON.stringify({ vars: themeVars(colors) })); } catch { /* ignore */ }
      for (const [k, v] of Object.entries(themeVars(colors))) document.documentElement.style.setProperty(k, v);
      setSaved({ colors, preset }); setMsg('Saved. Visitors see the new colors on their next page.');
    } catch (e) { setMsg(friendlyAuthError(e)); } finally { setBusy(false); }
  }

  return (
    <section className={styles.panel} id="theme">
      <div className={styles.panelHead}><h2>Website theme</h2><span className="muted">{saved ? `In use: ${PRESETS.find((p) => p.id === saved.preset)?.name ?? 'Custom colors'}` : 'Loading…'}</span></div>
      <p className="muted" style={{ marginBottom: 14 }}>Tap <strong>Preview</strong> to see a theme on the real website (only you see it). When you like one, tap <strong>Use for everyone</strong>.</p>
      <div className={styles.themeGrid}>
        {PRESETS.map((p) => (
          <div key={p.id} className={styles.themeCard} data-on={saved?.preset === p.id || undefined}>
            <ThemeMini c={p.colors} />
            <div style={{ padding: '10px 12px 12px' }}>
              <strong>{p.name}</strong>{saved?.preset === p.id && <span className={styles.flag} style={{ marginLeft: 6 }}>In use</span>}
              <p className="muted" style={{ fontSize: '0.86rem' }}>{p.note}</p>
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <button className="btn" onClick={() => preview(p.name, p.colors)}>Preview</button>
                <button className="btn btn-primary" disabled={busy || saved?.preset === p.id} onClick={() => useForEveryone(p.id, p.colors)}>Use for everyone</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <h3 style={{ marginTop: 22 }}>Your own colors</h3>
      <div className={styles.themeCustom}>
        <div className={styles.formGrid}>
          {COLOR_KEYS.map((k) => (
            <div className="field" key={k}>
              <label htmlFor={`th-${k}`}>{LABELS[k]}</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input id={`th-${k}`} type="color" value={custom[k]} onChange={(e) => setCustom({ ...custom, [k]: e.target.value })} style={{ width: 56, height: 40, padding: 2 }} />
                <code>{custom[k]}</code>
                {k === 'blue' && custom.blue !== LOGO_BLUE && <button className="btn" style={{ minHeight: 34 }} onClick={() => setCustom({ ...custom, blue: LOGO_BLUE })}>Logo blue</button>}
              </div>
            </div>
          ))}
        </div>
        <ThemeMini c={custom} />
      </div>
      <div className={styles.row} style={{ marginTop: 12 }}>
        <button className="btn" onClick={() => preview('Custom colors', custom)}>Preview my colors</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => useForEveryone('custom', custom)}>Use my colors for everyone</button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </section>
  );
}

/** A tiny picture of the site in these colors: dark banner, page, a card and a blue button. */
function ThemeMini({ c }: { c: ThemeColors }) {
  return (
    <div aria-hidden="true" style={{ background: c.background, borderBottom: '1px solid rgba(0,0,0,0.06)', minWidth: 180 }}>
      <div style={{ background: c.dark, padding: '12px 12px 14px' }}>
        <div style={{ width: '55%', height: 8, borderRadius: 4, background: '#fff', opacity: 0.9 }} />
        <div style={{ width: 54, height: 14, borderRadius: 7, background: c.blue, marginTop: 8 }} />
      </div>
      <div style={{ padding: 12, display: 'grid', gap: 6 }}>
        <div style={{ width: '70%', height: 7, borderRadius: 4, background: c.text }} />
        <div style={{ background: c.cards, border: '1px solid rgba(0,0,0,0.08)', borderRadius: 6, padding: 8 }}>
          <div style={{ width: '80%', height: 5, borderRadius: 3, background: c.text, opacity: 0.5 }} />
          <div style={{ width: 40, height: 10, borderRadius: 5, background: c.blue, marginTop: 6 }} />
        </div>
      </div>
    </div>
  );
}
