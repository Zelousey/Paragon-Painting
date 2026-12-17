import { describe, expect, it } from 'vitest';
import { cleanColors, mix, PRESETS, themeVars, LOGO_BLUE } from '../shared/theme';
import { serviceArea, STATE_LINE_LAT, towns } from '../shared/towns';
import { estimatePrice } from '../shared/pricing';

describe('website themes', () => {
  it('every preset gives every color the site uses, and the logo blue is offered', () => {
    for (const p of PRESETS) {
      const v = themeVars(p.colors);
      for (const k of ['--paper', '--paper-2', '--card', '--ink', '--ink-2', '--muted', '--line', '--line-soft', '--navy', '--brand-blue', '--accent', '--accent-hover']) expect(v[k]).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(PRESETS.some((p) => p.colors.blue === LOGO_BLUE)).toBe(true);
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
  it('odd saved colors fall back to the default', () => {
    expect(cleanColors({ background: 'red', blue: '#ABCDEF' })).toEqual({ ...PRESETS[0].colors, blue: '#abcdef' });
  });
});

describe('service area', () => {
  it('covers every town and stays in Massachusetts', () => {
    const a = serviceArea();
    expect(Math.min(...a.map((p) => p[0]))).toBeGreaterThanOrEqual(STATE_LINE_LAT - 1e-9);
    const inside = (lat: number, lon: number) => {
      let c = false;
      for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
        const [yi, xi] = a[i], [yj, xj] = a[j];
        if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    for (const t of towns) expect(inside(t.lat, t.lon)).toBe(true);
  });
});

describe('conditions with several answers', () => {
  it('walls: the most work wins; old single answers still price the same', () => {
    const base = { int_rooms: '2', int_size: 'Medium (bedroom)' };
    const both = estimatePrice(['interior'], { ...base, int_condition: ['Needs sanding', 'Needs patching (cracks, larger holes)'] }, false).total;
    const patch = estimatePrice(['interior'], { ...base, int_condition: 'Needs patching (cracks, larger holes)' }, false).total;
    expect(both).toBe(patch);
  });
  it('fence: weathered and peeling both add; damaged boards need a visit', () => {
    const a = { fence_material: 'Wood', fence_length: '50–100 ft', fence_finish: 'Paint' };
    const one = estimatePrice(['other'], { ...a, fence_condition: ['Weathered or gray'] }, false).total;
    const two = estimatePrice(['other'], { ...a, fence_condition: ['Weathered or gray', 'Peeling paint or stain'] }, false);
    expect(two.total).toBeGreaterThan(one);
    expect(estimatePrice(['other'], { ...a, fence_condition: ['Damaged or loose boards'] }, false).needsVisit.join(' ')).toMatch(/Board repairs/);
  });
});
