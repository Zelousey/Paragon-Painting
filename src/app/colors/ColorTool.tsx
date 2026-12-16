'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firebase, firebaseConfigured } from '@/lib/firebase';
import { usePortal } from '@/lib/portal';
import { mainPhone } from '@/content/site';
import { BeforeAfter } from '@/components/BeforeAfter';
import { SW_FAMILIES, colorLabel, swColors, type SwColor, type SwFamily } from '@/content/swColors';
import { MAKEOVER_PARTS, mergeMakeover, type MakeoverScene, type MakeoverSettings } from '../../../shared/makeover';
import { QuickEstimate } from './QuickEstimate';
import styles from './colors.module.css';

// "See it in a new color" – AI makeover (owner, 2026-12-16: "click what colors you want and then it
// generates your photo with the colors and we can make it look nice").
// 1. A photo (theirs or a sample).  2. What to paint, and a colour for each (or a ready-made look).
// 3. "Show my new look": the makeoverPhoto function has Google's image model repaint the photo,
//    fresh and clean (no peeling showing through). Before/after slider, then the price.

const MAX_SIDE = 1280;

const SAMPLES: { src: string; label: string; scene: MakeoverScene }[] = [
  { src: '/examples/exterior-painting/before.webp', label: 'House', scene: 'house' },
  { src: '/projects/lakefront-deck/before-1.webp', label: 'Deck', scene: 'deck' },
  { src: '/projects/living-room-bay-nook/after-1.webp', label: 'Living room', scene: 'room' },
];

const SCENES: { id: MakeoverScene; label: string }[] = [
  { id: 'house', label: 'House outside' },
  { id: 'deck', label: 'Deck or porch' },
  { id: 'room', label: 'Room inside' },
];

// The colours most people start with, shown first.
const POPULAR = ['SW 7005', 'SW 7008', 'SW 7029', 'SW 7015', 'SW 7036', 'SW 6204', 'SW 6244', 'SW 7069', 'SW 6258', 'SW 2802', 'SW 7587', 'SW 9130']
  .map((code) => swColors.find((c) => c.code === code)).filter((c): c is SwColor => !!c);
const sw = (code: string) => swColors.find((c) => c.code === code) ?? null;

// One-tap looks: a colour for every part.
type Look = { name: string; colors: Record<string, string> };
const LOOKS: Record<MakeoverScene, Look[]> = {
  house: [
    { name: 'Navy colonial', colors: { Siding: 'SW 6244', Trim: 'SW 7005', Shutters: 'SW 6258', Doors: 'SW 2802' } },
    { name: 'Classic white', colors: { Siding: 'SW 7008', Trim: 'SW 7006', Shutters: 'SW 6258', Doors: 'SW 2802' } },
    { name: 'Modern gray', colors: { Siding: 'SW 7029', Trim: 'SW 7005', Shutters: 'SW 7069', Doors: 'SW 7069' } },
    { name: 'Coastal blue', colors: { Siding: 'SW 6204', Trim: 'SW 7005', Shutters: 'SW 6244', Doors: 'SW 6244' } },
    { name: 'Bold charcoal', colors: { Siding: 'SW 7069', Trim: 'SW 7005', Shutters: 'SW 6258', Doors: 'SW 7587' } },
  ],
  deck: [
    { name: 'Gray deck, white rails', colors: { 'Deck floor': 'SW 7029', Railings: 'SW 7005', Posts: 'SW 7005' } },
    { name: 'Navy deck, white rails', colors: { 'Deck floor': 'SW 6244', Railings: 'SW 7005', Posts: 'SW 7005' } },
    { name: 'Charcoal deck', colors: { 'Deck floor': 'SW 7069', Railings: 'SW 7006', Posts: 'SW 7069' } },
  ],
  room: [
    { name: 'Soft gray', colors: { Walls: 'SW 7029', Ceiling: 'SW 7006', Trim: 'SW 7005' } },
    { name: 'Warm white', colors: { Walls: 'SW 7008', Ceiling: 'SW 7006', Trim: 'SW 7005' } },
    { name: 'Sea salt', colors: { Walls: 'SW 6204', Ceiling: 'SW 7006', Trim: 'SW 7005' } },
  ],
};

type Photo = { url: string; base64: string; mime: 'image/jpeg'; w: number; h: number };

