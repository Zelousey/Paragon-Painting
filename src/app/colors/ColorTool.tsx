'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SW_FAMILIES, colorLabel, swColors, type SwColor, type SwFamily } from '@/content/swColors';
import { cleanSelection, findRoof, looksLikeRoof, lum, matchAll, matchConnected, previewOverlay, render, seedAt, softCopy } from './paint';
import { CATEGORIES, SCENE_TEXT, WATER, blockedName, detectScene, guessCategory, kindOf, type Scene } from './scene';
import { QuickEstimate } from './QuickEstimate';
import styles from './colors.module.css';

// "See it in a new color": everything happens in the browser. The photo is never uploaded.
// A small recognition model (run in a background thread) works out what's in the photo, so taps on
// the sky, trees, grass or ground are refused, and says whether it's a house, a deck or a room.
// One tap selects every matching part (all the shutters, all the trim…), cleaned up so peeling
// patches are covered and windows stay out. The area is then repainted like fresh paint.

type Area = { id: number; mask: Uint8Array; color: SwColor | null; history: Uint8Array[]; category: string | null };
type Seg = { labels: string[]; cls: Uint8Array; w: number; h: number };
type ModelState = { status: 'idle' | 'loading' | 'ready' | 'failed'; pct?: number };

const MAX_SIDE = 1400;
const MODEL_SIDE = 512;
const PREVIEW_STEP = 4; // hover preview works on a quarter-size copy so it stays instant

const SAMPLES = [
  { src: '/examples/exterior-painting/before.webp', label: 'House' },
  { src: '/projects/lakefront-deck/before-1.webp', label: 'Deck' },
  { src: '/projects/living-room-bay-nook/after-1.webp', label: 'Living room' },
];

function downscale(img: ImageData, step: number) {
  const w = Math.max(1, Math.floor(img.width / step)), h = Math.max(1, Math.floor(img.height / step));
  const out = new ImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = ((y * step) * img.width + x * step) * 4, q = (y * w + x) * 4;
    out.data[q] = img.data[k]; out.data[q + 1] = img.data[k + 1]; out.data[q + 2] = img.data[k + 2]; out.data[q + 3] = 255;
  }
  return out;
}

