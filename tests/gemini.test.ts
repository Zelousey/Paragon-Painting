import { describe, expect, it } from 'vitest';
import { withModel } from '../functions/src/gemini';

describe('retired AI models', () => {
  it('skips models Google has retired and remembers the one that works', async () => {
    const tried: string[] = [];
    const run = async (m: string) => { tried.push(m); if (m !== 'new-model') throw new Error(`[404] NOT_FOUND: Publisher model ${m} was not found`); return 'ok'; };
    expect(await withModel('t1', ['old-model', 'new-model', 'other'], run)).toEqual({ result: 'ok', model: 'new-model' });
    expect(tried).toEqual(['old-model', 'new-model']);
    tried.length = 0;
    await withModel('t1', ['old-model', 'new-model'], run);
    expect(tried).toEqual(['new-model']); // remembered
  });
  it('other errors (permissions, busy) are not hidden by trying more models', async () => {
    const tried: string[] = [];
    await expect(withModel('t2', ['a', 'b'], async (m) => { tried.push(m); throw new Error('[403] PERMISSION_DENIED'); })).rejects.toThrow(/PERMISSION_DENIED/);
    expect(tried).toEqual(['a']);
  });
  it('if none exist, the last error comes back', async () => {
    await expect(withModel('t3', ['a', 'fake'], async () => { throw new Error('404 NOT_FOUND'); })).rejects.toThrow(/NOT_FOUND/);
  });
});
