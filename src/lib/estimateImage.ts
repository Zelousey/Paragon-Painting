'use client';

import { mainPhone, site } from '@/content/site';

// "Save my estimate" (owner, 2026-12-17): a branded picture of the preliminary estimate that the customer
// can keep or share. The disclaimer is large and boxed so the picture can't pass for a quote.

export type EstimateImage = {
  name: string; refNo: string; low: number; high: number; types: string[];
  lines: { label: string; value: string }[]; recs: { area: string; product: string }[]; notIncluded: string[];
};

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const IMAGE_DISCLAIMER =
  'This is an automated preliminary estimate based only on the details and photos sent online. It is not a quote, a contract or a guaranteed price. Your final price is set in a written quote after we look at the project in person: measurements, surface condition, preparation and repairs, materials and access can all change it.';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(' '); const out: string[] = []; let line = '';
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}
const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

/** Draws the estimate picture (1080 × 1350, a phone-friendly portrait). */
export async function drawEstimate(e: EstimateImage): Promise<HTMLCanvasElement> {
  await document.fonts?.ready;
  const W = 1080, P = 72;
  const c = document.createElement('canvas'); c.width = W;
  // The height fits the content: measure the disclaimer and the rows first.
  const m = c.getContext('2d')!;
  m.font = '400 27px "Source Sans 3", system-ui, sans-serif';
  const dlLines = wrap(m, IMAGE_DISCLAIMER, W - 2 * P - 56).length;
  const rowCount = Math.min(e.lines.length, 7) + Math.min(e.recs.length, 2);
  const H = Math.max(1350, 640 + rowCount * 42 + (e.notIncluded.length ? 110 : 0) + 60 + (90 + dlLines * 36) + 60 + 110);
  c.height = H;
  const ctx = c.getContext('2d')!;
  const navy = '#0a2148', blue = '#2a62c4', ink = '#0e1a2e', muted = '#5b6778';
  const display = '"Archivo", system-ui, sans-serif', sans = '"Source Sans 3", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);

  // Header: logo on navy.
  ctx.fillStyle = navy; ctx.fillRect(0, 0, W, 250);
  try {
    const logo = await loadImg('/brand/paragon-logo-800.webp');
    const lw = 460, lh = (logo.height / logo.width) * lw;
    ctx.drawImage(logo, P, (250 - lh) / 2, lw, lh);
  } catch { ctx.fillStyle = '#fff'; ctx.font = `800 64px ${display}`; ctx.fillText('Paragon Painting', P, 150); }
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff';
  ctx.font = `700 30px ${display}`; ctx.fillText('Preliminary estimate', W - P, 110);
  ctx.font = `400 26px ${sans}`; ctx.fillStyle = '#c9d6ee';
  ctx.fillText(new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), W - P, 150);
  if (e.refNo) ctx.fillText(e.refNo, W - P, 186);
  ctx.textAlign = 'left';

  // The range.
  let y = 330;
  ctx.fillStyle = blue; ctx.font = `700 28px ${sans}`;
  ctx.fillText(`ESTIMATED RANGE${e.name ? ` FOR ${e.name.toUpperCase()}` : ''}`, P, y);
  y += 100; ctx.fillStyle = navy; ctx.font = `800 96px ${display}`;
  ctx.fillText(`${money(e.low)} – ${money(e.high)}`, P, y);
  y += 50; ctx.fillStyle = muted; ctx.font = `600 28px ${sans}`;
  ctx.fillText('An estimate, not a final price. See the note below.', P, y);

  // Project details.
  y += 60; ctx.strokeStyle = '#d3dbe6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(P, y); ctx.lineTo(W - P, y); ctx.stroke();
  y += 52; ctx.fillStyle = ink; ctx.font = `700 32px ${display}`; ctx.fillText(e.types.join(' + '), P, y);
  ctx.font = `400 27px ${sans}`;
  const rows = [...e.lines.slice(0, 7).map((l) => [l.label, l.value]), ...e.recs.slice(0, 2).map((r) => [`Recommended (${r.area.toLowerCase()})`, r.product])];
  for (const [k, v] of rows) {
    y += 42;
    ctx.fillStyle = muted; ctx.fillText(k, P, y);
    ctx.fillStyle = ink; ctx.textAlign = 'right';
    const val = wrap(ctx, v, 520)[0] + (wrap(ctx, v, 520).length > 1 ? '…' : '');
    ctx.fillText(val, W - P, y); ctx.textAlign = 'left';
  }
  if (e.notIncluded.length) { y += 46; ctx.fillStyle = muted; ctx.font = `italic 400 25px ${sans}`; for (const l of wrap(ctx, `Checked on site: ${e.notIncluded.join(' ')}`, W - 2 * P).slice(0, 2)) { ctx.fillText(l, P, y); y += 32; } }

  // The disclaimer: big, boxed, impossible to miss.
  ctx.font = `400 27px ${sans}`;
  const dl = wrap(ctx, IMAGE_DISCLAIMER, W - 2 * P - 56);
  const boxH = 90 + dl.length * 36;
  const by = Math.max(y + 50, H - 150 - boxH);
  ctx.fillStyle = '#fff6dc'; ctx.fillRect(P, by, W - 2 * P, boxH);
  ctx.fillStyle = '#c9971c'; ctx.fillRect(P, by, 8, boxH);
  ctx.fillStyle = '#5c4300'; ctx.font = `800 32px ${display}`; ctx.fillText('This is not a quote or a final price', P + 32, by + 52);
  ctx.font = `400 27px ${sans}`; dl.forEach((l, i) => ctx.fillText(l, P + 32, by + 96 + i * 36));

  // Footer: contact.
  ctx.fillStyle = navy; ctx.fillRect(0, H - 110, W, 110);
  ctx.fillStyle = '#ffffff'; ctx.font = `700 30px ${display}`; ctx.fillText(site.name, P, H - 50);
  ctx.textAlign = 'right'; ctx.font = `600 28px ${sans}`; ctx.fillText(`${mainPhone.display}  ·  ${site.email}`, W - P, H - 50);
  ctx.textAlign = 'left';
  return c;
}

/** Saves the picture: the share sheet on phones ("Save image" puts it in Photos), a download elsewhere. */
export async function saveEstimateImage(e: EstimateImage) {
  const canvas = await drawEstimate(e);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  if (!blob) throw new Error('Could not make the picture.');
  const file = new File([blob], `Paragon-estimate${e.refNo ? `-${e.refNo}` : ''}.png`, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] }) && window.matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: 'My Paragon Painting estimate' }); return; } catch (err) { if ((err as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
