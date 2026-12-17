// Google retires Gemini model versions (2.5 Flash and 2.5 Flash Image were retired in October 2026, which
// stopped voice and the colour makeover with "AI-MODEL"). Each feature lists models newest-first after
// the configured one; the first that exists is remembered for the life of the server instance.
// Plain code with no server packages, so the website build and the tests can use it too.

const working = new Map<string, string>();

const missing = (e: unknown) => /NOT_FOUND|404|not found|was not found|does not exist|is not supported|retired|deprecated/i.test(String(e));

type Log = (event: 'in-use' | 'unavailable', detail: Record<string, unknown>) => void;

export async function withModel<T>(feature: string, candidates: string[], run: (model: string) => Promise<T>, log: Log = () => {}): Promise<{ result: T; model: string }> {
  const list = [...new Set([working.get(feature), ...candidates].filter((m): m is string => !!m && m !== 'fake'))];
  let last: unknown;
  for (const model of list) {
    try {
      const result = await run(model);
      if (working.get(feature) !== model) { working.set(feature, model); log('in-use', { feature, model }); }
      return { result, model };
    } catch (e) {
      last = e;
      if (!missing(e)) throw e;
      if (working.get(feature) === model) working.delete(feature);
      log('unavailable', { feature, model, e: String(e).slice(0, 300) });
    }
  }
  throw last ?? new Error('NOT_FOUND: no model configured');
}

/** Text models for the voice walk-through, newest first (Google's listed replacements for 2.5 Flash). */
export const TEXT_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
/** Image models for the colour makeover (the successor of 2.5 Flash Image first). */
export const IMAGE_MODELS = ['gemini-3.1-flash-image', 'gemini-3.1-flash-image-preview', 'gemini-3-pro-image-preview'];
