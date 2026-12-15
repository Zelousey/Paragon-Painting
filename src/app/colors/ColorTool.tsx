'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SW_FAMILIES, colorLabel, swColors, type SwColor, type SwFamily } from '@/content/swColors';
import {
  chooseOutline, cleanSelection, closeGaps, findParts, surfaceOutline, findRoof, looksLikeRoof, lum, matchAll, matchConnected, matchingPieces, render, scaleMask,
  seedAt, shapeOf, softCopy, tapKind,
} from './paint';
import { CATEGORIES, SCENE_TEXT, WATER, blockedName, detectScene, guessCategory, kindOf, type Scene } from './scene';
import { QuickEstimate } from './QuickEstimate';
import styles from './colors.module.css';

// "See it in a new color" (owner, 2026-12-15: "you click on what you want to change, it highlights it,
// and then you can choose what color. Super simple.")
//
// Everything happens in the browser; the photo is never uploaded. Two small models run in a
// background thread (segment.worker.ts): one knows what's sky, trees, grass, roof and house (those
// can't be picked), the other draws the exact outline of whatever you tap. One tap on a shutter
// picks every matching shutter; tap a painted part again to change its colour.

type Area = { id: number; mask: Uint8Array; color: SwColor | null; category: string | null; on: boolean };
type Seg = { labels: string[]; cls: Uint8Array; w: number; h: number };
type ModelState = { status: 'idle' | 'loading' | 'ready' | 'failed'; pct?: number };
type MaskReply = { n: number; k: number; width: number; height: number; bits: Uint8Array; scores: Float32Array } | { error: string };

const MAX_SIDE = 1400;
const MODEL_SIDE = 512;
const SAM_SIDE = 1024;

const SAMPLES = [
  { src: '/examples/exterior-painting/before.webp', label: 'House' },
  { src: '/projects/lakefront-deck/before-1.webp', label: 'Deck' },
  { src: '/projects/living-room-bay-nook/after-1.webp', label: 'Living room' },
];

// The colours most people start with, shown first.
const POPULAR = ['SW 7005', 'SW 7008', 'SW 7029', 'SW 7015', 'SW 7036', 'SW 6204', 'SW 6244', 'SW 7069', 'SW 6258', 'SW 2802', 'SW 7587', 'SW 9130']
  .map((code) => swColors.find((c) => c.code === code)).filter((c): c is SwColor => !!c);

// One-tap looks: a colour for each part (owner: "a full transformation"). Codes must exist in swColors.
type Look = { name: string; colors: Record<string, string> };
const LOOKS: Record<Scene, Look[]> = {
  house: [
    { name: 'Navy colonial', colors: { Siding: 'SW 6244', Trim: 'SW 7005', Shutters: 'SW 6258', Doors: 'SW 2802' } },
    { name: 'Classic white', colors: { Siding: 'SW 7008', Trim: 'SW 7006', Shutters: 'SW 6258', Doors: 'SW 2802' } },
    { name: 'Modern gray', colors: { Siding: 'SW 7029', Trim: 'SW 7005', Shutters: 'SW 7069', Doors: 'SW 7069' } },
    { name: 'Coastal blue', colors: { Siding: 'SW 6204', Trim: 'SW 7005', Shutters: 'SW 6244', Doors: 'SW 6244' } },
    { name: 'Bold charcoal', colors: { Siding: 'SW 7069', Trim: 'SW 7005', Shutters: 'SW 6258', Doors: 'SW 7587' } },
  ],
  deck: [
    { name: 'Gray deck, white rails', colors: { 'Deck floor': 'SW 7029', Railings: 'SW 7005' } },
    { name: 'Navy deck, white rails', colors: { 'Deck floor': 'SW 6244', Railings: 'SW 7005' } },
    { name: 'Charcoal deck', colors: { 'Deck floor': 'SW 7069', Railings: 'SW 7006' } },
  ],
  room: [
    { name: 'Soft gray', colors: { Walls: 'SW 7029', Ceiling: 'SW 7006', Trim: 'SW 7005' } },
    { name: 'Warm white', colors: { Walls: 'SW 7008', Ceiling: 'SW 7006', Trim: 'SW 7005' } },
    { name: 'Sea salt', colors: { Walls: 'SW 6204', Ceiling: 'SW 7006', Trim: 'SW 7005' } },
  ],
  unknown: [],
};
const swByCode = (code: string) => swColors.find((c) => c.code === code) ?? null;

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

