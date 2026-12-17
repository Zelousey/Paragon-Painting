// Preliminary estimate calculator. Used by the submitEstimate function (the number that is stored
// and shown to the customer) and by the dashboard (test mode, accuracy page).
//
// Deliberately simple: a base price per project type from the customer's answers, a few
// percentage adjustments, then a range around the total. Every number lives in PricingConfig, so
// the owner can tune it on the dashboard's Pricing page as real quotes come in. Rates approved by
// the owner on 2026-12-09 ("we can use those prices for now"), lowered 2026-12-17.

import { asList, type ProjectType } from './estimateQuestions';
import { fenceFinish } from './recommend';

export type PricingConfig = {
  version: number;
  spreadPct: number; // range = total ± this %
  minimum: number; // smallest job we price
  priorityPct: number; // "sooner" scheduling
  interior: {
    room: { small: number; medium: number; large: number }; // walls only, per room
    ceilingPerRoom: number;
    trimPerRoom: number;
    doorPerRoom: number;
    closetPerRoom: number;
    moveFurniturePerRoom: number;
    heightPct: { nine: number; ten: number; vaulted: number; veryTall: number };
    conditionPct: { sanding: number; minor: number; patching: number; significant: number };
    darkToLightPct: number;
    lightToDarkPct: number;
  };
  exterior: {
    base: { one: number; cape: number; two: number; three: number }; // siding + trim
    sizePct: { small: number; large: number; veryLarge: number }; // vs "average"
    shinglePct: number;
    vinylPct: number; // negative = cheaper
    stuccoPct: number;
    peelingPct: number;
    bareWoodPct: number;
    mildewWash: number;
    trimOnlyPct: number; // share of the base when only trim is painted
    sidingOnlyPct: number;
    doors: number;
    shutters: number;
    garageDoor: number;
    deckOrPorch: number;
    windows: number; // 0 = priced after a visit (not set by the owner yet)
    railings: number; // 0 = priced after a visit
    accessPct: number; // each access difficulty
  };
  cabinets: {
    base: { small: number; medium: number; large: number; vanity: number };
    stainedPct: number;
    laminatePct: number;
    island: number;
    glassDoors: number;
    hardware: number;
    insideBoxesPct: number;
    wornPct: number; // worn or chipped, needs sanding
  };
  trim: { door: number; roomOfTrim: number; stainedPct: number; wornPct: number; crownPerRoom: number; wainscotingPerRoom: number };
  // Rates the owner hasn't set yet stay 0, and those jobs say "priced after a visit" (brief 2026-12-16:
  // never invent prices).
  commercial: { interiorPerSqFt: number; exteriorPerSqFt: number; repairsPct: number };
  wallpaper: { small: number; medium: number; large: number }; // removal, per room (owner-approved 2026-12-17)
  fence: { paintPerFoot: number; solidStainPerFoot: number; semiStainPerFoot: number; sealerPerFoot: number; bothSidesPct: number; tallPct: number; weatheredPct: number; peelingPct: number };
};

// Starting prices, lowered about 12-15% with a narrower range and a $450 minimum (owner approved
// 2026-12-17: "lower and simplify pricing"). The previous starting prices are kept in
// PREVIOUS_STARTING_PRICES so a saved price list that still holds one moves to the new price.
export const DEFAULT_PRICING: PricingConfig = {
  version: 1,
  spreadPct: 12,
  minimum: 450,
  priorityPct: 10,
  interior: {
    room: { small: 350, medium: 475, large: 650 },
    ceilingPerRoom: 125,
    trimPerRoom: 110,
    doorPerRoom: 75,
    closetPerRoom: 60,
    moveFurniturePerRoom: 50,
    heightPct: { nine: 10, ten: 20, vaulted: 30, veryTall: 45 },
    conditionPct: { sanding: 5, minor: 10, patching: 15, significant: 25 },
    darkToLightPct: 15,
    lightToDarkPct: 10,
  },
  exterior: {
    base: { one: 3900, cape: 4800, two: 6500, three: 9200 },
    sizePct: { small: -20, large: 30, veryLarge: 60 },
    shinglePct: 15,
    vinylPct: -10,
    stuccoPct: 10,
    peelingPct: 15,
    bareWoodPct: 10,
    mildewWash: 300,
    trimOnlyPct: 35,
    sidingOnlyPct: 80,
    doors: 175,
    shutters: 300,
    garageDoor: 200,
    deckOrPorch: 1000,
    windows: 0,
    railings: 0,
    accessPct: 5,
  },
  cabinets: {
    base: { small: 3000, medium: 4700, large: 6400, vanity: 650 },
    stainedPct: 15,
    laminatePct: 20,
    island: 600,
    glassDoors: 300,
    hardware: 150,
    insideBoxesPct: 25,
    wornPct: 0,
  },
  trim: { door: 75, roomOfTrim: 210, stainedPct: 25, wornPct: 10, crownPerRoom: 0, wainscotingPerRoom: 0 },
  // Starting rates for Central Massachusetts (owner, 2026-12-16: "autofill the fence and commercial prices
  // with general prices"). Commercial is per square foot of floor space; fences per foot of fence, one
  // side, up to 6 ft tall. bothSidesPct 100 = the second side is the same work again.
  commercial: { interiorPerSqFt: 2.25, exteriorPerSqFt: 1.85, repairsPct: 15 },
  wallpaper: { small: 300, medium: 450, large: 650 },
  fence: { paintPerFoot: 9, solidStainPerFoot: 7, semiStainPerFoot: 6, sealerPerFoot: 4, bothSidesPct: 100, tallPct: 25, weatheredPct: 15, peelingPct: 30 },
};

