import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICING, accuracyPct, estimatePrice, mergePricing } from '../shared/pricing';

describe('preliminary estimate', () => {
  it('prices interior rooms with surfaces, height and wall condition', () => {
    const e = estimatePrice(['interior'], { int_rooms: '3', int_size: 'Medium (bedroom)', int_surfaces: ['Walls', 'Ceilings'], int_height: '9 ft', int_condition: 'Needs patching (cracks, larger holes)' }, false);
    // 3 × (475 + 125) = 1800; +10% height = 180; +15% patching = 270 → 2250
    expect(e.total).toBe(2250);
    expect(e.low).toBe(1950); // 2250 × 0.88 = 1980 → down to 1950
    expect(e.high).toBe(2550); // 2250 × 1.12 = 2520 → up to 2550
    expect(e.priced).toBe(true);
    expect(e.lines.map((l) => l.label).join('|')).toMatch(/Wall prep/);
  });
  it('bigger houses and very tall ceilings cost more', () => {
    const avg = estimatePrice(['exterior'], { ext_stories: '2', ext_size: 'Average (1,500–2,500 sq ft)' }, false).total;
    const big = estimatePrice(['exterior'], { ext_stories: '2', ext_size: 'Very large (over 3,500 sq ft)' }, false).total;
    expect(big).toBe(Math.round(avg * 1.6));
    const tall = estimatePrice(['interior'], { int_rooms: '1', int_height: 'Very tall (12 ft+ or two-storey)' }, false).total;
    const normal = estimatePrice(['interior'], { int_rooms: '1', int_height: 'About 8 ft' }, false).total;
    expect(tall).toBeGreaterThan(normal);
  });
  it('priority adds a modest 10%', () => {
    const a = estimatePrice(['cabinets'], { cab_size: 'Medium (20–35)' }, false);
    const b = estimatePrice(['cabinets'], { cab_size: 'Medium (20–35)' }, true);
    expect(b.total).toBe(Math.round(a.total * 1.1));
  });
  it('small jobs hit the minimum; commercial is priced after a visit', () => {
    const t = estimatePrice(['trim'], { trim_doors: '1', trim_rooms: '0' }, false);
    expect(t.total).toBe(DEFAULT_PRICING.minimum);
    expect(t.low).toBe(DEFAULT_PRICING.minimum);
    const c = estimatePrice(['commercial'], {}, false);
    expect(c.priced).toBe(false);
    expect(c.needsVisit.length).toBe(1);
  });
  it('rotted wood and significant repairs flag an in-person visit', () => {
    expect(estimatePrice(['exterior'], { ext_condition: ['Soft or rotted wood'] }, false).needsVisit.length).toBe(1);
    expect(estimatePrice(['interior'], { int_condition: 'Needs significant repairs (peeling, water damage)' }, false).needsVisit.length).toBe(1);
  });
  it('saved settings override defaults, and bad values are ignored', () => {
    const c = mergePricing({ minimum: 750, interior: { room: { medium: 'x' } }, junk: 1 });
    expect(c.minimum).toBe(750);
    expect(c.interior.room.medium).toBe(DEFAULT_PRICING.interior.room.medium);
    expect((c as unknown as Record<string, unknown>).junk).toBeUndefined();
  });
  it('accuracy: how far the real quote was from the middle of the range', () => {
    expect(accuracyPct({ low: 900, high: 1100 }, 1100)).toBe(10);
    expect(accuracyPct({ low: 900, high: 1100 }, 900)).toBe(-10);
    expect(accuracyPct(null, 1000)).toBeNull();
  });
  it('v2 options: stairway ceilings price as very tall; aluminum spelling still prices as vinyl', () => {
    const stair = estimatePrice(['interior'], { int_rooms: '1', int_height: 'Stairway or very tall' }, false).total;
    const old = estimatePrice(['interior'], { int_rooms: '1', int_height: 'Very tall (12 ft+ or two-storey)' }, false).total;
    expect(stair).toBe(old);
    const a = estimatePrice(['exterior'], { ext_stories: '2', ext_siding: 'Vinyl or aluminum' }, false).total;
    const b = estimatePrice(['exterior'], { ext_stories: '2', ext_siding: 'Vinyl or aluminium' }, false).total;
    expect(a).toBe(b);
  });
  it('rates set to 0 are never invented: they say "after a visit"', () => {
    const w = estimatePrice(['exterior'], { ext_stories: '2', ext_include: ['Siding', 'Windows'] }, false);
    expect(w.priced).toBe(true);
    expect(w.needsVisit.join(' ')).toMatch(/Windows/);
    const noFence = mergePricing({ fence: { paintPerFoot: 0, solidStainPerFoot: 5 } });
    expect(estimatePrice(['other'], { fence_material: 'Wood', fence_length: '100–200 ft', fence_finish: 'Paint' }, false, noFence).priced).toBe(false);
  });
  it('fence and commercial have Central Mass starting rates; an all-zero saved section means "never set"', () => {
    const f = estimatePrice(['other'], { fence_material: 'Wood', fence_length: '100–200 ft', fence_finish: 'Solid stain' }, false);
    expect(f.total).toBe(150 * DEFAULT_PRICING.fence.solidStainPerFoot);
    const c = estimatePrice(['commercial'], { com_where: 'Interior', com_sqft: '2,000–5,000 sq ft' }, false);
    expect(c.total).toBe(3500 * DEFAULT_PRICING.commercial.interiorPerSqFt);
    const zeros = mergePricing({ minimum: 600, fence: { paintPerFoot: 0, solidStainPerFoot: 0, semiStainPerFoot: 0, sealerPerFoot: 0, bothSidesPct: 100, tallPct: 0, weatheredPct: 0, peelingPct: 0 }, commercial: { interiorPerSqFt: 0, exteriorPerSqFt: 0, repairsPct: 0 } });
    expect(zeros.fence.solidStainPerFoot).toBe(DEFAULT_PRICING.fence.solidStainPerFoot);
    expect(zeros.commercial.interiorPerSqFt).toBe(DEFAULT_PRICING.commercial.interiorPerSqFt);
    expect(zeros.minimum).toBe(600);
  });
  it('once the owner sets fence and commercial rates, they are priced from the answers', () => {
    const cfg = mergePricing({ fence: { solidStainPerFoot: 6 }, commercial: { interiorPerSqFt: 2 } });
    const f = estimatePrice(['other'], { fence_material: 'Wood', fence_length: '100–200 ft', fence_finish: 'Solid stain', fence_sides: 'Both sides' }, false, cfg);
    expect(f.total).toBe(150 * 6 * 2); // 150 ft × $6, both sides = double
    const c = estimatePrice(['commercial'], { com_where: 'Interior', com_sqft: '2,000–5,000 sq ft' }, false, cfg);
    expect(c.total).toBe(3500 * 2);
    expect(estimatePrice(['commercial'], { com_where: 'Both', com_sqft: '2,000–5,000 sq ft' }, false, cfg).total).toBe(3500 * 2 + 3500 * DEFAULT_PRICING.commercial.exteriorPerSqFt);
    expect(estimatePrice(['commercial'], { com_where: 'Both', com_sqft: '2,000–5,000 sq ft' }, false, mergePricing({ commercial: { interiorPerSqFt: 2, exteriorPerSqFt: 0 } })).priced).toBe(false); // a rate set to 0
    expect(estimatePrice(['other'], { fence_material: 'Something else' }, false, cfg).priced).toBe(false);
  });
});

