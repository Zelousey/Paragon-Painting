'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SW_FAMILIES, colorLabel, swColors, type SwColor, type SwFamily } from '@/content/swColors';
import styles from './colors.module.css';

// "See it in a new color": everything happens in the browser. The photo is never uploaded.
// Tap a surface to select it (pixels connected to the tap that look like it: shadows on the same
// wall still count), pick a colour, and the area is repainted keeping the photo's light and shadow.

type Area = { id: number; mask: Uint8Array; color: SwColor | null; history: Uint8Array[] };
const MAX_SIDE = 1600;

const SAMPLES = [
  { src: '/examples/exterior-painting/before.webp', label: 'House' },
  { src: '/projects/lakefront-deck/before-1.webp', label: 'Deck' },
  { src: '/projects/living-room-bay-nook/after-1.webp', label: 'Living room' },
];

const hexToRgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

/** Pixels connected to (sx, sy) whose colour is close to the tapped colour (brightness counts less, so shadows join in). */
function floodSelect(img: ImageData, sx: number, sy: number, tol: number, into: Uint8Array) {
  const { width: w, height: h, data } = img;
  // A fingertip is not a pixel: start from the middle-brightness pixel of a small patch around the tap,
  // so a tap that lands on a shadow line between siding boards still picks the boards.
  const near: [number, number][] = [];
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
    const x = sx + dx, y = sy + dy;
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const k = (y * w + x) * 4;
    near.push([lum(data[k], data[k + 1], data[k + 2]), y * w + x]);
  }
  near.sort((a, b) => a[0] - b[0]);
  const mid = near[near.length >> 1][1];
  sx = mid % w; sy = Math.floor(mid / w);
  const i0 = (sy * w + sx) * 4;
  const r0 = data[i0], g0 = data[i0 + 1], b0 = data[i0 + 2];
  // Colour is compared relative to brightness, so the shaded side of a wall still counts as the same paint.
  const y0 = lum(r0, g0, b0), n0 = 180 / (y0 + 20), cb0 = (b0 - y0) * n0, cr0 = (r0 - y0) * n0;
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let top = 0;
  stack[top++] = sy * w + sx;
  seen[sy * w + sx] = 1;
  const t2 = tol * tol;
  let count = 0;
  while (top) {
    const p = stack[--top];
    const k = p * 4;
    const r = data[k], g = data[k + 1], b = data[k + 2];
    const y = lum(r, g, b);
    const n = 180 / (y + 20), dy = (y - y0) * 0.35, dcb = (b - y) * n - cb0, dcr = (r - y) * n - cr0;
    if (dy * dy + dcb * dcb + dcr * dcr > t2) continue;
    into[p] = 1;
    count++;
    const x = p % w;
    if (x > 0 && !seen[p - 1]) { seen[p - 1] = 1; stack[top++] = p - 1; }
    if (x < w - 1 && !seen[p + 1]) { seen[p + 1] = 1; stack[top++] = p + 1; }
    if (p >= w && !seen[p - w]) { seen[p - w] = 1; stack[top++] = p - w; }
    if (p < w * (h - 1) && !seen[p + w]) { seen[p + w] = 1; stack[top++] = p + w; }
  }
  return count;
}

/** A softened copy of the photo, used only for picking: the thin shadow lines between siding boards and
 * the grain in wood blend in, so one tap selects the whole surface instead of a single board. */
function softCopy(img: ImageData, rad = 2): ImageData {
  const { width: w, height: h, data } = img;
  const tmp = new Float32Array(w * h * 3), res = new ImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let d = -rad; d <= rad; d++) { const xx = x + d; if (xx < 0 || xx >= w) continue; const k = (y * w + xx) * 4; r += data[k]; g += data[k + 1]; b += data[k + 2]; n++; }
    const q = (y * w + x) * 3; tmp[q] = r / n; tmp[q + 1] = g / n; tmp[q + 2] = b / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let d = -rad; d <= rad; d++) { const yy = y + d; if (yy < 0 || yy >= h) continue; const q = (yy * w + x) * 3; r += tmp[q]; g += tmp[q + 1]; b += tmp[q + 2]; n++; }
    const k = (y * w + x) * 4; res.data[k] = r / n; res.data[k + 1] = g / n; res.data[k + 2] = b / n; res.data[k + 3] = 255;
  }
  return res;
}

/** Fills small gaps inside a selection (peeling flecks, nail holes) so a surface paints solid: a few
 * rounds of "grow then shrink" by one pixel. */
function closeGaps(mask: Uint8Array, w: number, h: number, rounds = 3) {
  let m = mask;
  const step = (src: Uint8Array, grow: boolean) => {
    const dst = new Uint8Array(src.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const l = x > 0 ? src[p - 1] : src[p], r = x < w - 1 ? src[p + 1] : src[p];
      const u = y > 0 ? src[p - w] : src[p], d = y < h - 1 ? src[p + w] : src[p];
      dst[p] = grow ? (src[p] | l | r | u | d) : (src[p] & l & r & u & d);
    }
    return dst;
  };
  for (let i = 0; i < rounds; i++) m = step(m, true);
  for (let i = 0; i < rounds; i++) m = step(m, false);
  return m;
}

