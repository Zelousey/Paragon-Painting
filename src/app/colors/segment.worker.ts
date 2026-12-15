// Runs the colour tool's two recognition models in a background thread so the page stays responsive.
// The photo never leaves the device: only the model files are downloaded (once; the browser caches them).
//  1. SegFormer-B0 (ADE20K, 4.4 MB): what each part of the photo is (sky, tree, grass, house…), used to
//     refuse things that aren't painted.
//  2. SlimSAM (14 MB): "tap an object, get its exact outline" – the shutter, the door, the trim board.
import { AutoProcessor, RawImage, SamModel, env, pipeline } from '@huggingface/transformers';

env.allowLocalModels = false;

type Seg = (img: RawImage) => Promise<{ label: string; mask: { data: Uint8Array | Uint8ClampedArray; width: number; height: number } }[]>;
type Tensor = { data: ArrayLike<number>; dims: number[] };
let seg: Promise<Seg> | null = null;
let sam: Promise<{ model: SamModel; proc: Awaited<ReturnType<typeof AutoProcessor.from_pretrained>> }> | null = null;
let current: { id: number; img: RawImage; emb: Record<string, unknown>; inputs: Record<string, unknown> } | null = null;

const post = (m: unknown, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

function loadSam() {
  sam ??= (async () => ({
    model: (await SamModel.from_pretrained('Xenova/slimsam-77-uniform', { dtype: 'q8' })) as SamModel,
    proc: await AutoProcessor.from_pretrained('Xenova/slimsam-77-uniform'),
  }))();
  return sam;
}

type Msg =
  | { type: 'image'; id: number; width: number; height: number; data: Uint8ClampedArray; samWidth: number; samHeight: number; samData: Uint8ClampedArray }
  | { type: 'click'; id: number; req: number; points: [number, number][] };

self.onmessage = async (e: MessageEvent<Msg>) => {
  const m = e.data;
  if (m.type === 'image') {
    try {
      seg ??= pipeline('image-segmentation', 'Xenova/segformer-b0-finetuned-ade-512-512', {
        dtype: 'q8',
        progress_callback: (p: { status?: string; progress?: number; file?: string }) => {
          if (p.status === 'progress' && p.file?.endsWith('.onnx')) post({ type: 'progress', id: m.id, pct: Math.round(p.progress ?? 0) });
        },
      }) as unknown as Promise<Seg>;
      const run = await seg;
      const out = await run(new RawImage(m.data, m.width, m.height, 4).rgb());
      const labels = out.map((o) => o.label);
      const mw = out[0]?.mask.width ?? m.width, mh = out[0]?.mask.height ?? m.height;
      const cls = new Uint8Array(mw * mh).fill(255);
      out.forEach((o, i) => { const d = o.mask.data; for (let p = 0; p < d.length; p++) if (d[p]) cls[p] = i; });
      post({ type: 'done', id: m.id, labels, cls, width: mw, height: mh }, [cls.buffer]);
    } catch (err) {
      post({ type: 'error', id: m.id, message: String(err) });
      return;
    }
    // Then the outline model: work out the photo's "embedding" once; each tap is quick after that.
    try {
      const { model, proc } = await loadSam();
      const img = new RawImage(m.samData, m.samWidth, m.samHeight, 4).rgb();
      const inputs = await proc(img);
      const emb = await model.get_image_embeddings(inputs);
      current = { id: m.id, img, emb, inputs };
      post({ type: 'samReady', id: m.id });
    } catch (err) {
      post({ type: 'samError', id: m.id, message: String(err) });
    }
    return;
  }
  if (m.type === 'click') {
    try {
      if (!current || current.id !== m.id) throw new Error('not ready');
      const { model, proc } = await loadSam();
      // One prompt per point, all in one run: input_points [1, n, 1, 2].
      const pin = await proc(current.img, { input_points: [m.points.map((p) => [p])], input_labels: [m.points.map(() => [1])] });
      const o = await model({ ...current.emb, input_points: pin.input_points, input_labels: pin.input_labels }) as { pred_masks: Tensor; iou_scores: Tensor };
      const masks = (await (proc as unknown as { post_process_masks: (...a: unknown[]) => Promise<Tensor[]> }).post_process_masks(o.pred_masks, pin.original_sizes, pin.reshaped_input_sizes))[0]; // [n, 3, H, W]
      const [n, k, H, W] = masks.dims;
      const bits = new Uint8Array(n * k * H * W);
      for (let i = 0; i < bits.length; i++) bits[i] = masks.data[i] ? 1 : 0;
      const scores = Float32Array.from(o.iou_scores.data as ArrayLike<number>);
      post({ type: 'masks', id: m.id, req: m.req, n, k, width: W, height: H, bits, scores }, [bits.buffer, scores.buffer]);
    } catch (err) {
      post({ type: 'masks', id: m.id, req: m.req, error: String(err) });
    }
  }
};