/** The starting prices before 2026-12-17, by path. A saved value equal to one of these was never
 *  changed by the owner, so it takes the new starting price; prices the owner set stay as they are. */
export const PREVIOUS_STARTING_PRICES: Record<string, number> = {
  spreadPct: 15, minimum: 500,
  'interior.room.small': 400, 'interior.room.medium': 550, 'interior.room.large': 750,
  'interior.ceilingPerRoom': 150, 'interior.trimPerRoom': 125, 'interior.doorPerRoom': 90, 'interior.closetPerRoom': 75,
  'exterior.base.one': 4500, 'exterior.base.cape': 5500, 'exterior.base.two': 7500, 'exterior.base.three': 10500,
  'exterior.doors': 200, 'exterior.shutters': 400, 'exterior.garageDoor': 250, 'exterior.deckOrPorch': 1200,
  'cabinets.base.small': 3500, 'cabinets.base.medium': 5500, 'cabinets.base.large': 7500, 'cabinets.base.vanity': 800,
  'trim.door': 90, 'trim.roomOfTrim': 250,
  'commercial.interiorPerSqFt': 2.5, 'commercial.exteriorPerSqFt': 2,
  'fence.paintPerFoot': 10, 'fence.solidStainPerFoot': 8, 'fence.semiStainPerFoot': 7, 'fence.sealerPerFoot': 5,
};

/** The starting price at a path such as 'interior.room.small' (undefined for groups). */
export function startingPrice(path: string): number | undefined {
  let o: unknown = DEFAULT_PRICING;
  for (const k of path.split('.')) o = o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined;
  return typeof o === 'number' ? o : undefined;
}

/** Saved overrides (from Firestore) on top of the defaults, so a missing field never breaks pricing. */
export function mergePricing(saved: unknown): PricingConfig {
  const merge = (base: unknown, over: unknown, path = ''): unknown => {
    if (typeof base === 'number') {
      if (typeof over !== 'number' || !Number.isFinite(over)) return base;
      return PREVIOUS_STARTING_PRICES[path] === over ? base : over; // an untouched old starting price
    }
    if (base && typeof base === 'object') {
      const o = (over && typeof over === 'object' ? over : {}) as Record<string, unknown>;
      return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, merge(v, o[k], path ? `${path}.${k}` : k)]));
    }
    return base;
  };
  // Fence and commercial rates were briefly 0 ("not set") on 2026-12-16; a config saved then holds those
  // zeros. A section that is all zeros means "never set", so it takes the starting rates.
  const o = (saved && typeof saved === 'object' ? { ...(saved as Record<string, unknown>) } : {}) as Record<string, unknown>;
  for (const k of ['commercial', 'fence'] as const) {
    const sec = o[k];
    if (sec && typeof sec === 'object' && Object.entries(sec).every(([f, v]) => f === 'bothSidesPct' || v === 0)) delete o[k];
  }
  return merge(DEFAULT_PRICING, o) as PricingConfig;
}

export type EstimateLine = { label: string; amount: number };
export type PreliminaryEstimate = {
  low: number;
  high: number;
  total: number; // middle of the range, before rounding
  lines: EstimateLine[];
  needsVisit: string[]; // reasons we can't price part of it from photos
  priced: boolean; // false = nothing could be priced (e.g. commercial only)
  configVersion: number;
};

