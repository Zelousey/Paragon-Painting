// Image maths for the colour tool. Everything works on plain RGBA ImageData in the browser; nothing
// leaves the visitor's device. Kept free of React so it can be unit tested.

export const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
export const hexToRgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** A softened copy of the photo used only for picking: thin shadow lines between siding boards,
 * wood grain and peeling flecks blend in, so one tap reads the surface's real colour. */
export function softCopy(img: ImageData, rad = 2): ImageData {
  const { width: w, height: h, data } = img;
  const tmp = new Float32Array(w * h * 3);
  const res = new ImageData(w, h);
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

export type Seed = { x: number; y: number; y0: number; cb0: number; cr0: number };

/** The colour to match for a tap. A fingertip is not a pixel: use the middle-brightness pixel of a
 * small patch around the tap, so a tap on a shadow line between boards still reads the boards. */
export function seedAt(img: ImageData, sx: number, sy: number): Seed {
  const { width: w, height: h, data } = img;
  const near: [number, number][] = [];
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
    const x = sx + dx, y = sy + dy;
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const k = (y * w + x) * 4;
    near.push([lum(data[k], data[k + 1], data[k + 2]), y * w + x]);
  }
  near.sort((a, b) => a[0] - b[0]);
  const p = near[near.length >> 1][1];
  const k = p * 4;
  const y0 = lum(data[k], data[k + 1], data[k + 2]), n0 = 180 / (y0 + 20);
  return { x: p % w, y: Math.floor(p / w), y0, cb0: (data[k + 2] - y0) * n0, cr0: (data[k] - y0) * n0 };
}

/** Colour distance to the seed. Colour is compared relative to brightness, so the shaded side of a
 * wall still counts as the same paint; brightness itself counts for less. */
function far(data: Uint8ClampedArray, k: number, s: Seed, t2: number) {
  const r = data[k], g = data[k + 1], b = data[k + 2];
  const y = lum(r, g, b), n = 180 / (y + 20);
  const dy = (y - s.y0) * 0.35, dcb = (b - y) * n - s.cb0, dcr = (r - y) * n - s.cr0;
  return dy * dy + dcb * dcb + dcr * dcr > t2;
}

/** Every pixel in the photo that matches the seed's colour (not only the touching ones), skipping
 * blocked pixels (sky, trees, grass… from the recognition model). */
export function matchAll(img: ImageData, s: Seed, tol: number, blocked: Uint8Array | null): Uint8Array {
  const { data } = img;
  const n = img.width * img.height, out = new Uint8Array(n), t2 = tol * tol;
  for (let p = 0; p < n; p++) if (!(blocked && blocked[p]) && !far(data, p * 4, s, t2)) out[p] = 1;
  return out;
}

/** Pixels connected to the seed with a matching colour (used when recognition isn't available). */
export function matchConnected(img: ImageData, s: Seed, tol: number, blocked: Uint8Array | null): Uint8Array {
  const { width: w, height: h, data } = img;
  const out = new Uint8Array(w * h), seen = new Uint8Array(w * h), stack = new Int32Array(w * h), t2 = tol * tol;
  let top = 0;
  const start = s.y * w + s.x;
  stack[top++] = start; seen[start] = 1;
  while (top) {
    const p = stack[--top];
    if ((blocked && blocked[p]) || far(data, p * 4, s, t2)) continue;
    out[p] = 1;
    const x = p % w;
    if (x > 0 && !seen[p - 1]) { seen[p - 1] = 1; stack[top++] = p - 1; }
    if (x < w - 1 && !seen[p + 1]) { seen[p + 1] = 1; stack[top++] = p + 1; }
    if (p >= w && !seen[p - w]) { seen[p - w] = 1; stack[top++] = p - w; }
    if (p < w * (h - 1) && !seen[p + w]) { seen[p + w] = 1; stack[top++] = p + w; }
  }
  return out;
}

/** Labels the 4-connected pieces of `mask` where `mask[p] === want`. Returns the label per pixel
 * (0 = not part of any piece) and each piece's size (index = label). */