/** How many separate pieces a selection has (counted on a coarse grid, which is plenty for naming). */
function countPieces(mask: Uint8Array, w: number, h: number) {
  const step = 4, gw = Math.floor(w / step), gh = Math.floor(h / step);
  const g = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) g[y * gw + x] = mask[(y * step) * w + x * step];
  const seen = new Uint8Array(g.length), stack: number[] = [];
  let pieces = 0;
  for (let i = 0; i < g.length; i++) {
    if (!g[i] || seen[i]) continue;
    let size = 0;
    stack.push(i); seen[i] = 1;
    while (stack.length) {
      const p = stack.pop()!; size++;
      const x = p % gw;
      for (const q of [x > 0 ? p - 1 : -1, x < gw - 1 ? p + 1 : -1, p - gw, p + gw]) if (q >= 0 && q < g.length && g[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
    }
    if (size >= 6) pieces++;
  }
  return pieces;
}

/** Pixels a tap may not spread to: blocked ones, plus (when the tapped spot has a kind) every
 * pixel of another kind. */
function limitTo(blocked: Uint8Array | null, kinds: Uint8Array | null, at: number) {
  if (!blocked) return null;
  const k = kinds?.[at] ?? 0;
  if (!k || !kinds) return blocked;
  const off = blocked.slice();
  for (let p = 0; p < off.length; p++) if (kinds[p] !== k) off[p] = 1;
  return off;
}

export function ColorTool() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const orig = useRef<ImageData | null>(null);
  const soft = useRef<ImageData | null>(null);
  const small = useRef<ImageData | null>(null);
  const out = useRef<ImageData | null>(null);
  const blocked = useRef<Uint8Array | null>(null);
  const kinds = useRef<Uint8Array | null>(null);
  const roof = useRef<Uint8Array | null>(null);
  const kindsSmall = useRef<Uint8Array | null>(null);
  const blockedSmall = useRef<Uint8Array | null>(null);
  const seg = useRef<Seg | null>(null);
  const worker = useRef<Worker | null>(null);
  const job = useRef(0);
  const hoverTimer = useRef<number | null>(null);
  const nextId = useRef(1);
  const [loaded, setLoaded] = useState(false);
  const [areas, setAreas] = useState<Area[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [tol, setTol] = useState(18);
  const [only, setOnly] = useState(false);
  const [family, setFamily] = useState<SwFamily>('Whites');
  const [search, setSearch] = useState('');
  const [showOriginal, setShowOriginal] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState<ModelState>({ status: 'idle' });
  const [scene, setScene] = useState<Scene>('unknown');

  // Draw whenever the areas or the before/after toggle change.
  useEffect(() => {
    const cv = canvas.current, o = orig.current, ob = out.current;
    if (!cv || !o || !ob) return;
    const ctx = cv.getContext('2d')!;
    if (showOriginal) { ctx.putImageData(o, 0, 0); return; }
    render(o, areas, ob, active);
    ctx.putImageData(ob, 0, 0);
  }, [areas, showOriginal, active, loaded]);

  useEffect(() => () => worker.current?.terminate(), []);

  /** Starts recognition for the current photo. The tool already works while it runs. */
  function recognise(img: ImageData) {
    const id = ++job.current;
    seg.current = null; blocked.current = null; roof.current = null; kinds.current = null; kindsSmall.current = null; blockedSmall.current = null; setScene('unknown');
    if (typeof Worker === 'undefined') { setModel({ status: 'failed' }); return; }
    try {
      worker.current ??= new Worker(new URL('./segment.worker.ts', import.meta.url), { type: 'module' });
    } catch { setModel({ status: 'failed' }); return; }
    const scale = Math.min(1, MODEL_SIDE / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
    const full = document.createElement('canvas'); full.width = img.width; full.height = img.height;
    full.getContext('2d')!.putImageData(img, 0, 0);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const cx = c.getContext('2d')!;
    cx.drawImage(full, 0, 0, w, h);
    const data = cx.getImageData(0, 0, w, h).data;
    setModel({ status: 'loading' });
    worker.current.onmessage = (e: MessageEvent) => {
      const m = e.data;
      if (m.id !== job.current) return;
      if (m.type === 'progress') setModel({ status: 'loading', pct: m.pct });
      else if (m.type === 'error') setModel({ status: 'failed' });
      else if (m.type === 'done') applySegmentation({ labels: m.labels, cls: m.cls, w: m.width, h: m.height });
    };
    worker.current.onerror = () => { if (id === job.current) setModel({ status: 'failed' }); };
    worker.current.postMessage({ id, width: w, height: h, data });
  }

  function applySegmentation(s: Seg) {
    const o = orig.current;
    if (!o) return;
    seg.current = s;
    const count = new Array(s.labels.length).fill(0);
    for (const c of s.cls) if (c !== 255) count[c]++;
    const share: Record<string, number> = {};
    s.labels.forEach((l, i) => { share[l] = (share[l] ?? 0) + count[i] / s.cls.length; });
    const sc = detectScene(share);
    const isBlocked = s.labels.map((l) => !!blockedName(l));
    const isWater = s.labels.map((l) => WATER.has(l));
    const kindIdx = s.labels.map((l) => kindOf(sc, l));
    const n = o.width * o.height, d = o.data;
    const b = new Uint8Array(n), kd = new Uint8Array(n);
    for (let y = 0; y < o.height; y++) {
      const sy = Math.min(s.h - 1, Math.floor((y * s.h) / o.height));
      for (let x = 0; x < o.width; x++) {
        const c = s.cls[sy * s.w + Math.min(s.w - 1, Math.floor((x * s.w) / o.width))];
        if (c === 255) continue;
        const p = y * o.width + x;
        kd[p] = kindIdx[c];
        if (isBlocked[c]) b[p] = 1;
        else if (isWater[c]) { const k = p * 4, l = lum(d[k], d[k + 1], d[k + 2]); if ((d[k + 2] - l) * (180 / (l + 20)) > 8 && l < 170) b[p] = 1; }
      }
    }
    // Roofs: the model has no roof label, so find the roof by its colour below the building's top edge.
    const rf = sc !== 'room' ? findRoof(soft.current ?? o, kd, 1) : null;
    if (rf) for (let p = 0; p < n; p++) if (rf[p]) b[p] = 1;
    roof.current = rf;
    blocked.current = b; kinds.current = kd;
    const sw = Math.floor(o.width / PREVIEW_STEP), sh = Math.floor(o.height / PREVIEW_STEP);
    const bs = new Uint8Array(sw * sh), ks = new Uint8Array(sw * sh);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const q = (y * PREVIEW_STEP) * o.width + x * PREVIEW_STEP; bs[y * sw + x] = b[q]; ks[y * sw + x] = kd[q]; }
    blockedSmall.current = bs; kindsSmall.current = ks;
    setScene(sc);
    setModel({ status: 'ready' });
    // Taps made before recognition finished may include sky or lawn: take those pixels back out.
    setAreas((list) => list.map((a) => {
      if (!a.mask.some((v, p) => v && b[p])) return a;
      const mask = a.mask.slice();
      for (let p = 0; p < mask.length; p++) if (b[p]) mask[p] = 0;
      return { ...a, mask };
    }));
  }

  const labelAt = (x: number, y: number) => {
    const s = seg.current, o = orig.current;
    if (!s || !o) return null;
    const c = s.cls[Math.min(s.h - 1, Math.floor((y * s.h) / o.height)) * s.w + Math.min(s.w - 1, Math.floor((x * s.w) / o.width))];
    return c === 255 ? null : s.labels[c];
  };

  async function load(source: Blob | string) {
    setError(''); setNotice(''); setBusy(true);
    try {
      let bmp: ImageBitmap;
      if (typeof source === 'string') {
        const res = await fetch(source);
        bmp = await createImageBitmap(await res.blob());
      } else {
        bmp = await createImageBitmap(source, { imageOrientation: 'from-image' });
      }
      const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
      const cv = canvas.current!;
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(bmp, 0, 0, w, h);
      bmp.close();
      orig.current = ctx.getImageData(0, 0, w, h);
      soft.current = softCopy(orig.current);
      small.current = downscale(soft.current, PREVIEW_STEP);
      out.current = ctx.createImageData(w, h);
      const ov = overlay.current;
      if (ov) { ov.width = small.current.width; ov.height = small.current.height; ov.getContext('2d')!.clearRect(0, 0, ov.width, ov.height); }
      const first: Area = { id: nextId.current++, mask: new Uint8Array(w * h), color: null, history: [], category: null };
      setAreas([first]); setActive(first.id); setLoaded(true);
      recognise(orig.current);
    } catch {
      setError('That photo couldn’t be opened. Try a JPEG or PNG (on iPhone: Settings → Camera → Formats → Most Compatible).');
    } finally { setBusy(false); }
  }

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const cv = canvas.current!;
    const r = cv.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * cv.width), y = Math.floor(((e.clientY - r.top) / r.height) * cv.height);
    return x < 0 || y < 0 || x >= cv.width || y >= cv.height ? null : { x, y };
  }

  function tap(e: React.PointerEvent<HTMLCanvasElement>) {
    const o = orig.current, sf = soft.current;
    if (!o || !sf || active === null) return;
    const pt = point(e);
    if (!pt) return;
    clearPreview();
    if (model.status === 'loading' || model.status === 'idle') {
      setNotice('One moment: we’re still recognizing your photo so we know what can be painted. It only takes a few seconds.');
      return;
    }
    const b = blocked.current;
    if (b && roof.current?.[pt.y * o.width + pt.x]) {
      setNotice('That looks like the roof. We don’t paint roofs: tap the siding, trim, shutters or a door instead.');
      return;
    }
    if (b && b[pt.y * o.width + pt.x]) {
      setNotice(`That looks like ${blockedName(labelAt(pt.x, pt.y) ?? '') ?? (WATER.has(labelAt(pt.x, pt.y) ?? '') ? 'water' : 'something we don’t paint')}. Tap a wall, siding, trim, a door or the deck instead.`);
      return;
    }
    const seed = seedAt(sf, pt.x, pt.y);
    const n = o.width * o.height;
    if (b && scene !== 'room' && (kinds.current?.[seed.y * o.width + seed.x] ?? 0) <= 1 && looksLikeRoof(matchConnected(sf, seed, tol, null), b, o)) {
      setNotice('That looks like the roof. We don’t paint roofs: tap the siding, trim, shutters or a door instead.');
      return;
    }
    setNotice('');
    const off = limitTo(b, kinds.current, seed.y * o.width + seed.x);
    // Without recognition, "every matching part" could reach the sky or the lawn, so stay connected.
    const raw = off && !only ? matchAll(sf, seed, tol, off) : matchConnected(sf, seed, tol, off);
    const picked = cleanSelection(raw, o.width, o.height, {
      tap: seed.y * o.width + seed.x, only: only || !off, minArea: Math.round(n * 0.0004), holeMax: Math.round(n * 0.004), blocked: off,
    });
    // Facts for naming the area: how big, how light, how colourful, how many separate pieces.
    let cnt = 0, lsum = 0, csum = 0;
    for (let p = 0; p < n; p++) if (picked[p]) { const k = p * 4; const l = lum(o.data[k], o.data[k + 1], o.data[k + 2]); cnt++; lsum += l; csum += Math.abs(o.data[k + 2] - l) + Math.abs(o.data[k] - l); }
    if (!cnt) return;
    let open = n;
    if (b) for (let p = 0; p < n; p++) open -= b[p];
    const guess = seg.current
      ? guessCategory(scene, labelAt(pt.x, pt.y), { share: cnt / Math.max(1, open), meanLum: lsum / cnt, chroma: csum / cnt / 2, pieces: countPieces(picked, o.width, o.height) })
      : null;
    setAreas((list) => list.map((a) => {
      if (a.id !== active) return a;
      const mask = a.mask.slice();
      for (let p = 0; p < n; p++) if (picked[p]) mask[p] = 1;
      return { ...a, mask, category: a.category ?? guess, history: [...a.history, a.mask].slice(-15) };
    }));
  }

  function clearPreview() {
    if (hoverTimer.current) { window.clearTimeout(hoverTimer.current); hoverTimer.current = null; }
    const ov = overlay.current;
    ov?.getContext('2d')!.clearRect(0, 0, ov.width, ov.height);
  }

  /** Desktop only: hovering shows what a click would select. */
  function hover(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.pointerType !== 'mouse' || !small.current || !overlay.current || model.status === 'loading') return;
    const pt = point(e);
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    if (!pt) { clearPreview(); return; }
    hoverTimer.current = window.setTimeout(() => {
      const sm = small.current!, ov = overlay.current!;
      const x = Math.min(sm.width - 1, Math.floor(pt.x / PREVIEW_STEP)), y = Math.min(sm.height - 1, Math.floor(pt.y / PREVIEW_STEP));
      const bs = blockedSmall.current;
      const ctx = ov.getContext('2d')!;
      if (bs && bs[y * sm.width + x]) { ctx.clearRect(0, 0, ov.width, ov.height); return; }
      const seed = seedAt(sm, x, y);
      const off = limitTo(bs, kindsSmall.current, seed.y * sm.width + seed.x);
      const raw = off && !only ? matchAll(sm, seed, tol, off) : matchConnected(sm, seed, tol, off);
      const img = ctx.createImageData(sm.width, sm.height);
      previewOverlay(raw, img);
      ctx.putImageData(img, 0, 0);
    }, 90);
  }

  const current = areas.find((a) => a.id === active);
  const setColor = (col: SwColor) => setAreas((list) => list.map((a) => (a.id === active ? { ...a, color: col } : a)));
  const setCategory = (c: string) => setAreas((list) => list.map((a) => (a.id === active ? { ...a, category: c } : a)));
  const newArea = () => {
    if (!orig.current) return;
    const a: Area = { id: nextId.current++, mask: new Uint8Array(orig.current.width * orig.current.height), color: null, history: [], category: null };
    setAreas((l) => [...l, a]); setActive(a.id); setNotice('');
  };
  const clearArea = () => setAreas((l) => l.map((a) => (a.id === active ? { ...a, mask: new Uint8Array(a.mask.length), category: null, history: [...a.history, a.mask].slice(-15) } : a)));
  const undo = () => setAreas((l) => l.map((a) => (a.id === active && a.history.length ? { ...a, mask: a.history[a.history.length - 1], history: a.history.slice(0, -1) } : a)));
  const removeArea = (id: number) => {
    setAreas((l) => {
      const rest = l.filter((a) => a.id !== id);
      if (active === id) setActive(rest[rest.length - 1]?.id ?? null);
      return rest;
    });
  };
  function download() {
    canvas.current?.toBlob((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      const link = document.createElement('a');
      link.href = url; link.download = 'paragon-color-preview.jpg'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, 'image/jpeg', 0.9);
  }

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? swColors.filter((c) => `${c.code} ${c.name}`.toLowerCase().includes(q) || c.code.replace('SW ', '').includes(q)) : swColors.filter((c) => c.family === family);
  }, [search, family]);
  const chosen = areas.filter((a) => a.color && a.mask.some((v) => v)).map((a) => colorLabel(a.color!));
  const estimateHref = `/estimate${chosen.length ? `?color=${encodeURIComponent([...new Set(chosen)].join('; '))}` : ''}`;
  const hasSelection = !!current?.mask.some((v) => v);
  const areaName = (a: Area, i: number) => a.category ?? `Area ${i + 1}`;

  const status =
    model.status === 'loading' || model.status === 'idle' ? `Recognizing your photo${model.pct ? ` (${model.pct}%)` : ''}… Tapping starts in a moment.`
      : model.status === 'ready' ? SCENE_TEXT[scene]
        : model.status === 'failed' ? 'Tap the surface you want to change. (Automatic recognition isn’t available on this device, so each tap selects the piece you touch.)'
          : '';

  return (
    <div className={styles.tool}>
      <div className={styles.stage}>
        {!loaded && (
          <div className={styles.start}>
            <p className={styles.startH}>Start with a photo</p>
            <div className={styles.startBtns}>
              <label className="btn btn-primary">
                {busy ? 'Opening…' : 'Take or choose a photo'}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ''; }} />
              </label>
            </div>
            <p className="muted" style={{ fontSize: '0.9rem' }}>Or try one of ours:</p>
            <div className={styles.samples}>
              {SAMPLES.map((s) => (
                <button key={s.src} className={styles.sample} onClick={() => load(s.src)} disabled={busy}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.src.replace('.webp', '-sm.webp')} alt="" />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
            <p className="muted" style={{ fontSize: '0.85rem' }}>Your photo stays on your phone. Nothing is uploaded.</p>
          </div>
        )}
        <div className={styles.canvasWrap} hidden={!loaded}>
          <canvas ref={canvas} className={styles.canvas} onPointerDown={tap} onPointerMove={hover} onPointerLeave={clearPreview}
            aria-label="Your photo. Tap a wall, siding, deck or trim to select it." />
          <canvas ref={overlay} className={styles.overlay} aria-hidden="true" />
        </div>
        {loaded && status && <p className={styles.status} data-state={model.status} aria-live="polite">{status}</p>}
        {notice && <p className={styles.notice} role="status">{notice}</p>}
        {error && <p className={styles.err} role="alert">{error}</p>}
      </div>

      {loaded && (
        <div className={styles.panel}>
          <ol className={styles.steps}>
            <li className={hasSelection ? styles.done : ''}><strong>Tap</strong> what you want to change. One tap picks every matching part, like all the shutters or all the trim. Part in bright sun or deep shade left out? Tap it too. Too much? <strong>Undo last tap</strong>, or choose “Only the piece I tap”.</li>
            <li className={current?.color ? styles.done : ''}><strong>Pick a color</strong> below.</li>
            <li><strong>Another surface?</strong> Add an area (for example trim or the door) and give it its own color.</li>
          </ol>

          <div className={styles.modes} role="group" aria-label="What a tap selects">
            <button aria-pressed={!only} onClick={() => setOnly(false)}>Every matching part</button>
            <button aria-pressed={only} onClick={() => setOnly(true)}>Only the piece I tap</button>
          </div>

          <div className="field">
            <label htmlFor="tol">How much to select with each tap: {tol < 13 ? 'less' : tol > 26 ? 'more' : 'normal'}</label>
            <input id="tol" type="range" min={6} max={45} value={tol} onChange={(e) => setTol(Number(e.target.value))} />
          </div>

          <div className={styles.areas}>
            {areas.map((a, i) => (
              <span key={a.id} className={styles.area} data-active={a.id === active || undefined}>
                <button onClick={() => setActive(a.id)}>
                  <span className={styles.dot} style={{ background: a.color?.hex ?? 'transparent' }} />
                  {areaName(a, i)}{a.color ? `: ${a.color.name}` : ''}
                </button>
                {areas.length > 1 && <button className={styles.x} aria-label={`Remove ${areaName(a, i)}`} onClick={() => removeArea(a.id)}>×</button>}
              </span>
            ))}
            <button className="btn" onClick={newArea}>+ Add area</button>
            <button className="btn" onClick={undo} disabled={!current?.history.length}>Undo last tap</button>
            <button className="btn" onClick={clearArea} disabled={!hasSelection}>Clear this area</button>
          </div>

          {hasSelection && (
            <div className={styles.cats} role="group" aria-label="What this area is">
              <span className="muted">This area is:</span>
              {CATEGORIES[scene].map((c) => <button key={c} aria-pressed={current?.category === c} onClick={() => setCategory(c)}>{c}</button>)}
            </div>
          )}

          <div className={styles.pickerHead}>
            <div className={styles.fams} role="tablist" aria-label="Color families">
              {SW_FAMILIES.map((f) => <button key={f} role="tab" aria-selected={!search && f === family} onClick={() => { setFamily(f); setSearch(''); }}>{f}</button>)}
            </div>
            <input className={styles.search} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or number" aria-label="Search Sherwin-Williams colors" />
          </div>
          <ul className={styles.swatches}>
            {list.map((col) => (
              <li key={col.code}>
                <button className={styles.swatch} aria-pressed={current?.color?.code === col.code} onClick={() => setColor(col)} title={colorLabel(col)}>
                  <span className={styles.chip} style={{ background: col.hex }} />
                  <span className={styles.name}>{col.name}</span>
                  <span className={styles.code}>{col.code}</span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="muted">No match in our list. Try another name or number.</li>}
          </ul>

          {chosen.length > 0 && (
            <QuickEstimate scene={scene} colors={chosen}
              categories={areas.filter((a) => a.color && a.category && a.mask.some((v) => v)).map((a) => a.category!)} />
          )}

          <div className={styles.actions}>
            <button className="btn" onPointerDown={() => setShowOriginal(true)} onPointerUp={() => setShowOriginal(false)} onPointerLeave={() => setShowOriginal(false)} onKeyDown={(e) => e.key === ' ' && setShowOriginal(true)} onKeyUp={() => setShowOriginal(false)}>
              Hold to see the original
            </button>
            <button className="btn" onClick={download} disabled={!chosen.length}>Save picture</button>
            <label className="btn">
              New photo
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ''; }} />
            </label>
            <Link className="btn btn-primary" href={estimateHref}>{chosen.length ? 'Use this color in my estimate' : 'Get an estimate'}</Link>
          </div>
          <p className={styles.fine}>
            Colors on screens are only close to the real paint: look at a physical Sherwin-Williams color chip in your own light before deciding.
            Sherwin-Williams and its color names are trademarks of The Sherwin-Williams Company. Paragon Painting is not affiliated with Sherwin-Williams.
            Photo recognition runs on your device and can make mistakes.
          </p>
        </div>
      )}
    </div>
  );
}