type Answers = Record<string, string | string[] | undefined>;
const one = (a: Answers, k: string) => (typeof a[k] === 'string' ? (a[k] as string) : '');
const many = (a: Answers, k: string) => (Array.isArray(a[k]) ? (a[k] as string[]) : []);
const num = (a: Answers, k: string) => { const n = Number(one(a, k)); return Number.isFinite(n) && n > 0 ? n : 0; };
const pct = (x: number, p: number) => (x * p) / 100;

function interior(a: Answers, c: PricingConfig['interior'], lines: EstimateLine[], visit: string[], w: PricingConfig['wallpaper']) {
  const rooms = num(a, 'int_rooms') || 1;
  const size = one(a, 'int_size');
  const perRoom = size.startsWith('Small') ? c.room.small : size.startsWith('Large') ? c.room.large : c.room.medium;
  const surfaces = many(a, 'int_surfaces');
  const all = surfaces.length ? surfaces : ['Walls'];
  let sub = 0;
  if (all.includes('Walls')) sub += rooms * perRoom;
  if (all.includes('Ceilings')) sub += rooms * c.ceilingPerRoom;
  if (all.includes('Trim')) sub += rooms * c.trimPerRoom;
  if (all.includes('Doors')) sub += rooms * c.doorPerRoom;
  if (all.includes('Closets')) sub += rooms * c.closetPerRoom;
  lines.push({ label: `Interior: ${rooms} room${rooms > 1 ? 's' : ''} (${all.join(', ').toLowerCase()})`, amount: sub });

  const h = one(a, 'int_height');
  const hp = h.startsWith('9') ? c.heightPct.nine : h.startsWith('10') ? c.heightPct.ten : h.startsWith('Vaulted') ? c.heightPct.vaulted : h.startsWith('Very tall') || h.startsWith('Stairway') ? c.heightPct.veryTall : 0;
  if (hp) lines.push({ label: `Ceiling height (${h})`, amount: pct(sub, hp) });

  // Several conditions can apply (Dec 2026): the most work wins.
  const conds = asList(a.int_condition);
  const condPct = (cond: string) => cond.includes('sanding') ? c.conditionPct.sanding : cond.includes('minor') ? c.conditionPct.minor : cond.includes('patching') ? c.conditionPct.patching : cond.includes('significant') ? c.conditionPct.significant
    : cond.startsWith('Some nail') ? c.conditionPct.minor : cond.startsWith('Cracks') ? c.conditionPct.patching : cond.startsWith('Peeling') ? c.conditionPct.significant : 0;
  const worst = conds.reduce((w, x) => (condPct(x) > condPct(w) ? x : w), '');
  const cp = worst ? condPct(worst) : 0;
  if (cp) lines.push({ label: `Wall prep (${worst.toLowerCase()})`, amount: pct(sub, cp) });
  if (conds.some((x) => x.includes('significant') || x.startsWith('Peeling'))) visit.push('Significant wall repairs are best checked in person.');

  const col = one(a, 'int_color');
  if (col === 'Dark to light') lines.push({ label: 'Dark to light colour change (extra coat)', amount: pct(sub, c.darkToLightPct) });
  if (col === 'Light to dark') lines.push({ label: 'Light to dark colour change', amount: pct(sub, c.lightToDarkPct) });
  if (one(a, 'int_furniture') === 'Furnished, please move it') lines.push({ label: 'Moving furniture', amount: rooms * c.moveFurniturePerRoom });
  if (one(a, 'int_wallpaper') === 'Yes' && one(a, 'int_wallpaper_remove') === 'Yes, remove it') wallpaperLine(Math.min(num(a, 'int_wallpaper_rooms') || 1, rooms), size, w, lines, visit);
  if (one(a, 'int_wallpaper_remove') === 'No, paint over it') visit.push('Painting over wallpaper needs a special primer; we’ll check the seams on site.');
}