export function components(mask: Uint8Array, w: number, h: number, want = 1) {
  const lab = new Int32Array(w * h), sizes = [0];
  const stack = new Int32Array(w * h);
  let next = 1;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] !== want || lab[i]) continue;
    let top = 0, size = 0;
    stack[top++] = i; lab[i] = next;
    while (top) {
      const p = stack[--top]; size++;
      const x = p % w;
      if (x > 0 && mask[p - 1] === want && !lab[p - 1]) { lab[p - 1] = next; stack[top++] = p - 1; }
      if (x < w - 1 && mask[p + 1] === want && !lab[p + 1]) { lab[p + 1] = next; stack[top++] = p + 1; }
      if (p >= w && mask[p - w] === want && !lab[p - w]) { lab[p - w] = next; stack[top++] = p - w; }
      if (p < w * (h - 1) && mask[p + w] === want && !lab[p + w]) { lab[p + w] = next; stack[top++] = p + w; }
    }
    sizes.push(size); next++;
  }
  return { lab, sizes };
}

/** Grow then shrink by one pixel a few times: closes thin cracks inside a surface. */
export function closeGaps(mask: Uint8Array, w: number, h: number, rounds = 2) {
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

/**
 * Turns a raw colour match into a clean selection:
 * - closes thin cracks,
 * - keeps only the piece under the tap (`only`), or drops specks smaller than `minArea`,
 * - fills holes smaller than `holeMax` (peeling patches, nail holes, knots) unless they are blocked.
 *   Bigger holes (windows, doors, shutters) stay out.
 */
export function cleanSelection(raw: Uint8Array, w: number, h: number, opts: { tap: number; only: boolean; minArea: number; holeMax: number; blocked: Uint8Array | null }) {
  const closed = closeGaps(raw, w, h, 2);
  const { lab, sizes } = components(closed, w, h, 1);
  const keep = new Uint8Array(w * h);
  // The tap may land on a crack the match skipped: use the nearest labelled pixel.
  let tapLab = lab[opts.tap];
  if (!tapLab) for (let r = 1; r <= 6 && !tapLab; r++) for (const d of [-r, r, -r * w, r * w]) { const q = opts.tap + d; if (q >= 0 && q < lab.length && lab[q]) { tapLab = lab[q]; break; } }
  // Bounding boxes, to compare shapes.
  const L = sizes.length, x0 = new Int32Array(L).fill(w), y0 = new Int32Array(L).fill(h), x1 = new Int32Array(L), y1 = new Int32Array(L);
  for (let p = 0; p < lab.length; p++) {
    const l = lab[p];
    if (!l) continue;
    const x = p % w, y = (p - x) / w;
    if (x < x0[l]) x0[l] = x; if (x > x1[l]) x1[l] = x; if (y < y0[l]) y0[l] = y; if (y > y1[l]) y1[l] = y;
  }
  const fill = (l: number) => sizes[l] / ((x1[l] - x0[l] + 1) * (y1[l] - y0[l] + 1));
  const aspect = (l: number) => (x1[l] - x0[l] + 1) / (y1[l] - y0[l] + 1);
  const n = w * h, tapSize = tapLab ? sizes[tapLab] : 0;
  // What kind of tap this was decides which other matching pieces join it:
  // - a big surface (siding, a wall): other big pieces of it, not small look-alikes such as glass;
  // - a solid object (a shutter, a door, a post): pieces of the same size and shape, so one tap on a
  //   shutter picks every shutter but not the dark window glass or the door;
  // - anything else (trim, railings: thin networks): every piece that isn't a speck.
  const surface = tapSize >= n * 0.02;
  const object = !surface && tapLab && fill(tapLab) >= 0.55;
  const keepPiece = (l: number) => {
    if (l === tapLab) return true;
    if (opts.only) return false;
    if (surface) return sizes[l] >= Math.max(opts.minArea, n * 0.003);
    if (object) {
      const ratio = sizes[l] / tapSize, ar = aspect(l) / aspect(tapLab);
      return ratio >= 0.45 && ratio <= 2 && fill(l) >= 0.5 && ar >= 0.6 && ar <= 1.65;
    }
    return sizes[l] >= opts.minArea;
  };
  const decided = new Int8Array(L);
  for (let p = 0; p < keep.length; p++) {
    const l = lab[p];
    if (!l) continue;
    if (!decided[l]) decided[l] = keepPiece(l) ? 1 : -1;
    if (decided[l] === 1) keep[p] = 1;
  }
  // Holes: filled when small for the piece around them (peeling flecks on a wall), left alone when
  // big for it (window panes inside a white frame, the windows inside the siding).
  const pieces = components(keep, w, h, 1);
  const holes = components(keep, w, h, 0);
  const edge = new Uint8Array(holes.sizes.length), blockedIn = new Uint8Array(holes.sizes.length), around = new Int32Array(holes.sizes.length);
  for (let x = 0; x < w; x++) { edge[holes.lab[x]] = 1; edge[holes.lab[(h - 1) * w + x]] = 1; }
  for (let y = 0; y < h; y++) { edge[holes.lab[y * w]] = 1; edge[holes.lab[y * w + w - 1]] = 1; }
  for (let p = 0; p < keep.length; p++) {
    const l = holes.lab[p];
    if (!l) continue;
    if (opts.blocked && opts.blocked[p]) blockedIn[l] = 1;
    if (!around[l] && p % w > 0 && pieces.lab[p - 1]) around[l] = pieces.lab[p - 1];
  }
  for (let p = 0; p < keep.length; p++) {
    const l = holes.lab[p];
    if (!l || edge[l] || blockedIn[l]) continue;
    const size = holes.sizes[l], host = around[l] ? pieces.sizes[around[l]] : 0;
    if (size <= opts.holeMax && size <= host * 0.01) keep[p] = 1;
  }
  return keep;
}

/** Box blur of a Float32 plane (separable, radius r). */
function blurPlane(src: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    let acc = 0;
    const row = y * w;
    for (let x = -r; x <= r; x++) acc += src[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc;
      acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/** The broad light and shadow across an area (a blur of brightness that only looks inside the
 * area). Fine texture is everything else; the renderer keeps only a little of it. */
type Shading = { shade: Float32Array; mean: number };
const shadingCache = new WeakMap<Uint8Array, Shading>();
export function shadingFor(orig: ImageData, mask: Uint8Array): Shading {
  const hit = shadingCache.get(mask);
  if (hit) return hit;
  const { width: w, height: h, data } = orig;
  const L = new Float32Array(w * h), M = new Float32Array(w * h);
  let sum = 0, n = 0;
  for (let p = 0; p < mask.length; p++) if (mask[p]) { const k = p * 4; const l = lum(data[k], data[k + 1], data[k + 2]); L[p] = l; M[p] = 1; sum += l; n++; }
  const r = Math.max(4, Math.round(Math.max(w, h) / 150));
  // First a wide look at the light, then a closer one that ignores pixels far from it (peeling
  // patches, bare wood, stains), so damage doesn't show through the new paint as dark blotches.
  const wideL = blurPlane(L, w, h, r * 3), wideM = blurPlane(M, w, h, r * 3);
  const Li = new Float32Array(w * h), Mi = new Float32Array(w * h);
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    const wide = wideM[p] > 0 ? wideL[p] / wideM[p] : L[p];
    if (Math.abs(L[p] / Math.max(wide, 1) - 1) < 0.18) { Li[p] = L[p]; Mi[p] = 1; }
  }
  const bl = blurPlane(Li, w, h, r), bm = blurPlane(Mi, w, h, r);
  const shade = new Float32Array(w * h);
  for (let p = 0; p < mask.length; p++) if (mask[p]) shade[p] = bm[p] > 0.5 ? bl[p] / bm[p] : wideM[p] > 0 ? wideL[p] / wideM[p] : L[p];
  const res = { shade, mean: n ? Math.max(sum / n, 1) : 1 };
  shadingCache.set(mask, res);
  return res;
}

export type PaintArea = { id: number; mask: Uint8Array; color: { hex: string } | null };

/**
 * Repaints each area like fresh paint: the broad light and shadow of the photo are kept (so the
 * house still looks like it's standing in the same light), board lines and edges keep a little of
 * their texture, and peeling flecks and rough patches are mostly smoothed away.
 */
export function render(orig: ImageData, areas: PaintArea[], out: ImageData, highlight: number | null) {
  const s = orig.data, d = out.data;
  d.set(s);
  for (const a of areas) {
    const m = a.mask;
    if (!a.color) {
      // Selected but not coloured yet: a light blue wash with a crisp outline, so it's obvious what's picked.
      if (a.id === highlight) {
        const w = orig.width;
        for (let p = 0; p < m.length; p++) {
          if (!m[p]) continue;
          const k = p * 4, x = p % w;
          let edge = false;
          for (let r = 1; r <= 2 && !edge; r++) edge = (x >= r && !m[p - r]) || (x < w - r && !m[p + r]) || (p >= r * w && !m[p - r * w]) || (p < m.length - r * w && !m[p + r * w]);
          if (edge) { d[k] = 30; d[k + 1] = 110; d[k + 2] = 235; }
          else { d[k] = d[k] * 0.62 + 42 * 0.38; d[k + 1] = d[k + 1] * 0.62 + 120 * 0.38; d[k + 2] = d[k + 2] * 0.62 + 235 * 0.38; }
        }
      }
      continue;
    }
    const { shade, mean } = shadingFor(orig, m);
    const [tr, tg, tb] = hexToRgb(a.color.hex);
    for (let p = 0; p < m.length; p++) {
      if (!m[p]) continue;
      const k = p * 4;
      const l = lum(s[k], s[k + 1], s[k + 2]);
      const S = Math.max(shade[p], 1);
      const light = Math.pow(S / mean, 0.85);
      // Fresh paint: keep only a hint of the fine texture (board lines, edges), not the peeling or scraping.
      const detail = Math.pow(Math.min(1.08, Math.max(0.88, l / S)), 0.22);
      const f = light * detail;
      d[k] = Math.min(255, tr * f); d[k + 1] = Math.min(255, tg * f); d[k + 2] = Math.min(255, tb * f);
    }
  }
}

/** Light overlay for a hover preview (desktop) on a transparent canvas. */
export function previewOverlay(mask: Uint8Array, out: ImageData) {
  const d = out.data;
  d.fill(0);
  for (let p = 0; p < mask.length; p++) if (mask[p]) { const k = p * 4; d[k] = 42; d[k + 1] = 98; d[k + 2] = 196; d[k + 3] = 110; }
}

/**
 * The recognition model has no "roof" label (roofs come back as "house"). A roof is a grey or brown
 * surface with sky or trees directly above most of its top edge; siding and trim almost never are.
 */
export function looksLikeRoof(piece: Uint8Array, background: Uint8Array, img: ImageData) {
  const { width: w, height: h, data } = img;
  let n = 0, lsum = 0, csum = 0, ysum = 0;
  const topRow = new Int32Array(w).fill(-1);
  for (let p = 0; p < piece.length; p++) {
    if (!piece[p]) continue;
    const k = p * 4, l = lum(data[k], data[k + 1], data[k + 2]), x = p % w, y = (p - x) / w;
    n++; lsum += l; csum += Math.abs(data[k + 2] - l) + Math.abs(data[k] - l); ysum += y;
    if (topRow[x] < 0) topRow[x] = y;
  }
  if (!n) return false;
  // Look straight up from the top edge of each column: sky or trees just above means a roof line.
  let cols = 0, open = 0;
  for (let x = 0; x < w; x++) {
    const y = topRow[x];
    if (y < 0) continue;
    cols++;
    for (let d = 1; d <= 14; d++) { const yy = y - d; if (yy < 0) break; if (background[yy * w + x]) { open++; break; } }
  }
  return cols > 0 && open / cols > 0.5 && lsum / n < 150 && csum / n / 2 < 22 && ysum / n / h < 0.6;
}

/**
 * The whole roof, worked out once per photo so no tap can spread onto it. Starting just below the
 * top edge of the building in every column, it takes the typical roof colour (the middle of those
 * samples) and grows through building pixels of that colour. Given up (null) when it doesn't look
 * like a roof: too colourful, too light, or more than half the building.
 */
export function findRoof(img: ImageData, kinds: Uint8Array, buildingKind: number): Uint8Array | null {
  const { width: w, height: h, data } = img;
  const seeds: number[] = [];
  let building = 0;
  for (let p = 0; p < kinds.length; p++) if (kinds[p] === buildingKind) building++;
  for (let x = 0; x < w; x += 2) {
    let y = 0;
    while (y < h && kinds[y * w + x] !== buildingKind) y++;
    const yy = y + Math.max(3, Math.round(h * 0.006));
    if (yy < h && kinds[yy * w + x] === buildingKind) seeds.push(yy * w + x);
  }
  if (seeds.length < 10 || !building) return null;
  const ls = seeds.map((p) => { const k = p * 4; return lum(data[k], data[k + 1], data[k + 2]); }).sort((a, b) => a - b);
  const midL = ls[ls.length >> 1];
  const mid = seeds.find((p) => { const k = p * 4; return Math.abs(lum(data[k], data[k + 1], data[k + 2]) - midL) < 0.5; }) ?? seeds[0];
  const s = seedAt(img, mid % w, Math.floor(mid / w));
  const k0 = (s.y * w + s.x) * 4, chroma = (Math.abs(data[k0 + 2] - s.y0) + Math.abs(data[k0] - s.y0)) / 2;
  if (s.y0 > 170 || chroma > 24) return null;
  const roof = new Uint8Array(w * h), stack = new Int32Array(w * h), t2 = 20 * 20;
  let top = 0, size = 0;
  for (const p of seeds) if (!far(data, p * 4, s, t2)) { roof[p] = 1; stack[top++] = p; }
  while (top) {
    const p = stack[--top]; size++;
    const x = p % w;
    for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
      if (q < 0 || q >= roof.length || roof[q] || kinds[q] !== buildingKind || far(data, q * 4, s, t2)) continue;
      roof[q] = 1; stack[top++] = q;
    }
  }
  if (size < building * 0.04 || size > building * 0.5) return null;
  return closeGaps(roof, w, h, 2);
}

// ---------- Exact outlines from the tap-to-select model (SlimSAM) ----------

export type Shape = { size: number; x0: number; y0: number; x1: number; y1: number; fill: number; aspect: number };
export function shapeOf(mask: Uint8Array, w: number): Shape {
  let size = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    size++;
    const x = p % w, y = (p - x) / w;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const bw = Math.max(1, x1 - x0 + 1), bh = Math.max(1, y1 - y0 + 1);
  return { size, x0, y0, x1, y1, fill: size / (bw * bh), aspect: bw / bh };
}

/** One model mask (at the model's size) scaled to the photo's size. */
export function scaleMask(bits: Uint8Array, offset: number, mw: number, mh: number, w: number, h: number) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const my = Math.min(mh - 1, Math.floor((y * mh) / h)) * mw;
    for (let x = 0; x < w; x++) if (bits[offset + my + Math.min(mw - 1, Math.floor((x * mw) / w))]) out[y * w + x] = 1;
  }
  return out;
}

