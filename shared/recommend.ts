// What we'd recommend (owner, 2026-12-17: "we're the painting professionals, so the website should help
// customers make decisions"). Customers say what they want (a natural wood look, a solid color...) and
// this picks the product. Shown on the estimate result and in the office email. Sherwin-Williams only.

import { asList, type ProjectType } from './estimateQuestions';

type Answers = Record<string, string | string[] | undefined>;
const one = (a: Answers, k: string) => (typeof a[k] === 'string' ? (a[k] as string) : '');

export type FenceFinish = 'Paint' | 'Solid stain' | 'Semi-transparent stain' | 'Clear sealer';
export type Recommendation = { area: string; product: string; why: string };

/** The finish for a fence, from its material, condition and the look the customer wants. */
export function fenceFinish(a: Answers): { finish: FenceFinish | null; product: string; why: string } {
  const legacy = one(a, 'fence_finish'); // requests from before Dec 2026 chose the product themselves
  if (['Paint', 'Solid stain', 'Semi-transparent stain', 'Clear sealer'].includes(legacy)) return { finish: legacy as FenceFinish, product: legacy, why: 'Chosen by the customer.' };
  const material = one(a, 'fence_material');
  const look = one(a, 'fence_look');
  const cond = asList(a.fence_condition);
  const peeling = cond.some((x) => x.startsWith('Peeling')), weathered = cond.some((x) => x.startsWith('Weathered'));
  if (material === 'Vinyl') return { finish: 'Paint', product: 'Exterior acrylic made for vinyl (SW VinylSafe colors)', why: 'Vinyl needs a vinyl-safe paint so it doesn’t warp in the sun. Often a good wash is enough.' };
  if (material === 'Metal or iron') return { finish: 'Paint', product: 'Rust-inhibiting metal enamel', why: 'Stops rust and holds up to weather. Loose rust is wire-brushed and spot-primed first.' };
  if (material === 'Brick or stone wall') {
    return look === 'Just protect it (clear)'
      ? { finish: 'Clear sealer', product: 'Breathable masonry water repellent', why: 'Keeps water out without changing the look of the brick or stone.' }
      : { finish: 'Paint', product: 'Masonry paint (SW Loxon)', why: 'Made for brick and stone: it breathes, so it won’t trap moisture and peel.' };
  }
  if (material !== 'Wood') return { finish: null, product: '', why: '' };
  if (look === 'A solid color') {
    return peeling
      ? { finish: 'Paint', product: 'Exterior acrylic paint after scraping (SW Duration)', why: 'The old coating is peeling, so it’s scraped and repainted for an even, long-lasting color.' }
      : { finish: 'Solid stain', product: 'Solid-color stain (SW SuperDeck)', why: 'Even color that shows the wood texture, and it won’t peel the way paint can on fences.' };
  }
  if (look === 'Just protect it (clear)') {
    return weathered || peeling
      ? { finish: 'Semi-transparent stain', product: 'Semi-transparent stain (SW SuperDeck)', why: 'Clear sealer won’t hide gray or patchy wood; a light tint evens it out and protects it longer.' }
      : { finish: 'Clear sealer', product: 'Clear wood sealer', why: 'Keeps the natural look and stops water soaking in.' };
  }
  if (look === 'Natural wood look') {
    return peeling
      ? { finish: 'Solid stain', product: 'Solid-color stain (SW SuperDeck)', why: 'A see-through stain can’t go over old peeling coating; a wood-tone solid stain covers it.' }
      : { finish: 'Semi-transparent stain', product: 'Semi-transparent stain (SW SuperDeck)', why: 'Shows the grain while adding color and UV protection.' };
  }
  // "Recommend for me" (or not answered)
  return peeling || weathered
    ? { finish: 'Solid stain', product: 'Solid-color stain (SW SuperDeck)', why: 'Best for weathered or previously coated fences: even color and long life.' }
    : { finish: 'Semi-transparent stain', product: 'Semi-transparent stain (SW SuperDeck)', why: 'Protects good wood while keeping its natural look.' };
}

/** Our product recommendations for a request. */
export function recommendations(types: ProjectType[], a: Answers): Recommendation[] {
  const out: Recommendation[] = [];
  if (types.includes('interior')) {
    const pref = one(a, 'int_paint');
    const product = pref.startsWith('Low odor') ? 'Zero-VOC interior paint (SW Harmony)' : pref.startsWith('Extra washable') ? 'Scrubbable interior paint (SW Duration Home)' : 'SW interior acrylic (Emerald or SuperPaint)';
    const sheen = pref.startsWith('Flat') ? 'matte walls' : 'eggshell walls';
    out.push({ area: 'Interior', product, why: `${sheen[0].toUpperCase()}${sheen.slice(1)}, flat ceilings, semi-gloss trim and doors.${pref.startsWith('A specific') ? ' We’ll use the product you asked for.' : ''}` });
  }
  if (types.includes('exterior')) {
    const cond = asList(a.ext_condition);
    const notes = [cond.includes('Bare wood') && 'bare wood primed first', cond.includes('Mildew') && 'mildew washed off first', cond.includes('Chalky or faded') && 'chalky paint cleaned and sealed'].filter(Boolean).join(', ');
    out.push({ area: 'Exterior', product: '100% acrylic exterior paint (SW Duration or Emerald)', why: `Flexible and fade-resistant for New England weather${notes ? `; ${notes}` : ''}.` });
    if (asList(a.ext_include).includes('Deck or porch')) out.push({ area: 'Deck or porch', product: 'Deck stain (SW SuperDeck)', why: 'Made for floors that get walked on and rained on.' });
  }
  if (types.includes('cabinets')) {
    const pref = one(a, 'cab_paint');
    const sheen = pref.startsWith('Semi-gloss') ? 'semi-gloss' : 'satin';
    const laminate = one(a, 'cab_finish') === 'Laminate or thermofoil';
    out.push({ area: 'Cabinets', product: `Urethane cabinet enamel, ${sheen} (SW Emerald Urethane)`, why: `Dries hard and smooth, like a factory finish${laminate ? '; a bonding primer goes on laminate first' : ''}.` });
  }
  if (types.includes('trim')) {
    const pref = one(a, 'trim_finish');
    out.push({ area: 'Trim & doors', product: `Trim enamel, ${pref.startsWith('Satin') ? 'satin' : 'semi-gloss'} (SW Emerald Urethane Trim Enamel)`, why: 'Hard-wearing and easy to wipe clean.' });
  }
  const removing = (types.includes('interior') && one(a, 'int_wallpaper_remove') === 'Yes, remove it') || types.includes('wallpaper');
  if (removing) out.push({ area: 'Wallpaper', product: 'Strip, wash off the paste, patch, then a sealing primer (SW Gardz)', why: 'Leftover paste makes new paint crack and wrinkle; the sealer locks it down so the walls paint smoothly.' });
  else if (types.includes('interior') && one(a, 'int_wallpaper_remove') === 'No, paint over it') out.push({ area: 'Wallpaper', product: 'Oil-based primer over the wallpaper', why: 'Water-based paint can loosen wallpaper; seams are sealed first. Removing it lasts longer.' });
  if (types.includes('commercial')) out.push({ area: 'Commercial', product: 'Commercial-grade, low-odor paint (SW ProMar)', why: 'Scrubbable in hallways, and low odor so you can stay open.' });
  if (types.includes('other')) {
    const f = fenceFinish(a);
    if (f.product) out.push({ area: one(a, 'fence_material') === 'Brick or stone wall' ? 'Wall' : 'Fence', product: f.product, why: f.why });
  }
  return out;
}
