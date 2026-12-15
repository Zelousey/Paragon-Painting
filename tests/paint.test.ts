import { describe, expect, it } from 'vitest';
import { cleanSelection, looksLikeRoof, matchAll, seedAt } from '../src/app/colors/paint';

// Plain stand-in for the browser's ImageData.
const img = (w: number, h: number, paint: (x: number, y: number) => [number, number, number]) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = paint(x, y); const k = (y * w + x) * 4; data[k] = r; data[k + 1] = g; data[k + 2] = b; data[k + 3] = 255; }
  return { width: w, height: h, data, colorSpace: 'srgb' } as ImageData;
};
const YELLOW: [number, number, number] = [220, 205, 150], WHITE: [number, number, number] = [245, 245, 245], BLACK: [number, number, number] = [30, 30, 32];
const count = (m: Uint8Array) => m.reduce((s, v) => s + v, 0);

describe('colour tool selection', () => {
  it('covers small peeling patches on a wall but leaves a window out', () => {
    const w = 100, h = 100;
    const im = img(w, h, (x, y) => (x >= 40 && x < 60 && y >= 40 && y < 60 ? WHITE : (x === 20 && y === 20) || (x === 21 && y === 20) ? WHITE : YELLOW));
    const s = seedAt(im, 5, 5);
    const raw = matchAll(im, s, 18, null);
    expect(raw[20 * w + 20]).toBe(0);
    const sel = cleanSelection(raw, w, h, { tap: 5 * w + 5, only: false, minArea: 4, holeMax: 1000, blocked: null });
    expect(sel[20 * w + 20]).toBe(1); // fleck filled
    expect(sel[50 * w + 50]).toBe(0); // the 400-pixel "window" stays out
  });

  it('one tap on a shutter picks the other shutters but not a much bigger door', () => {
    const w = 400, h = 200; // shutters are small next to the whole photo, as in real life
    const shutter = (x: number, y: number) => y >= 10 && y < 40 && ((x >= 10 && x < 18) || (x >= 40 && x < 48) || (x >= 70 && x < 78));
    const door = (x: number, y: number) => x >= 95 && x < 115 && y >= 5 && y < 55;
    const im = img(w, h, (x, y) => (shutter(x, y) || door(x, y) ? BLACK : YELLOW));
    const s = seedAt(im, 13, 20);
    const sel = cleanSelection(matchAll(im, s, 18, null), w, h, { tap: 20 * w + 13, only: false, minArea: 4, holeMax: 50, blocked: null });
    expect(sel[20 * w + 44]).toBe(1);
    expect(sel[20 * w + 74]).toBe(1);
    expect(sel[30 * w + 105]).toBe(0);
    expect(count(sel)).toBe(3 * 8 * 30);
  });

  it('"only the piece I tap" keeps just that piece', () => {
    const w = 60, h = 20;
    const im = img(w, h, (x) => (x < 20 || x >= 40 ? WHITE : YELLOW));
    const s = seedAt(im, 5, 10);
    const sel = cleanSelection(matchAll(im, s, 18, null), w, h, { tap: 10 * w + 5, only: true, minArea: 4, holeMax: 10, blocked: null });
    expect(sel[10 * w + 5]).toBe(1);
    expect(sel[10 * w + 50]).toBe(0);
  });

  it('never selects blocked pixels (sky, trees, grass)', () => {
    const w = 40, h = 40;
    const im = img(w, h, () => WHITE);
    const blocked = new Uint8Array(w * h);
    for (let p = 0; p < w * 20; p++) blocked[p] = 1; // top half is "sky"
    const sel = matchAll(im, seedAt(im, 20, 30), 18, blocked);
    expect(sel[5 * w + 5]).toBe(0);
    expect(sel[30 * w + 5]).toBe(1);
  });

  it('recognises a grey roof under the sky, but not siding under a roof', () => {
    const w = 50, h = 60;
    const GREY: [number, number, number] = [90, 90, 92];
    const im = img(w, h, (_x, y) => (y < 15 ? [200, 215, 235] : y < 30 ? GREY : YELLOW));
    const sky = new Uint8Array(w * h);
    for (let p = 0; p < w * 15; p++) sky[p] = 1;
    const roof = new Uint8Array(w * h), siding = new Uint8Array(w * h);
    for (let y = 15; y < 30; y++) for (let x = 0; x < w; x++) roof[y * w + x] = 1;
    for (let y = 30; y < 60; y++) for (let x = 0; x < w; x++) siding[y * w + x] = 1;
    expect(looksLikeRoof(roof, sky, im)).toBe(true);
    expect(looksLikeRoof(siding, sky, im)).toBe(false);
  });
});