function exterior(a: Answers, c: PricingConfig['exterior'], lines: EstimateLine[], visit: string[]) {
  const st = one(a, 'ext_stories');
  let base = st === '1' ? c.base.one : st.startsWith('1.5') ? c.base.cape : st.startsWith('3') ? c.base.three : c.base.two;
  const size = one(a, 'ext_size');
  const sp = size.startsWith('Small') ? c.sizePct.small : size.startsWith('Large') ? c.sizePct.large : size.startsWith('Very large') ? c.sizePct.veryLarge : 0;
  base += pct(base, sp);
  const inc = many(a, 'ext_include');
  const siding = inc.includes('Siding') || !inc.length, trim = inc.includes('Trim') || !inc.length;
  if (siding && !trim) base = pct(base, c.sidingOnlyPct);
  if (!siding && trim) base = pct(base, c.trimOnlyPct);
  const body = siding || trim ? base : 0;
  if (body) lines.push({ label: `Exterior: ${st || '2'}-storey house${size ? `, ${size.split(' (')[0].toLowerCase()}` : ''} (${[siding && 'siding', trim && 'trim'].filter(Boolean).join(' and ')})`, amount: body });

  const sd = one(a, 'ext_siding');
  const sdp = sd === 'Wood shingle' ? c.shinglePct : sd.startsWith('Vinyl') ? c.vinylPct : sd === 'Stucco or masonry' ? c.stuccoPct : 0;
  if (sdp && body) lines.push({ label: `Siding type (${sd.toLowerCase()})`, amount: pct(body, sdp) });
  const cond = many(a, 'ext_condition');
  if (cond.includes('Peeling or flaking') && body) lines.push({ label: 'Scraping peeling paint', amount: pct(body, c.peelingPct) });
  if (cond.includes('Bare wood') && body) lines.push({ label: 'Priming bare wood', amount: pct(body, c.bareWoodPct) });
  if (cond.includes('Mildew')) lines.push({ label: 'Mildew wash', amount: c.mildewWash });
  if (cond.includes('Soft or rotted wood')) visit.push('Rotted wood needs carpentry, priced after we see it.');
  if (inc.includes('Doors')) lines.push({ label: 'Exterior doors', amount: c.doors });
  if (inc.includes('Shutters')) lines.push({ label: 'Shutters', amount: c.shutters });
  if (inc.includes('Garage door')) lines.push({ label: 'Garage door', amount: c.garageDoor });
  if (inc.includes('Deck or porch')) lines.push({ label: 'Deck or porch', amount: c.deckOrPorch });
  if (inc.includes('Windows')) { if (c.windows) lines.push({ label: 'Windows', amount: c.windows }); else visit.push('Windows are priced after we see them.'); }
  if (inc.includes('Railings')) { if (c.railings) lines.push({ label: 'Railings', amount: c.railings }); else visit.push('Railings are priced after we see them.'); }
  const access = one(a, 'ext_access');
  if (access && access !== 'No' && access !== 'Not sure' && body) lines.push({ label: `Access (${access.toLowerCase()})`, amount: pct(body, c.accessPct * (access === 'Very tall sections' ? 2 : 1)) });
}

function cabinets(a: Answers, c: PricingConfig['cabinets'], lines: EstimateLine[], visit: string[]) {
  const s = one(a, 'cab_size');
  const base = s.startsWith('Small') ? c.base.small : s.startsWith('Large') ? c.base.large : s.startsWith('Bathroom') ? c.base.vanity : c.base.medium;
  lines.push({ label: `Cabinets (${(s || 'medium kitchen').split(' (')[0].toLowerCase()})`, amount: base });
  const f = one(a, 'cab_finish');
  if (f === 'Stained wood') lines.push({ label: 'Stained wood (extra prep)', amount: pct(base, c.stainedPct) });
  if (f === 'Laminate or thermofoil') lines.push({ label: 'Laminate (bonding primer)', amount: pct(base, c.laminatePct) });
  const x = many(a, 'cab_extras');
  if (x.includes('Island')) lines.push({ label: 'Island', amount: c.island });
  if (x.includes('Glass-front doors')) lines.push({ label: 'Glass-front doors', amount: c.glassDoors });
  if (x.includes('New hardware')) lines.push({ label: 'Installing new hardware', amount: c.hardware });
  if (x.includes('Inside of boxes')) lines.push({ label: 'Inside of cabinet boxes', amount: pct(base, c.insideBoxesPct) });
  const cond = asList(a.cab_condition);
  if (cond.some((x) => x.startsWith('Worn')) && c.wornPct) lines.push({ label: 'Worn cabinets (extra sanding)', amount: pct(base, c.wornPct) });
  if (cond.some((x) => x.startsWith('Damaged'))) visit.push('Cabinet repairs are priced after we see them.');
}