/** Opens the photo (turned the right way up) and shrinks it to at most 1280 px as a JPEG. */
async function preparePhoto(source: Blob | string): Promise<Photo> {
  const blob = typeof source === 'string' ? await (await fetch(source)).blob() : source;
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const url = c.toDataURL('image/jpeg', 0.88);
  return { url, base64: url.split(',')[1], mime: 'image/jpeg', w, h };
}

// Signing in opens an emailed link, often in a new tab: keep the photo and colours so nothing is lost.
const DRAFT = 'paragon.makeoverDraft';
const SESSION = 'paragon.colorSession';
type Draft = { photo: Photo; scene: MakeoverScene; picks: Record<string, string | null> };
const saveDraft = (d: Draft) => { try { localStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* full or private mode */ } };
const loadDraft = (): Draft | null => { try { const v = localStorage.getItem(DRAFT); return v ? (JSON.parse(v) as Draft) : null; } catch { return null; } };
const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch { /* ignore */ } };

export function ColorTool() {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [scene, setScene] = useState<MakeoverScene>('house');
  const [picks, setPicks] = useState<Record<string, SwColor | null>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [lookName, setLookName] = useState('');
  const [family, setFamily] = useState<SwFamily | 'Popular'>('Popular');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState('');
  const resultRef = useRef<HTMLDivElement>(null);
  const [portal] = usePortal();
  // Colour-tool sign-in by emailed code (2026-12-16): a session token kept in this browser.
  const [session, setSession] = useState<{ token: string; email: string } | null>(null);
  useEffect(() => { try { const v = localStorage.getItem(SESSION); if (v) setSession(JSON.parse(v)); } catch { /* ignore */ } }, []);
  const staffUser = portal.status === 'staff';
  const signedIn = staffUser || portal.status === 'ready' || !!session;
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [left, setLeft] = useState<number | null>(null);
  const [showCta, setShowCta] = useState(false);
  const [askSignIn, setAskSignIn] = useState(false);
  const [email, setEmail] = useState('');
  const [settings, setSettings] = useState<MakeoverSettings | null>(null);
  const [used, setUsed] = useState(0);
  const restoring = useRef(false);

  // Bring back the photo and colours chosen before signing in.
  useEffect(() => {
    const d = loadDraft();
    if (!d?.photo?.url) return;
    restoring.current = true;
    setPhoto(d.photo); setScene(d.scene);
    setPicks(Object.fromEntries(Object.entries(d.picks).map(([k, v]) => [k, v ? sw(v) : null])));
    setLookName('');
  }, []);

  // The owner's settings (free looks per account, on/off) and this account's usage.
  useEffect(() => {
    if (!firebaseConfigured) return;
    getDoc(doc(firebase().db, 'settings/makeover')).then((d) => setSettings(mergeMakeover(d.data()))).catch(() => setSettings(mergeMakeover(null)));
  }, []);
  useEffect(() => {
    if (portal.status !== 'ready') return;
    return onSnapshot(doc(firebase().db, `makeoverUsage/${portal.uid}`), (d) => setUsed((d.get('total') as number) ?? 0), () => undefined);
  }, [portal]);
  useEffect(() => { if (signedIn) setAskSignIn(false); }, [signedIn]);

  // Starting colours: the first look, so "Show my new look" works straight away.
  useEffect(() => {
    if (restoring.current) { restoring.current = false; return; }
    applyLook(LOOKS[scene][0]); setEditing(null);
  }, [scene]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!working) return;
    setSeconds(0);
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [working]);

  function applyLook(look: Look) {
    setLookName(look.name);
    setPicks(Object.fromEntries(MAKEOVER_PARTS[scene].map((p) => [p.id, look.colors[p.id] ? sw(look.colors[p.id]) : null])));
  }

  async function open(source: Blob | string, s?: MakeoverScene) {
    setError(''); setBusy(true); setResult(null);
    try {
      setPhoto(await preparePhoto(source));
      if (s) setScene(s);
    } catch {
      setError('That photo couldn’t be opened. Try a JPEG or PNG (on iPhone: Settings → Camera → Formats → Most Compatible).');
    } finally { setBusy(false); }
  }

  const chosen = MAKEOVER_PARTS[scene].filter((p) => picks[p.id]);
  async function makeover() {
    if (!photo || !chosen.length) return;
    if (!signedIn) {
      // Email code first (it limits free looks per person and stops automated use).
      saveDraft({ photo, scene, picks: Object.fromEntries(Object.entries(picks).map(([k, v]) => [k, v?.code ?? null])) });
      setAskSignIn(true);
      return;
    }
    await paint(session?.token);
  }

  async function paint(token?: string) {
    if (!photo || !chosen.length) return;
    setError(''); setWorking(true); setResult(null);
    try {
      const { functions } = firebase();
      const call = httpsCallable<unknown, { image: string; mime: string; left: number | null }>(functions, 'makeoverPhoto', { timeout: 120000 });
      const res = await call({
        scene, image: photo.base64, mime: photo.mime, ...(token && !staffUser ? { session: token } : {}),
        choices: chosen.map((p) => ({ part: p.id, code: picks[p.id]!.code, name: picks[p.id]!.name, hex: picks[p.id]!.hex })),
      });
      setResult(`data:${res.data.mime};base64,${res.data.image}`);
      setLeft(res.data.left ?? null);
      clearDraft();
      setTimeout(() => setShowCta(true), 1800); // then invite them to get the real price
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) {
      const msg = ((e as { message?: string }).message ?? '').replace(/\s*\[\d{3}\]$/, '');
      if ((e as { code?: string }).code === 'functions/unauthenticated') { // session expired: ask again
        try { localStorage.removeItem(SESSION); } catch { /* ignore */ }
        setSession(null); setAskSignIn(true);
      }
      setError(msg && !/internal/i.test(msg) ? msg : `Something went wrong making your new look. Please try again, or call us at ${mainPhone.display}.`);
    } finally { setWorking(false); }
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Please enter your email address.'); return; }
    setError(''); setBusy(true);
    try {
      await httpsCallable(firebase().functions, 'sendSignInCode')({ email: email.trim().toLowerCase() });
      setCodeSent(true); setCode('');
    } catch (er) {
      const m = ((er as { message?: string }).message ?? '').replace(/\s*\[\d{3}\]$/, '');
      setError(m && !/internal/i.test(m) ? m : `We couldn’t send the code just now. Please try again, or call us at ${mainPhone.display}.`);
    } finally { setBusy(false); }
  }

  async function checkCode(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const r = await httpsCallable<unknown, { token: string; email: string }>(firebase().functions, 'verifySignInCode')({ email: email.trim().toLowerCase(), code });
      const s2 = { token: r.data.token, email: r.data.email };
      try { localStorage.setItem(SESSION, JSON.stringify(s2)); } catch { /* private mode: works for this visit */ }
      setSession(s2); setAskSignIn(false); setCodeSent(false);
      await paint(s2.token); // straight on to their new look
    } catch (er) {
      const m = ((er as { message?: string }).message ?? '').replace(/\s*\[\d{3}\]$/, '');
      setError(m && !/internal/i.test(m) ? m : 'That didn’t work. Please try again.');
    } finally { setBusy(false); }
  }

  function download() {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result; a.download = 'paragon-new-look.png'; a.click();
  }

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) return swColors.filter((c) => `${c.code} ${c.name}`.toLowerCase().includes(q) || c.code.replace('SW ', '').includes(q));
    return family === 'Popular' ? POPULAR : swColors.filter((c) => c.family === family);
  }, [search, family]);
  const labels = chosen.map((p) => `${p.label}: ${colorLabel(picks[p.id]!)}`);
  const estimateHref = `/estimate?color=${encodeURIComponent(chosen.map((p) => colorLabel(picks[p.id]!)).join('; '))}`;
  const fullEstimateHref = `/estimate?${new URLSearchParams({ type: scene === 'room' ? 'interior' : 'exterior', color: chosen.map((p) => `${p.label}: ${colorLabel(picks[p.id]!)}`).join('; '), src: 'color-tool' })}`;

  if (!photo) {
    return (
      <div className={styles.start}>
        <p className={styles.startH}>Start with a photo</p>
        <p className="muted">A straight-on photo in daylight works best: the whole house, deck or wall in the picture.</p>
        <div className={styles.startBtns}>
          <label className="btn btn-primary">
            {busy ? 'Opening…' : 'Take or choose a photo'}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) open(f); e.target.value = ''; }} />
          </label>
        </div>
        <p className="muted" style={{ fontSize: '0.9rem' }}>Or try one of ours:</p>
        <div className={styles.samples}>
          {SAMPLES.map((s) => (
            <button key={s.src} className={styles.sample} onClick={() => open(s.src, s.scene)} disabled={busy}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.src.replace('.webp', '-sm.webp')} alt="" />
              <span>{s.label}</span>
            </button>
          ))}
        </div>
        {error && <p className={styles.err} role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className={styles.tool}>
      <div className={styles.stage}>
        {result ? (
          <div ref={resultRef}>
            <BeforeAfter before={photo.url} after={result} label="Your new look. Drag to compare." ratio={`${photo.w} / ${photo.h}`} />
          </div>
        ) : (
          <div className={styles.photoWrap} data-working={working || undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt="Your photo" className={styles.photo} />
            {working && (
              <div className={styles.painting} role="status" aria-live="polite">
                <span className={styles.spinner} aria-hidden="true" />
                <strong>Painting your {scene === 'room' ? 'room' : scene === 'deck' ? 'deck' : 'house'}…</strong>
                <span>{seconds < 25 ? 'Usually 10 to 20 seconds.' : 'Almost there…'}</span>
              </div>
            )}
          </div>
        )}
        <div className={styles.under}>
          {result && <button className="btn" onClick={download}>Save picture</button>}
          {result && <button className="btn" onClick={() => setResult(null)}>Try other colors</button>}
          <label className="btn">
            New photo
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) open(f); e.target.value = ''; }} />
          </label>
        </div>
        {error && <p className={styles.err} role="alert">{error}</p>}
      </div>

      <div className={styles.panel}>
        <section aria-labelledby="what-h">
          <p id="what-h" className={styles.smallH}>1. What’s in the photo?</p>
          <div className={styles.modes} role="group" aria-label="What's in the photo">
            {SCENES.map((s) => <button key={s.id} aria-pressed={scene === s.id} onClick={() => { setScene(s.id); setResult(null); }}>{s.label}</button>)}
          </div>
        </section>

        <section aria-labelledby="look-h">
          <p id="look-h" className={styles.smallH}>2. Pick a look, or your own colors</p>
          <div className={styles.looks}>
            {LOOKS[scene].map((look) => (
              <button key={look.name} aria-pressed={lookName === look.name} onClick={() => { applyLook(look); setEditing(null); }}>
                <span className={styles.lookDots} aria-hidden="true">
                  {Object.values(look.colors).map((c, i) => <span key={i} style={{ background: sw(c)?.hex }} />)}
                </span>
                {look.name}
              </button>
            ))}
          </div>
        </section>

        <section aria-label="What gets painted">
          <ul className={styles.parts}>
            {MAKEOVER_PARTS[scene].map((p) => {
              const c = picks[p.id];
              return (
                <li key={p.id} data-active={editing === p.id || undefined}>
                  <label className={styles.partOn}>
                    <input type="checkbox" checked={!!c} onChange={() => {
                      setLookName('');
                      if (c) { setPicks((x) => ({ ...x, [p.id]: null })); if (editing === p.id) setEditing(null); }
                      else setEditing(p.id);
                    }} aria-label={`Paint the ${p.label.toLowerCase()}`} />
                    <span className={styles.dot} style={{ background: c?.hex ?? 'transparent' }} />
                    <strong>{p.label}</strong>
                  </label>
                  <button className={styles.partColor} aria-expanded={editing === p.id} onClick={() => setEditing(editing === p.id ? null : p.id)}>
                    {c ? c.name : 'Choose color'} <span aria-hidden="true">{editing === p.id ? '▴' : '▾'}</span>
                  </button>
                  {editing === p.id && (
                    <div className={styles.palette}>
                      <div className={styles.fams} role="tablist" aria-label="Color families">
                        {(['Popular', ...SW_FAMILIES] as const).map((f) => <button key={f} role="tab" aria-selected={!search && f === family} onClick={() => { setFamily(f); setSearch(''); }}>{f}</button>)}
                      </div>
                      <ul className={styles.swatches}>
                        {list.map((col) => (
                          <li key={col.code}>
                            <button className={styles.swatch} aria-pressed={c?.code === col.code} title={colorLabel(col)}
                              onClick={() => { setPicks((x) => ({ ...x, [p.id]: col })); setLookName(''); setEditing(null); }}>
                              <span className={styles.chip} style={{ background: col.hex }} />
                              <span className={styles.name}>{col.name}</span>
                              <span className={styles.code}>{col.code}</span>
                            </button>
                          </li>
                        ))}
                        {list.length === 0 && <li className="muted">No match in our list. Try another name or number.</li>}
                      </ul>
                      <input className={styles.search} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a Sherwin-Williams name or number" aria-label="Search Sherwin-Williams colors" />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {askSignIn && !signedIn && (
          <section className={styles.signin} aria-labelledby="signin-h">
            {!codeSent ? (
              <>
                <p id="signin-h" className={styles.quickH}>Enter your email to see your new look</p>
                <p className="muted">We’ll email you a 6-digit code. No password. {settings ? `Each person gets ${settings.freePerAccount} free new looks.` : ''}</p>
                <form onSubmit={sendCode} className={styles.signinRow}>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-label="Your email" autoComplete="email" />
                  <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</button>
                </form>
              </>
            ) : (
              <>
                <p id="signin-h" className={styles.quickH}>Type the code we emailed you</p>
                <p className="muted">Sent to <strong>{email.trim().toLowerCase()}</strong>. Check your spam folder if it isn’t there in a minute.</p>
                <form onSubmit={checkCode} className={styles.signinRow}>
                  <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code" aria-label="6-digit code" className={styles.codeInput} />
                  <button className="btn btn-primary" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Check code'}</button>
                </form>
                <button className={styles.linkBtn2} onClick={() => { setCodeSent(false); setError(''); }}>Use a different email, or send a new code</button>
              </>
            )}
          </section>
        )}
        {staffUser && <p className="muted" style={{ fontSize: '0.9rem' }}>Signed in to the dashboard: no email code and no limits for you.</p>}
        {!staffUser && session && <p className="muted" style={{ fontSize: '0.9rem' }}>Signed in as {session.email}{left !== null ? ` · ${left} free new look${left === 1 ? '' : 's'} left` : ''}.</p>}
        {settings && !settings.enabled && <p className={styles.notice}>The new-look preview is switched off right now. Call us at {mainPhone.display} and we’ll happily talk colors.</p>}

        <button className={`btn btn-primary ${styles.go}`} onClick={makeover} disabled={working || !chosen.length || (settings ? !settings.enabled : false)}>
          {working ? 'Painting…' : result ? '3. Show it again with these colors' : '3. Show my new look'}
        </button>

        {result && chosen.length > 0 && (
          <>
            <p className="muted" style={{ fontSize: '0.9rem' }}>{labels.join(' · ')}</p>
            <QuickEstimate scene={scene} colors={chosen.map((p) => colorLabel(picks[p.id]!))} categories={chosen.map((p) => p.id)} />
          </>
        )}
        {!result && <Link className="btn" href={estimateHref}>Skip to a full estimate</Link>}

        {showCta && result && (
          <div className={styles.ctaBack} role="presentation" onClick={() => setShowCta(false)}>
            <div className={styles.cta} role="dialog" aria-modal="true" aria-labelledby="cta-h" onClick={(e) => e.stopPropagation()}>
              <p className={styles.ctaKicker}>Love your new look?</p>
              <h2 id="cta-h">Let’s make it real</h2>
              <p>Get your estimate in a couple of minutes: a few photos and details, and we’ll come back to you with a price. Your colors come with it.</p>
              <Link className="btn btn-primary" href={fullEstimateHref}>Get my estimate</Link>
              <button className="btn" onClick={() => setShowCta(false)}>Keep looking at colors</button>
            </div>
          </div>
        )}

        <p className={styles.fine}>
          Your new look is an AI-made preview to help you choose: the real result will look different in places. To make it,
          your photo is sent to Google’s image service; Paragon doesn’t keep it. Colors on screens are only close to the real
          paint: check a physical Sherwin-Williams color chip in your own light before deciding. Sherwin-Williams and its color
          names are trademarks of The Sherwin-Williams Company. Paragon Painting is not affiliated with Sherwin-Williams.
        </p>
      </div>
    </div>
  );
}