/** Repaints each area in its colour, keeping the original light and shadow. */
function render(orig: ImageData, areas: Area[], out: ImageData, highlight: number | null) {
  const s = orig.data, d = out.data;
  d.set(s);
  for (const a of areas) {
    const m = a.mask;
    if (!a.color) {
      if (a.id === highlight) for (let p = 0; p < m.length; p++) if (m[p]) { const k = p * 4; d[k] = d[k] * 0.55 + 42 * 0.45; d[k + 1] = d[k + 1] * 0.55 + 98 * 0.45; d[k + 2] = d[k + 2] * 0.55 + 196 * 0.45; }
      continue;
    }
    let sum = 0, n = 0;
    for (let p = 0; p < m.length; p++) if (m[p]) { const k = p * 4; sum += lum(s[k], s[k + 1], s[k + 2]); n++; }
    if (!n) continue;
    const mean = Math.max(sum / n, 1);
    const [tr, tg, tb] = hexToRgb(a.color.hex);
    for (let p = 0; p < m.length; p++) {
      if (!m[p]) continue;
      const k = p * 4;
      // Brightness relative to the area's average; softened so dark colours don't go flat black.
      const f = Math.pow(lum(s[k], s[k + 1], s[k + 2]) / mean, 0.85);
      d[k] = Math.min(255, tr * f); d[k + 1] = Math.min(255, tg * f); d[k + 2] = Math.min(255, tb * f);
    }
  }
}

export function ColorTool() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const orig = useRef<ImageData | null>(null);
  const soft = useRef<ImageData | null>(null);
  const out = useRef<ImageData | null>(null);
  const nextId = useRef(1);
  const [loaded, setLoaded] = useState(false);
  const [areas, setAreas] = useState<Area[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [tol, setTol] = useState(18);
  const [family, setFamily] = useState<SwFamily>('Whites');
  const [search, setSearch] = useState('');
  const [showOriginal, setShowOriginal] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Draw whenever the areas or the before/after toggle change.
  useEffect(() => {
    const cv = canvas.current, o = orig.current, ob = out.current;
    if (!cv || !o || !ob) return;
    const ctx = cv.getContext('2d')!;
    if (showOriginal) { ctx.putImageData(o, 0, 0); return; }
    render(o, areas, ob, active);
    ctx.putImageData(ob, 0, 0);
  }, [areas, showOriginal, active, loaded]);

  async function load(source: Blob | string) {
    setError(''); setBusy(true);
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
      out.current = ctx.createImageData(w, h);
      const first: Area = { id: nextId.current++, mask: new Uint8Array(w * h), color: null, history: [] };
      setAreas([first]); setActive(first.id); setLoaded(true);
    } catch {
      setError('That photo couldn’t be opened. Try a JPEG or PNG (on iPhone: Settings → Camera → Formats → Most Compatible).');
    } finally { setBusy(false); }
  }

  function tap(e: React.PointerEvent<HTMLCanvasElement>) {
    const cv = canvas.current, o = orig.current, sf = soft.current;
    if (!cv || !o || !sf || active === null) return;
    const r = cv.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * cv.width), y = Math.floor(((e.clientY - r.top) / r.height) * cv.height);
    if (x < 0 || y < 0 || x >= cv.width || y >= cv.height) return;
    setAreas((list) => list.map((a) => {
      if (a.id !== active) return a;
      const picked = new Uint8Array(a.mask.length);
      floodSelect(sf, x, y, tol, picked);
      const closed = closeGaps(picked, o.width, o.height);
      const mask = a.mask.slice();
      for (let p = 0; p < mask.length; p++) if (closed[p]) mask[p] = 1;
      return { ...a, mask, history: [...a.history, a.mask].slice(-15) };
    }));
  }

  const current = areas.find((a) => a.id === active);
  const setColor = (col: SwColor) => setAreas((list) => list.map((a) => (a.id === active ? { ...a, color: col } : a)));
  const newArea = () => {
    if (!orig.current) return;
    const a: Area = { id: nextId.current++, mask: new Uint8Array(orig.current.width * orig.current.height), color: null, history: [] };
    setAreas((l) => [...l, a]); setActive(a.id);
  };
  const clearArea = () => setAreas((l) => l.map((a) => (a.id === active ? { ...a, mask: new Uint8Array(a.mask.length), history: [...a.history, a.mask].slice(-15) } : a)));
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
        <canvas ref={canvas} className={styles.canvas} hidden={!loaded} onPointerDown={tap} aria-label="Your photo. Tap a wall, siding, deck or trim to select it." />
        {error && <p className={styles.err} role="alert">{error}</p>}
      </div>

      {loaded && (
        <div className={styles.panel}>
          <ol className={styles.steps}>
            <li className={hasSelection ? styles.done : ''}><strong>Tap</strong> the wall, siding, deck or trim you want to change. Tap again to add more of it. Picked up too much? <strong>Undo last tap</strong>, or slide “how much to select” lower.</li>
            <li className={current?.color ? styles.done : ''}><strong>Pick a color</strong> below.</li>
            <li><strong>Another surface?</strong> Add an area (for example trim or the door) and give it its own color.</li>
          </ol>

          <div className="field">
            <label htmlFor="tol">How much to select with each tap: {tol < 13 ? 'less' : tol > 26 ? 'more' : 'normal'}</label>
            <input id="tol" type="range" min={6} max={45} value={tol} onChange={(e) => setTol(Number(e.target.value))} />
          </div>

          <div className={styles.areas}>
            {areas.map((a, i) => (
              <span key={a.id} className={styles.area} data-active={a.id === active || undefined}>
                <button onClick={() => setActive(a.id)}>
                  <span className={styles.dot} style={{ background: a.color?.hex ?? 'transparent' }} />
                  Area {i + 1}{a.color ? `: ${a.color.name}` : ''}
                </button>
                {areas.length > 1 && <button className={styles.x} aria-label={`Remove area ${i + 1}`} onClick={() => removeArea(a.id)}>×</button>}
              </span>
            ))}
            <button className="btn" onClick={newArea}>+ Add area</button>
            <button className="btn" onClick={undo} disabled={!current?.history.length}>Undo last tap</button>
            <button className="btn" onClick={clearArea} disabled={!hasSelection}>Clear this area</button>
          </div>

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
          </p>
        </div>
      )}
    </div>
  );
}