describe('wallpaper removal', () => {
  it('prices the standalone service per room by size', () => {
    const e = estimatePrice(['wallpaper'], { wp_rooms: '2', wp_size: 'Large (living room, open plan)', wp_layers: 'One layer', wp_walls: 'Drywall' }, false);
    expect(e.lines[0]).toEqual({ label: 'Wallpaper removal: 2 rooms', amount: 2 * DEFAULT_PRICING.wallpaper.large });
    expect(e.needsVisit ?? []).toEqual([]);
    const plaster = estimatePrice(['wallpaper'], { wp_rooms: '1', wp_size: 'Small (bathroom, office)', wp_walls: 'Plaster' }, false);
    expect(plaster.lines[0].amount).toBe(DEFAULT_PRICING.wallpaper.small);
    expect(JSON.stringify(plaster)).toMatch(/plaster/i);
  });
  it('adds removal to interior painting only when the customer asks for it', () => {
    const base = { int_rooms: '3', int_size: 'Medium (bedroom)', int_surfaces: ['Walls'] };
    const plain = estimatePrice(['interior'], base, false).total;
    const removed = estimatePrice(['interior'], { ...base, int_wallpaper: 'Yes', int_wallpaper_remove: 'Yes, remove it', int_wallpaper_rooms: '2' }, false).total;
    expect(removed - plain).toBe(2 * DEFAULT_PRICING.wallpaper.medium);
    expect(estimatePrice(['interior'], { ...base, int_wallpaper: 'Yes', int_wallpaper_remove: 'No, paint over it' }, false).total).toBe(plain);
    // never more wallpaper rooms than rooms
    expect(estimatePrice(['interior'], { ...base, int_wallpaper: 'Yes', int_wallpaper_remove: 'Yes, remove it', int_wallpaper_rooms: '9' }, false).total - plain).toBe(3 * DEFAULT_PRICING.wallpaper.medium);
  });
});

describe('lowered starting prices (2026-12-17)', () => {
  it('moves untouched old starting prices to the new ones and keeps the owner’s own prices', () => {
    const saved = { ...DEFAULT_PRICING, spreadPct: 15, minimum: 500, interior: { ...DEFAULT_PRICING.interior, room: { small: 400, medium: 600, large: 750 } } };
    const c = mergePricing(saved);
    expect(c.spreadPct).toBe(12);
    expect(c.minimum).toBe(450);
    expect(c.interior.room).toEqual({ small: 350, medium: 600, large: 650 }); // 600 was the owner's own
    expect(DEFAULT_PRICING.exterior.base.two).toBe(6500);
    expect(DEFAULT_PRICING.fence.sealerPerFoot).toBe(4);
  });
});
