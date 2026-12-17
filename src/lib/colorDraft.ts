'use client';

import type { MakeoverScene } from '../../shared/makeover';

// The colour tool's photo and choices, kept in this browser (the estimate's "see it in a new color"
// pop-up starts one too, then opens the tool).
const MAX_SIDE = 1280;
const DRAFT = 'paragon.makeoverDraft';

export type Photo = { url: string; base64: string; mime: 'image/jpeg'; w: number; h: number };
export type Draft = { photo: Photo; scene: MakeoverScene; picks: Record<string, string | null> };

/** Opens the photo (turned the right way up) and shrinks it to at most 1280 px as a JPEG. */
export async function preparePhoto(source: Blob | string): Promise<Photo> {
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

export const saveDraft = (d: Draft) => { try { localStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* full or private mode */ } };
export const loadDraft = (): Draft | null => { try { const v = localStorage.getItem(DRAFT); return v ? (JSON.parse(v) as Draft) : null; } catch { return null; } };
export const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch { /* ignore */ } };