/** Pixels a tap may not spread to: blocked ones, plus (when the tapped spot has a kind) every pixel of another kind. */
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
  const orig = useRef<ImageData | null>(null);
  const soft = useRef<ImageData | null>(null);
  const out = useRef<ImageData | null>(null);
  const blocked = useRef<Uint8Array | null>(null);
  const kinds = useRef<Uint8Array | null>(null);
  const roof = useRef<Uint8Array | null>(null);
  const seg = useRef<Seg | null>(null);
  const samSize = useRef<{ w: number; h: number } | null>(null);
  const worker = useRef<Worker | null>(null);
  const job = useRef(0);
  const reqs = useRef(new Map<number, (r: MaskReply) => void>());
  const nextReq = useRef(1);
  const nextId = useRef(1);
  const history = useRef<Area[][]>([]);
  const [loaded, setLoaded] = useState(false);
  const [areas, setAreas] = useState<Area[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [tol, setTol] = useState(18);
  const [only, setOnly] = useState(false);
  const [family, setFamily] = useState<SwFamily | 'Popular'>('Popular');
  const [search, setSearch] = useState('');
  const [showOriginal, setShowOriginal] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState(false);
  const [model, setModel] = useState<ModelState>({ status: 'idle' });
  const [outlines, setOutlines] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [scene, setScene] = useState<Scene>('unknown');

  useEffect(() => {
    const cv = canvas.current, o = orig.current, ob = out.current;
    if (!cv || !o || !ob) return;
    const ctx = cv.getContext('2d')!;
    if (showOriginal) { ctx.putImageData(o, 0, 0); return; }
    render(o, areas.filter((a) => a.on), ob, active);
    ctx.putImageData(ob, 0, 0);
  }, [areas, showOriginal, active, loaded]);

  useEffect(() => () => worker.current?.terminate(), []);

  // Once the photo is understood, find its parts automatically (siding, trim, shutters, door…).
  const autoDone = useRef(-1);
  const [finding, setFinding] = useState(false);
  useEffect(() => {
    if (model.status !== 'ready' || outlines === 'loading' || autoDone.current === job.current) return;
    autoDone.current = job.current;
    const o = orig.current, sf = soft.current, b = blocked.current, kd = kinds.current;
    if (!o || !sf || !b || !kd) return;
    const myJob = job.current;
    (async () => {
      setFinding(true);
      try {
        const n = o.width * o.height;
        const found: Area[] = [];
        for (const sd of findParts(sf, b, kd, scene)) {
          const r = await selectAt(sd.x, sd.y, !!sd.only);
          if (myJob !== job.current) return;
          if (!r) continue;
          const size = r.mask.reduce((t, v) => t + v, 0);
          if (size < n * 0.002) continue;
          // A second seed for the same part (deck floor in sun and in shade) joins the first.
          const same = found.find((f) => f.category === sd.category);
          if (same) { for (let p = 0; p < n; p++) if (r.mask[p]) same.mask[p] = 1; continue; }
          // Later parts (shutters, door) win where they overlap earlier ones (siding).
          for (const f of found) f.mask = removeFrom(f.mask, r.mask);
          found.push({ id: nextId.current++, mask: r.mask, color: null, category: sd.category, on: true });
        }
        setAreas((l) => (l.length ? l : found));
      } finally { if (myJob === job.current) setFinding(false); }
    })();
  }, [model.status, outlines, scene]); // eslint-disable-line react-hooks/exhaustive-deps


  const remember = () => { history.current = [...history.current, areas].slice(-20); };

  /** Starts recognition for the current photo. */
  function recognise(img: ImageData) {
    const id = ++job.current;
    seg.current = null; blocked.current = null; roof.current = null; kinds.current = null; samSize.current = null;
    setScene('unknown'); setOutlines('loading');
    if (typeof Worker === 'undefined') { setModel({ status: 'failed' }); setOutlines('failed'); return; }
    try {
      worker.current ??= new Worker(new URL('./segment.worker.ts', import.meta.url), { type: 'module' });
    } catch { setModel({ status: 'failed' }); setOutlines('failed'); return; }
    const full = document.createElement('canvas'); full.width = img.width; full.height = img.height;
    full.getContext('2d')!.putImageData(img, 0, 0);
    const shrink = (side: number) => {
      const s = Math.min(1, side / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const cx = c.getContext('2d')!; cx.drawImage(full, 0, 0, w, h);
      return { w, h, data: cx.getImageData(0, 0, w, h).data };
    };
    const a = shrink(MODEL_SIDE), b = shrink(SAM_SIDE);
    setModel({ status: 'loading' });
    worker.current.onmessage = (e: MessageEvent) => {
      const m = e.data;
      if (m.id !== job.current) return;
      if (m.type === 'progress') setModel({ status: 'loading', pct: m.pct });
      else if (m.type === 'error') { setModel({ status: 'failed' }); setOutlines('failed'); }
      else if (m.type === 'done') applySegmentation({ labels: m.labels, cls: m.cls, w: m.width, h: m.height });
      else if (m.type === 'samReady') { samSize.current = { w: b.w, h: b.h }; setOutlines('ready'); }
      else if (m.type === 'samError') setOutlines('failed');
      else if (m.type === 'masks') { const r = reqs.current.get(m.req); reqs.current.delete(m.req); r?.(m); }
    };
    worker.current.onerror = () => { if (id === job.current) { setModel({ status: 'failed' }); setOutlines('failed'); } };
    worker.current.postMessage({ type: 'image', id, width: a.w, height: a.h, data: a.data, samWidth: b.w, samHeight: b.h, samData: b.data });
  }

  /** Exact outlines for points (photo coordinates): three candidates per point, small to large. */
  function outlinesAt(points: [number, number][]): Promise<Uint8Array[][] | null> {
    const o = orig.current, ss = samSize.current;
    if (!o || !ss || !worker.current || !points.length) return Promise.resolve(null);
    const req = nextReq.current++;
    return new Promise((resolve) => {
      reqs.current.set(req, (r) => {
        if ('error' in r) { resolve(null); return; }
        const plane = r.width * r.height, res: Uint8Array[][] = [];
        for (let i = 0; i < r.n; i++) {
          const three: Uint8Array[] = [];
          for (let j = 0; j < r.k; j++) three.push(scaleMask(r.bits, (i * r.k + j) * plane, r.width, r.height, o.width, o.height));
          res.push(three);
        }
        resolve(res);
      });
      worker.current!.postMessage({ type: 'click', id: job.current, req, points: points.map(([x, y]) => [(x * ss.w) / o.width, (y * ss.h) / o.height]) });
      setTimeout(() => { if (reqs.current.has(req)) { reqs.current.delete(req); resolve(null); } }, 15000);
    });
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
    const rf = sc !== 'room' ? findRoof(soft.current ?? o, kd, 1) : null;
    if (rf) for (let p = 0; p < n; p++) if (rf[p]) b[p] = 1;
    roof.current = rf;
    blocked.current = b; kinds.current = kd;
    setScene(sc);
    setModel({ status: 'ready' });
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
      out.current = ctx.createImageData(w, h);
      history.current = [];
      setAreas([]); setActive(null); setLoaded(true);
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

  /** What a tap at (x, y) selects (see paint.ts for the pieces). Null if nothing. */
  async function selectAt(x: number, y: number, only: boolean): Promise<{ mask: Uint8Array; category: string | null } | null> {
    const o = orig.current!, sf = soft.current!;
    const b = blocked.current;
    const at = y * o.width + x;
    const pt = { x, y };
    const seed = seedAt(sf, x, y);
    const n = o.width * o.height, w = o.width, h = o.height;
    const off = limitTo(b, kinds.current, seed.y * w + seed.x);
    const minArea = Math.round(n * 0.0004);
    let picked: Uint8Array;

    // Colour matching first: it handles big surfaces (siding, walls, deck boards) well, windows and all.
    const raw = off && !only ? matchAll(sf, seed, tol, off) : matchConnected(sf, seed, tol, off);
    const byColour = cleanSelection(raw, w, h, { tap: seed.y * w + seed.x, only: only || !off, minArea, holeMax: Math.round(n * 0.004), blocked: off });
    const tapped = cleanSelection(raw, w, h, { tap: seed.y * w + seed.x, only: true, minArea, holeMax: Math.round(n * 0.004), blocked: off });
    // A big, solid stretch is a surface (siding, walls, deck floor). A big but thin, spread-out network
    // (all the trim) is handled like trim: each board traced whole.
    const tShape = shapeOf(tapped, w);
    const surface = tShape.size >= n * 0.03 && tShape.fill >= 0.3;
    // Then the exact outline of what was tapped, for everything that isn't a big surface.
    const first = outlines === 'ready' ? await outlinesAt([[pt.x, pt.y]]) : null;
    const outline = first && !surface ? chooseOutline(first[0], sf, seed, tol, off) : null;
    if (surface || !outline || !outline.some((v) => v)) {
      picked = byColour;
      // Big surfaces: add the model's outline of the whole surface, which fills in the parts that
      // sun or shade made look like a different colour.
      const fill = surface && first ? surfaceOutline(first[0], byColour, off) : null;
      if (fill) for (let p = 0; p < n; p++) if (fill[p] && !(off && off[p])) picked[p] = 1;
    } else {
      picked = cleanSelection(outline, w, h, { tap: at, only: true, minArea, holeMax: Math.round(n * 0.004), blocked: off });
      // Every matching part: the same colour, and for objects the same size and shape, each traced
      // exactly with the outline model too (one shutter → every shutter, but not the door).
      if (!only && off) {
        const shape = shapeOf(picked, w), kind = tapKind(shape, n);
        const more = matchingPieces(raw, w, h, picked, shape, kind, minArea);
        if (kind === 'object' && more.points.length) {
          const traced = await outlinesAt(more.points.slice(0, 24));
          if (traced) {
            for (const three of traced) {
              let best: Uint8Array | null = null, diff = Infinity;
              for (const m of three) {
                const r = shapeOf(m, w).size / Math.max(1, shape.size);
                if (r < 0.45 || r > 2.2) continue;
                if (Math.abs(Math.log(r)) < diff) { diff = Math.abs(Math.log(r)); best = m; }
              }
              if (best) for (let p = 0; p < n; p++) if (best[p] && !off[p]) picked[p] = 1;
            }
          } else for (let p = 0; p < n; p++) if (more.mask[p]) picked[p] = 1;
        } else if (kind === 'network' && more.points.length) {
          // Trim and railings: colour finds the boards, the outline model traces each one whole, worn
          // and scraped patches included, so the new paint covers them.
          for (let p = 0; p < n; p++) if (more.mask[p]) picked[p] = 1;
          const big = more.points.map((q, i) => ({ q, size: more.sizes[i] })).filter((x) => x.size > n * 0.0008).slice(0, 24);
          const traced = big.length ? await outlinesAt(big.map((x) => x.q)) : null;
          if (traced) traced.forEach((three, i) => {
            let best: Uint8Array | null = null, diff = Infinity;
            for (const m of three) {
              const r = shapeOf(m, w).size / Math.max(1, big[i].size);
              if (r < 0.7 || r > 3) continue;
              if (Math.abs(Math.log(r / 1.3)) < diff) { diff = Math.abs(Math.log(r / 1.3)); best = m; }
            }
            if (best) for (let p = 0; p < n; p++) if (best[p] && !off[p]) picked[p] = 1;
          });
        } else {
          for (let p = 0; p < n; p++) if (more.mask[p]) picked[p] = 1;
        }
      }
    }

    let cnt = 0, lsum = 0, csum = 0;
    for (let p = 0; p < n; p++) if (picked[p]) { const k = p * 4; const l = lum(o.data[k], o.data[k + 1], o.data[k + 2]); cnt++; lsum += l; csum += Math.abs(o.data[k + 2] - l) + Math.abs(o.data[k] - l); }
    if (!cnt) return null;
    const category = seg.current
      ? guessCategory(scene, labelAt(pt.x, pt.y), { share: cnt / n, meanLum: lsum / cnt, chroma: csum / cnt / 2, pieces: countPieces(picked, w, h) })
      : null;

    return { mask: closeGaps(picked, w, h, 2).map((v, p) => (v && !(off && off[p]) ? 1 : 0)), category };
  }

  async function tap(e: React.PointerEvent<HTMLCanvasElement>) {
    const o = orig.current, sf = soft.current;
    if (!o || !sf || working) return;
    const pt = point(e);
    if (!pt) return;
    const at = pt.y * o.width + pt.x;
    if (model.status === 'loading' || model.status === 'idle' || (model.status === 'ready' && outlines === 'loading')) {
      setNotice('One moment: we’re still looking at your photo so we know what can be painted.');
      return;
    }
    // Tapping something already painted selects it again, to change its colour.
    const hit = [...areas].reverse().find((a) => a.color && a.mask[at]);
    if (hit) { setActive(hit.id); setNotice(''); return; }
    const b = blocked.current;
    if (b && roof.current?.[at]) { setNotice('That’s the roof. We don’t paint roofs: tap the siding, trim, shutters or a door.'); return; }
    if (b && b[at]) {
      const l = labelAt(pt.x, pt.y) ?? '';
      setNotice(`That looks like ${blockedName(l) ?? (WATER.has(l) ? 'water' : 'something we don’t paint')}. Tap a wall, siding, trim, a door or the deck.`);
      return;
    }
    const seed = seedAt(sf, pt.x, pt.y);
    const n = o.width * o.height, w = o.width, h = o.height;
    if (b && scene !== 'room' && (kinds.current?.[at] ?? 0) <= 1 && looksLikeRoof(matchConnected(sf, seed, tol, null), b, o)) {
      setNotice('That’s the roof. We don’t paint roofs: tap the siding, trim, shutters or a door.');
      return;
    }
    setNotice('');
    setWorking(true);
    try {
      const r = await selectAt(pt.x, pt.y, only);
      if (!r) { setNotice('Nothing to pick there. Try tapping the middle of the part you want.'); return; }
      const picked = r.mask, category = r.category;
      remember();
      const current = areas.find((a) => a.id === active);
      if (current && !current.color) {
        // Not coloured yet: the new tap replaces it ("no, I meant this").
        setAreas((l) => l.map((a) => (a.id === current.id ? { ...a, mask: picked!, category, on: true } : a)));
      } else {
        const id = nextId.current++;
        setAreas((l) => [...l.map((a) => ({ ...a, mask: removeFrom(a.mask, picked!) })), { id, mask: picked!, color: null, category, on: true }]);
        setActive(id);
      }
    } finally { setWorking(false); }
  }

  const current = areas.find((a) => a.id === active);
  const setColor = (col: SwColor) => { if (!current) return; remember(); setLookName(''); setAreas((list) => list.map((a) => (a.id === active ? { ...a, color: col, on: true } : a))); };
  const toggle = (id: number) => { remember(); setAreas((list) => list.map((a) => (a.id === id ? { ...a, on: !a.on } : a))); };
  const [lookName, setLookName] = useState('');
  function applyLook(look: Look) {
    remember(); setLookName(look.name); setActive(null);
    setAreas((list) => list.map((a) => { const c = a.category ? swByCode(look.colors[a.category] ?? '') : null; return c ? { ...a, color: c, on: true } : a; }));
  }
  const setCategory = (c: string) => setAreas((list) => list.map((a) => (a.id === active ? { ...a, category: c } : a)));
  const undo = () => { const prev = history.current.pop(); if (prev) { setAreas(prev); setActive(prev[prev.length - 1]?.id ?? null); } };
  const removeArea = (id: number) => { remember(); setAreas((l) => l.filter((a) => a.id !== id)); if (active === id) setActive(null); };
  const startOver = () => { remember(); setAreas([]); setActive(null); };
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
    if (q) return swColors.filter((c) => `${c.code} ${c.name}`.toLowerCase().includes(q) || c.code.replace('SW ', '').includes(q));
    return family === 'Popular' ? POPULAR : swColors.filter((c) => c.family === family);
  }, [search, family]);
  const painted = areas.filter((a) => a.color && a.mask.some((v) => v));
  const chosen = painted.map((a) => colorLabel(a.color!));
  const estimateHref = `/estimate${chosen.length ? `?color=${encodeURIComponent([...new Set(chosen)].join('; '))}` : ''}`;
  const nameOf = (a: Area) => a.category ?? 'This part';
  const ready = model.status === 'failed' || (model.status === 'ready' && outlines !== 'loading');

  const status = !ready
    ? `Getting your photo ready${model.pct ? ` (${model.pct}%)` : ''}…`
    : working ? 'Finding it…'
      : finding ? 'Finding the parts to paint…'
        : current && !current.color ? `${nameOf(current)} selected. Now pick a color.`
          : painted.length ? 'Here’s your new look. Hold “Compare” to see the before.'
            : areas.length ? 'Pick a look below, or choose a color for each part.'
              : model.status === 'ready' ? SCENE_TEXT[scene] : 'Tap the part you want to change.';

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
        <div className={styles.canvasWrap} hidden={!loaded} data-working={working || !ready || undefined}>
          <canvas ref={canvas} className={styles.canvas} onPointerDown={tap} aria-label="Your photo. Tap the part you want to change." />
        </div>
        {loaded && <p className={styles.status} data-state={!ready || working ? 'loading' : 'ready'} aria-live="polite">{status}</p>}
        {notice && <p className={styles.notice} role="status">{notice}</p>}
        {error && <p className={styles.err} role="alert">{error}</p>}
        {loaded && (
          <div className={styles.under}>
            <button className="btn" onPointerDown={() => setShowOriginal(true)} onPointerUp={() => setShowOriginal(false)} onPointerLeave={() => setShowOriginal(false)} onKeyDown={(e) => e.key === ' ' && setShowOriginal(true)} onKeyUp={() => setShowOriginal(false)}>
              Compare
            </button>
            <button className="btn" onClick={undo} disabled={!history.current.length}>Undo</button>
            <button className="btn" onClick={startOver} disabled={!areas.length}>Start over</button>
          </div>
        )}
      </div>

      {loaded && (
        <div className={styles.panel}>
          <ol className={styles.flow}>
            <li data-on={!painted.length || undefined}><span>1</span>Pick a look or your own colors</li>
            <li data-on={(painted.length > 0 && !!current) || undefined}><span>2</span>Change any part you like</li>
            <li data-on={(painted.length > 0 && !current) || undefined}><span>3</span>See your price</li>
          </ol>

          {finding && <p className={styles.hint}>Finding the parts of your {scene === 'room' ? 'room' : scene === 'deck' ? 'deck' : 'house'}…</p>}

          {!finding && areas.some((a) => a.category && LOOKS[scene].some((l) => a.category! in l.colors)) && (
            <section aria-label="Pick a look">
              <p className={styles.smallH}>Pick a look: everything changes at once</p>
              <div className={styles.looks}>
                {LOOKS[scene].map((look) => (
                  <button key={look.name} aria-pressed={lookName === look.name} onClick={() => applyLook(look)}>
                    <span className={styles.lookDots} aria-hidden="true">
                      {Object.values(look.colors).map((c, i) => <span key={i} style={{ background: swByCode(c)?.hex }} />)}
                    </span>
                    {look.name}
                  </button>
                ))}
              </div>
            </section>
          )}

          {areas.length > 0 && (
            <section aria-label="What gets painted">
              <p className={styles.smallH}>What gets painted</p>
              <ul className={styles.parts}>
                {areas.map((a) => (
                  <li key={a.id} data-active={a.id === active || undefined}>
                    <label className={styles.partOn}>
                      <input type="checkbox" checked={a.on} onChange={() => toggle(a.id)} aria-label={`Paint the ${nameOf(a).toLowerCase()}`} />
                      <span className={styles.dot} style={{ background: a.color?.hex ?? 'transparent' }} />
                      <strong>{nameOf(a)}</strong>
                    </label>
                    <button className={styles.partColor} aria-expanded={a.id === active} onClick={() => setActive(a.id === active ? null : a.id)}>
                      {a.color ? a.color.name : 'Choose color'} <span aria-hidden="true">{a.id === active ? '▴' : '▾'}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="muted" style={{ fontSize: '0.88rem', marginTop: 6 }}>Missing something? Tap it in the photo to add it.</p>
            </section>
          )}
          {!finding && !areas.length && ready && <p className={styles.hint}>Tap the siding, trim, shutters, door, deck or walls in your photo.</p>}

          {current && (
            <section className={styles.selected} aria-label={`Color for ${nameOf(current)}`}>
              <div className={styles.selHead}>
                <strong>Color for: {nameOf(current)}</strong>
                <button className={styles.linkBtn} onClick={() => removeArea(current.id)}>Remove</button>
              </div>
              <div className={styles.cats} role="group" aria-label="What this part is">
                {CATEGORIES[scene].map((c) => <button key={c} aria-pressed={current.category === c} onClick={() => setCategory(c)}>{c}</button>)}
              </div>
              <div className={styles.fams} role="tablist" aria-label="Color families">
                {(['Popular', ...SW_FAMILIES] as const).map((f) => <button key={f} role="tab" aria-selected={!search && f === family} onClick={() => { setFamily(f); setSearch(''); }}>{f}</button>)}
              </div>
              <ul className={styles.swatches}>
                {list.map((col) => (
                  <li key={col.code}>
                    <button className={styles.swatch} aria-pressed={current.color?.code === col.code} onClick={() => setColor(col)} title={colorLabel(col)}>
                      <span className={styles.chip} style={{ background: col.hex }} />
                      <span className={styles.name}>{col.name}</span>
                      <span className={styles.code}>{col.code}</span>
                    </button>
                  </li>
                ))}
                {list.length === 0 && <li className="muted">No match in our list. Try another name or number.</li>}
              </ul>
              <input className={styles.search} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a Sherwin-Williams name or number" aria-label="Search Sherwin-Williams colors" />
              <button className="btn btn-primary" onClick={() => setActive(null)}>Done</button>
            </section>
          )}

          {painted.length > 0 && (
            <QuickEstimate scene={scene} colors={chosen} categories={painted.filter((a) => a.category).map((a) => a.category!)} />
          )}

          <div className={styles.actions}>
            <button className="btn" onClick={download} disabled={!chosen.length}>Save picture</button>
            <label className="btn">
              New photo
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ''; }} />
            </label>
            {!painted.length && <Link className="btn" href={estimateHref}>Get an estimate</Link>}
          </div>

          <details className={styles.fine2}>
            <summary>Picked too much or too little?</summary>
            <div className={styles.modes} role="group" aria-label="What a tap selects">
              <button aria-pressed={!only} onClick={() => setOnly(false)}>Every matching part</button>
              <button aria-pressed={only} onClick={() => setOnly(true)}>Only the piece I tap</button>
            </div>
            <div className="field">
              <label htmlFor="tol">How closely colors must match: {tol < 13 ? 'strict' : tol > 26 ? 'loose' : 'normal'}</label>
              <input id="tol" type="range" min={6} max={45} value={tol} onChange={(e) => setTol(Number(e.target.value))} />
            </div>
          </details>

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

/** A new part takes its pixels away from older parts, so each spot has one colour. */
function removeFrom(mask: Uint8Array, taken: Uint8Array) {
  let hit = false;
  for (let p = 0; p < mask.length; p++) if (mask[p] && taken[p]) { hit = true; break; }
  if (!hit) return mask;
  const m = mask.slice();
  for (let p = 0; p < m.length; p++) if (taken[p]) m[p] = 0;
  return m;
}