function trimWork(a: Answers, c: PricingConfig['trim'], lines: EstimateLine[], visit: string[]) {
  const doors = num(a, 'trim_doors'), rooms = num(a, 'trim_rooms');
  const types = many(a, 'trim_types');
  for (const [t, rate, label] of [['Crown molding', c.crownPerRoom, 'Crown molding'], ['Wainscoting', c.wainscotingPerRoom, 'Wainscoting']] as const) {
    if (!types.includes(t)) continue;
    if (rate && rooms) lines.push({ label: `${label}: ${rooms} room${rooms === 1 ? '' : 's'}`, amount: rooms * rate });
    else visit.push(`${label} is priced after we see it.`);
  }
  const base = doors * c.door + rooms * c.roomOfTrim;
  if (!base) return;
  lines.push({ label: `Trim & doors: ${doors} door${doors === 1 ? '' : 's'}, ${rooms} room${rooms === 1 ? '' : 's'} of trim`, amount: base });
  const cur = one(a, 'trim_current');
  if (cur === 'Stained wood') lines.push({ label: 'Stained trim (extra prep)', amount: pct(base, c.stainedPct) });
  if (cur === 'Painted, yellowed or chipped') lines.push({ label: 'Worn trim (extra prep)', amount: pct(base, c.wornPct) });
}

/** Wallpaper removal: per room by size; several layers or plaster walls are confirmed on site. */
function wallpaperLine(rooms: number, size: string, c: PricingConfig['wallpaper'], lines: EstimateLine[], visit: string[], extra: { layers?: string; walls?: string } = {}) {
  const per = size.startsWith('Small') ? c.small : size.startsWith('Large') ? c.large : c.medium;
  lines.push({ label: `Wallpaper removal: ${rooms} room${rooms === 1 ? '' : 's'}`, amount: rooms * per });
  if (extra.layers && extra.layers !== 'One layer') visit.push('Several layers of wallpaper can take longer; we confirm it on site.');
  if (extra.walls && extra.walls !== 'Drywall') visit.push('Wallpaper on plaster can need more repair; we confirm it on site.');
}

const SQFT: Record<string, number> = { 'Under 2,000 sq ft': 1500, '2,000–5,000 sq ft': 3500, '5,000–10,000 sq ft': 7500, '10,000–25,000 sq ft': 17500 };

function commercial(a: Answers, c: PricingConfig['commercial'], lines: EstimateLine[], visit: string[]) {
  const sq = SQFT[one(a, 'com_sqft')];
  const where = one(a, 'com_where');
  const rates = [(where !== 'Exterior') && ['Interior', c.interiorPerSqFt], (where === 'Exterior' || where === 'Both') && ['Exterior', c.exteriorPerSqFt]].filter(Boolean) as [string, number][];
  if (!sq || !rates.length || rates.some(([, r]) => !r)) { visit.push('Commercial work is priced after a visit.'); return; }
  let sub = 0;
  for (const [w, r] of rates) { lines.push({ label: `Commercial ${w.toLowerCase()}: about ${sq.toLocaleString('en-US')} sq ft`, amount: sq * r }); sub += sq * r; }
  const cond = one(a, 'com_condition');
  if (cond === 'Needs repairs') { if (c.repairsPct) lines.push({ label: 'Surface repairs', amount: pct(sub, c.repairsPct) }); else visit.push('Repairs are priced after a visit.'); }
}

const FEET: Record<string, number> = { 'Under 50 ft': 40, '50–100 ft': 75, '100–200 ft': 150, '200–300 ft': 250 };

function fence(a: Answers, c: PricingConfig['fence'], lines: EstimateLine[], visit: string[]) {
  const material = one(a, 'fence_material');
  if (!material || material === 'Something else') { visit.push('“Something else” is priced after we talk it through.'); return; }
  const feet = FEET[one(a, 'fence_length')];
  const finish = fenceFinish(a).finish ?? ''; // the product we recommend for the look they want
  const rate = finish === 'Paint' ? c.paintPerFoot : finish === 'Solid stain' ? c.solidStainPerFoot : finish === 'Semi-transparent stain' ? c.semiStainPerFoot : finish === 'Clear sealer' ? c.sealerPerFoot : 0;
  if (!feet || !rate) { visit.push('Fences are priced after we see them.'); return; }
  let sub = feet * rate;
  lines.push({ label: `${material === 'Brick or stone wall' ? 'Wall' : 'Fence'}: about ${feet} ft, ${finish.toLowerCase()}`, amount: sub });
  if (one(a, 'fence_sides') === 'Both sides') { const x = pct(sub, c.bothSidesPct); lines.push({ label: 'Both sides', amount: x }); sub += x; }
  if (one(a, 'fence_height') === 'Over 6 ft' && c.tallPct) lines.push({ label: 'Tall fence', amount: pct(sub, c.tallPct) });
  const cond = asList(a.fence_condition);
  if (cond.some((x) => x.startsWith('Weathered')) && c.weatheredPct) lines.push({ label: 'Weathered wood (cleaning and prep)', amount: pct(sub, c.weatheredPct) });
  if (cond.some((x) => x.startsWith('Peeling')) && c.peelingPct) lines.push({ label: 'Scraping old paint or stain', amount: pct(sub, c.peelingPct) });
  if (cond.some((x) => x.startsWith('Damaged'))) visit.push('Board repairs are priced after we see them.');
}