/**
 * The model gives three outlines per tap (small, middle, large: e.g. one board, the whole wall, the
 * whole house). Take the largest one that is mostly the colour you tapped and isn't mostly sky,
 * trees or roof. Returns the chosen mask with blocked pixels removed, or null.
 */
export function chooseOutline(cands: Uint8Array[], img: ImageData, seed: Seed, tol: number, blocked: Uint8Array | null) {
  const t2 = (tol * 1.7) ** 2, n = img.width * img.height;
  let best: Uint8Array | null = null, bestSize = 0;
  for (const m of cands) {
    let size = 0, like = 0, bad = 0;
    for (let p = 0; p < n; p++) {
      if (!m[p]) continue;
      size++;
      if (blocked && blocked[p]) bad++;
      else if (!far(img.data, p * 4, seed, t2)) like++;
    }
    if (!size || bad / size > 0.2 || like / size < 0.6 || size > n * 0.6) continue;
    if (size > bestSize) { best = m; bestSize = size; }
  }
  if (!best) return null;
  const out = best.slice();
  if (blocked) for (let p = 0; p < n; p++) if (blocked[p]) out[p] = 0;
  return out;
}

export type TapKind = 'surface' | 'object' | 'network';
export const tapKind = (s: Shape, n: number): TapKind => (s.size >= n * 0.03 && s.fill >= 0.3 ? 'surface' : s.fill >= 0.55 ? 'object' : 'network');

