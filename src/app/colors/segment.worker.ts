// Runs the recognition model (SegFormer-B0 trained on ADE20K, about 4.4 MB) in a background thread so
// the page stays responsive. The photo never leaves the device: only the model files are downloaded
// (once; the browser caches them).
import { pipeline, env, RawImage } from '@huggingface/transformers';

env.allowLocalModels = false;

type Seg = (img: RawImage) => Promise<{ label: string; mask: { data: Uint8Array | Uint8ClampedArray; width: number; height: number } }[]>;
let seg: Promise<Seg> | null = null;

self.onmessage = async (e: MessageEvent<{ id: number; width: number; height: number; data: Uint8ClampedArray }>) => {
  const { id, width, height, data } = e.data;
  try {
    seg ??= pipeline('image-segmentation', 'Xenova/segformer-b0-finetuned-ade-512-512', {
      dtype: 'q8',
      progress_callback: (p: { status?: string; progress?: number; file?: string }) => {
        if (p.status === 'progress' && p.file?.endsWith('.onnx')) self.postMessage({ type: 'progress', id, pct: Math.round(p.progress ?? 0) });
      },
    }) as unknown as Promise<Seg>;
    const run = await seg;
    const out = await run(new RawImage(data, width, height, 4).rgb());
    const labels = out.map((o) => o.label);
    const mw = out[0]?.mask.width ?? width, mh = out[0]?.mask.height ?? height;
    const cls = new Uint8Array(mw * mh).fill(255);
    out.forEach((o, i) => { const m = o.mask.data; for (let p = 0; p < m.length; p++) if (m[p]) cls[p] = i; });
    (self as unknown as Worker).postMessage({ type: 'done', id, labels, cls, width: mw, height: mh }, [cls.buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', id, message: String(err) });
  }
};