const roundDown = (n: number) => Math.floor(n / 50) * 50;
const roundUp = (n: number) => Math.ceil(n / 50) * 50;

/** The preliminary estimate for a request. Anything whose rate the owner hasn't set is priced after a visit. */
export function estimatePrice(types: ProjectType[], answers: Answers, priority: boolean, c: PricingConfig = DEFAULT_PRICING): PreliminaryEstimate {
  return estimateParts([{ types, answers }], priority, c);
}

/** Several parts priced with the same rules, then one priority charge, minimum and range for the whole
 *  job (used by walk-throughs: one part per room). A label prefixes that part's lines. */
export function estimateParts(parts: { label?: string; types: ProjectType[]; answers: Answers }[], priority: boolean, c: PricingConfig = DEFAULT_PRICING): PreliminaryEstimate {
  const lines: EstimateLine[] = [];
  const visit: string[] = [];
  for (const part of parts) {
    const start = lines.length;
    partLines(part.types, part.answers, c, lines, visit);
    if (part.label) for (let i = start; i < lines.length; i++) lines[i] = { ...lines[i], label: `${part.label}: ${lines[i].label}` };
  }
  return finishEstimate(lines, visit, priority, c);
}

function partLines(types: ProjectType[], answers: Answers, c: PricingConfig, lines: EstimateLine[], visit: string[]) {
  if (types.includes('interior')) interior(answers, c.interior, lines, visit, c.wallpaper);
  if (types.includes('wallpaper')) wallpaperLine(num(answers, 'wp_rooms') || 1, one(answers, 'wp_size'), c.wallpaper, lines, visit, { layers: one(answers, 'wp_layers'), walls: one(answers, 'wp_walls') });
  if (types.includes('exterior')) exterior(answers, c.exterior, lines, visit);
  if (types.includes('cabinets')) cabinets(answers, c.cabinets, lines, visit);
  if (types.includes('trim')) trimWork(answers, c.trim, lines, visit);
  if (types.includes('commercial')) commercial(answers, c.commercial, lines, visit);
  if (types.includes('other')) fence(answers, c.fence, lines, visit);
}

function finishEstimate(lines: EstimateLine[], visit: string[], priority: boolean, c: PricingConfig): PreliminaryEstimate {
  let total = lines.reduce((s, l) => s + l.amount, 0);
  const priced = total > 0;
  if (priced && priority) { const p = pct(total, c.priorityPct); lines.push({ label: `Priority scheduling (+${c.priorityPct}%)`, amount: p }); total += p; }
  if (priced && total < c.minimum) { lines.push({ label: 'Minimum job price', amount: c.minimum - total }); total = c.minimum; }
  const rounded = lines.map((l) => ({ ...l, amount: Math.round(l.amount) }));
  return {
    low: priced ? Math.max(c.minimum, roundDown(pct(total, 100 - c.spreadPct))) : 0,
    high: priced ? roundUp(pct(total, 100 + c.spreadPct)) : 0,
    total: Math.round(total),
    lines: rounded,
    needsVisit: visit,
    priced,
    configVersion: c.version,
  };
}

/** How far a real quote was from the preliminary estimate's middle: +12 = quote was 12% higher. */
export function accuracyPct(est: { low: number; high: number } | null | undefined, actual: number | null | undefined): number | null {
  if (!est || !actual || !est.low || !est.high) return null;
  const mid = (est.low + est.high) / 2;
  return Math.round(((actual - mid) / mid) * 100);
}

export const ESTIMATE_DISCLAIMER =
  'This is a preliminary estimate based only on the details and photos you sent. It is not a quote or a final price. Your final price is in the written quote we give you after reviewing the project, and it may be higher or lower.';