/**
 * Other pieces of the photo that match the tapped one: the same colour (raw), and for objects the
 * same size and shape too. Returns them as one mask plus a point inside each (for exact outlines).
 */
export function matchingPieces(raw: Uint8Array, w: number, h: number, ref: Uint8Array, refShape: Shape, kind: TapKind, minArea: number) {
  const n = w * h;
  const { lab, sizes } = components(closeGaps(raw, w, h, 2), w, h, 1);
  const L = sizes.length, x0 = new Int32Array(L).fill(w), y0 = new Int32Array(L).fill(h), x1 = new Int32Array(L), y1 = new Int32Array(L), overlap = new Int32Array(L), pick = new Int32Array(L).fill(-1);
  for (let p = 0; p < n; p++) {
    const l = lab[p];
    if (!l) continue;
    const x = p % w, y = (p - x) / w;
    if (x < x0[l]) x0[l] = x; if (x > x1[l]) x1[l] = x; if (y < y0[l]) y0[l] = y; if (y > y1[l]) y1[l] = y;
    if (ref[p]) overlap[l]++;
  }
  const keep = new Uint8Array(L);
  for (let l = 1; l < L; l++) {
    if (overlap[l] > sizes[l] * 0.3) continue; // that's the tapped piece itself
    const bw = x1[l] - x0[l] + 1, bh = y1[l] - y0[l] + 1, fill = sizes[l] / (bw * bh);
    if (kind === 'surface') keep[l] = sizes[l] >= Math.max(minArea, n * 0.003) ? 1 : 0;
    else if (kind === 'network') keep[l] = sizes[l] >= minArea ? 1 : 0;
    else {
      const ratio = sizes[l] / refShape.size, ar = bw / bh / refShape.aspect;
      keep[l] = ratio >= 0.45 && ratio <= 2 && fill >= 0.5 && ar >= 0.6 && ar <= 1.65 ? 1 : 0;
    }
  }
  const mask = new Uint8Array(n), points: [number, number][] = [], sizesOut: number[] = [];
  // A point inside each kept piece: the pixel nearest the middle of its box.
  const best = new Float64Array(L).fill(Infinity);
  for (let p = 0; p < n; p++) {
    const l = lab[p];
    if (!l || !keep[l]) continue;
    mask[p] = 1;
    const x = p % w, y = (p - x) / w, d = (x - (x0[l] + x1[l]) / 2) ** 2 + (y - (y0[l] + y1[l]) / 2) ** 2;
    if (d < best[l]) { best[l] = d; pick[l] = p; }
  }
  for (let l = 1; l < L; l++) if (keep[l] && pick[l] >= 0) { points.push([pick[l] % w, Math.floor(pick[l] / w)]); sizesOut.push(sizes[l]); }
  return { mask, points, sizes: sizesOut };
}

