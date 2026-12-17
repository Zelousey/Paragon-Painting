import { describe, expect, it } from 'vitest';
import { cleanColors, cleanTheme, contrast, mix, PRESETS, themeVars, LOGO_BLUE } from '../shared/theme';
import { fenceFinish, recommendations } from '../shared/recommend';
import { serviceArea, STATE_LINE_LAT, towns } from '../shared/towns';
import { estimatePrice } from '../shared/pricing';

describe('website themes', () => {
  it('every preset gives every color the site uses, and the logo blue is offered', () => {
    for (const p of PRESETS) {
      const v = themeVars(p.theme);
      for (const k of ['--paper', '--paper-2', '--card', '--ink', '--ink-2', '--muted', '--line', '--line-soft', '--navy', '--brand-blue', '--accent', '--accent-hover']) expect(v[k]).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(PRESETS.some((p) => p.theme.colors.blue === LOGO_BLUE)).toBe(true);
    expect(PRESETS.some((p) => p.theme.mode === 'dark')).toBe(true);
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
  it('odd saved colors fall back to the default; older color-only saves still load', () => {
    expect(cleanColors({ background: 'red', blue: '#ABCDEF' })).toEqual({ ...PRESETS[0].theme.colors, blue: '#abcdef' });
    expect(cleanTheme({ colors: { blue: '#123456' }, mode: 'weird', style: 'nope' })).toMatchObject({ mode: 'light', style: 'classic' });
  });
  it('every preset reads well: text on the page and cards, header text, and buttons', () => {
    for (const p of PRESETS) {
      const v = themeVars(p.theme);
      expect(contrast(v['--ink'], v['--paper']), p.name).toBeGreaterThanOrEqual(7);
      expect(contrast(v['--ink'], v['--card']), p.name).toBeGreaterThanOrEqual(7);
      expect(contrast(v['--header-ink'], v['--header-bg']), p.name).toBeGreaterThanOrEqual(4.5);
      expect(contrast(v['--muted'], v['--paper']), p.name).toBeGreaterThanOrEqual(3);
      expect(contrast(v['--heading-ink'], v['--paper']), p.name).toBeGreaterThanOrEqual(4.5);
      expect(contrast(v['--on-dark'], v['--navy']), p.name).toBeGreaterThanOrEqual(4.5);
    }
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

describe('product recommendations', () => {
  it('fences: the look decides, the condition matters, materials get the right product', () => {
    expect(fenceFinish({ fence_material: 'Wood', fence_look: 'Natural wood look' }).finish).toBe('Semi-transparent stain');
    expect(fenceFinish({ fence_material: 'Wood', fence_look: 'Natural wood look', fence_condition: ['Peeling paint or stain'] }).finish).toBe('Solid stain');
    expect(fenceFinish({ fence_material: 'Wood', fence_look: 'A solid color' }).finish).toBe('Solid stain');
    expect(fenceFinish({ fence_material: 'Wood', fence_look: 'Recommend for me', fence_condition: ['Weathered or gray'] }).finish).toBe('Solid stain');
    expect(fenceFinish({ fence_material: 'Brick or stone wall', fence_look: 'Just protect it (clear)' }).finish).toBe('Clear sealer');
    expect(fenceFinish({ fence_material: 'Metal or iron' }).product).toMatch(/metal/i);
    expect(fenceFinish({ fence_finish: 'Paint' }).finish).toBe('Paint'); // older requests chose it themselves
  });
  it('a recommendation for every project type picked', () => {
    const r = recommendations(['interior', 'cabinets', 'other'], { int_paint: 'Low odor (zero VOC)', fence_material: 'Wood', fence_look: 'A solid color' });
    expect(r.map((x) => x.area)).toEqual(['Interior', 'Cabinets', 'Fence']);
    expect(r[0].product).toMatch(/Zero-VOC/);
  });
});