/**
 * For a big surface (wall, deck floor, siding): the largest model outline that is mostly made of the
 * colour-matched surface. It fills the bits that sun or shade made look different. Null if none fits.
 */
export function surfaceOutline(cands: Uint8Array[], byColour: Uint8Array, blocked: Uint8Array | null) {
  const n = byColour.length;
  let best: Uint8Array | null = null, bestSize = 0;
  for (const m of cands) {
    let size = 0, inside = 0, bad = 0;
    for (let p = 0; p < n; p++) {
      if (!m[p]) continue;
      size++;
      if (blocked && blocked[p]) bad++;
      else if (byColour[p]) inside++;
    }
    if (!size || size > n * 0.6 || bad / size > 0.1 || inside / size < 0.45) continue;
    if (size > bestSize) { best = m; bestSize = size; }
  }
  return best;
}

// ---------- Automatic parts (owner, 2026-12-15: "send a photo, click house, trim, windows… and it
// changes the colour") ----------

export type PartSeed = { category: string; x: number; y: number; only?: boolean };

const keyOf = (r: number, g: number, b: number) => {
  const y = lum(r, g, b), n = 180 / (y + 20);
  return `${Math.round(y / 22)}:${Math.round(((b - y) * n) / 14)}:${Math.round(((r - y) * n) / 14)}`;
};

/** The most common colour in a region, and a point in the middle of it. */
function mainColourPoint(img: ImageData, region: (p: number) => boolean, skip?: (key: string) => boolean): [number, number] | null {
  const { width: w, height: h, data } = img;
  const count = new Map<string, number>();
  for (let p = 0; p < w * h; p += 3) if (region(p)) { const k = p * 4, key = keyOf(data[k], data[k + 1], data[k + 2]); count.set(key, (count.get(key) ?? 0) + 1); }
  let best = '', most = 0;
  for (const [k, v] of count) if (v > most && !skip?.(k)) { most = v; best = k; }
  if (!most) return null;
  // Of the pixels with that colour, the one whose neighbourhood is most the same colour (deep inside the surface).
  let pick = -1, score = -1;
  for (let p = 0; p < w * h; p += 7) {
    if (!region(p)) continue;
    const k = p * 4;
    if (keyOf(data[k], data[k + 1], data[k + 2]) !== best) continue;
    const x = p % w, y = (p - x) / w;
    let s = 0;
    for (let dy = -12; dy <= 12; dy += 6) for (let dx = -12; dx <= 12; dx += 6) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const q = (yy * w + xx) * 4;
      if (region(yy * w + xx) && keyOf(data[q], data[q + 1], data[q + 2]) === best) s++;
    }
    if (s > score) { score = s; pick = p; }
  }
  return pick < 0 ? null : [pick % w, Math.floor(pick / w)];
}

type Piece = { size: number; x0: number; y0: number; x1: number; y1: number; mid: number };
function pieces(mask: Uint8Array, w: number, h: number): Piece[] {
  const { lab, sizes } = components(closeGaps(mask, w, h, 1), w, h, 1);
  const out: Piece[] = sizes.map((size) => ({ size, x0: w, y0: h, x1: 0, y1: 0, mid: -1 }));
  for (let p = 0; p < lab.length; p++) {
    const l = lab[p];
    if (!l) continue;
    const x = p % w, y = (p - x) / w, o = out[l];
    if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x; if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y;
  }
  // A pixel of each piece near its middle.
  for (let p = 0; p < lab.length; p++) {
    const l = lab[p];
    if (!l || out[l].mid >= 0) continue;
    const o = out[l], x = p % w, y = (p - x) / w;
    if (Math.abs(y - (o.y0 + o.y1) / 2) <= 2 && Math.abs(x - (o.x0 + o.x1) / 2) <= Math.max(2, (o.x1 - o.x0) / 4)) o.mid = p;
  }
  return out.slice(1).filter((o) => o.mid >= 0);
}

/**
 * Where to "tap" for each paintable part, found automatically. House: siding (the building's most
 * common colour), trim (the biggest light piece), shutters (several dark, tall pieces of similar size)
 * and the door (a tall piece near the bottom middle). Deck: floor and railings. Room: walls, ceiling.
 */
export function findParts(img: ImageData, blocked: Uint8Array, kinds: Uint8Array, scene: 'house' | 'deck' | 'room' | 'unknown'): PartSeed[] {
  const { width: w, height: h, data } = img;
  const n = w * h, seeds: PartSeed[] = [];
  const Y = (p: number) => lum(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]);
  const chroma = (p: number) => { const k = p * 4, l = Y(p); return (Math.abs(data[k + 2] - l) + Math.abs(data[k] - l)) / 2; };
  const light = (p: number) => Y(p) > 180 && chroma(p) < 20;

  if (scene === 'room') {
    const wall = mainColourPoint(img, (p) => kinds[p] === 1 && !blocked[p]);
    if (wall) seeds.push({ category: 'Walls', x: wall[0], y: wall[1] });
    const ceil = mainColourPoint(img, (p) => kinds[p] === 4 && !blocked[p]);
    if (ceil) seeds.push({ category: 'Ceiling', x: ceil[0], y: ceil[1] });
    return seeds;
  }
  // Decks: sun, shade and railings in front of the camera make automatic picking unreliable, so the
  // visitor taps the boards and the railings (the looks still apply to whatever they tapped).
  if (scene === 'deck') return seeds;
  const inHouse = (p: number) => kinds[p] === 1 && !blocked[p];
  let bx0 = w, bx1 = 0, by0 = h, by1 = 0;
  for (let p = 0; p < n; p++) if (inHouse(p)) { const x = p % w, y = (p - x) / w; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
  if (bx1 <= bx0) return seeds;
  const siding = mainColourPoint(img, (p) => inHouse(p) && !light(p) && Y(p) > 60);
  const sidingWhite = !siding ? mainColourPoint(img, inHouse) : null;
  const s = siding ?? sidingWhite;
  if (s) seeds.push({ category: 'Siding', x: s[0], y: s[1] });

  // Trim: the biggest light piece on the house (unless the siding itself is light).
  if (siding) {
    const lm = new Uint8Array(n);
    for (let p = 0; p < n; p++) if (inHouse(p) && light(p)) lm[p] = 1;
    const big = pieces(lm, w, h).sort((a, b) => b.size - a.size)[0];
    if (big && big.size > n * 0.003) seeds.push({ category: 'Trim', x: big.mid % w, y: Math.floor(big.mid / w) });
  }

  // Everything on the house that is neither siding-coloured nor light: shutters, the door, glass.
  // "Siding-coloured" is a tolerant match (shade and peeling included), not an exact colour.
  const sseed = s ? seedAt(img, s[0], s[1]) : null;
  const other = new Uint8Array(n), dark = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    if (!inHouse(p) || light(p)) continue;
    if (!sseed || far(data, p * 4, sseed, 30 * 30)) other[p] = 1;
    if (Y(p) < 85 && chroma(p) < 26) dark[p] = 1;
  }
  const shape = (o: Piece) => { const bw = o.x1 - o.x0 + 1, bh = o.y1 - o.y0 + 1; return { ...o, bw, bh, fill: o.size / (bw * bh), aspect: bw / bh }; };
  const ps = pieces(other, w, h).map(shape).filter((o) => o.size > n * 0.0015 && o.size < n * 0.05 && o.fill > 0.5);
  const darkPs = pieces(dark, w, h).map(shape).filter((o) => o.size > n * 0.001 && o.size < n * 0.03 && o.fill > 0.55);
  const houseW = bx1 - bx0, houseH = by1 - by0;
  // Door: tall, near the bottom, near the middle; the biggest such piece.
  const midX = (bx0 + bx1) / 2;
  const door = [...ps, ...darkPs].filter((o) => o.aspect > 0.25 && o.aspect < 0.8 && o.y1 > by0 + houseH * 0.7
    && Math.abs((o.x0 + o.x1) / 2 - midX) < houseW * 0.1)
    .sort((a, b) => Math.abs((a.x0 + a.x1) / 2 - midX) - Math.abs((b.x0 + b.x1) / 2 - midX))[0];
  if (door) seeds.push({ category: 'Doors', x: door.mid % w, y: Math.floor(door.mid / w), only: true });
  // Shutters: at least two tall, similar pieces that aren't the door; the most common size wins.
  const doorBox = door ? [door.x0, door.y0, door.x1, door.y1] : null;
  const tall = darkPs.filter((o) => o.aspect < 0.62 && !(doorBox && o.x0 >= doorBox[0] - 4 && o.x1 <= doorBox[2] + 4 && o.y0 >= doorBox[1] - 4 && o.y1 <= doorBox[3] + 4));
  let bestGroup: typeof tall = [];
  for (const a of tall) {
    const g = tall.filter((b) => b.size / a.size > 0.6 && b.size / a.size < 1.6);
    if (g.length > bestGroup.length) bestGroup = g;
  }
  if (bestGroup.length >= 2) {
    const a = bestGroup.sort((p, q) => q.size - p.size)[0];
    seeds.push({ category: 'Shutters', x: a.mid % w, y: Math.floor(a.mid / w) });
  }
  return seeds;
}
