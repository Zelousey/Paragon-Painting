// Preliminary estimate calculator. Used by the submitEstimate function (the number that is stored
// and shown to the customer) and by the dashboard (test mode, accuracy page).
//
// Deliberately simple: a base price per project type from the customer's answers, a few
// percentage adjustments, then a range around the total. Every number lives in PricingConfig, so
// the owner can tune it on the dashboard's Pricing page as real quotes come in. Rates approved by
// the owner on 2026-12-09 ("we can use those prices for now").

import type { ProjectType } from './estimateQuestions';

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
  };
  trim: { door: number; roomOfTrim: number; stainedPct: number; wornPct: number };
};

export const DEFAULT_PRICING: PricingConfig = {
  version: 1,
  spreadPct: 15,
  minimum: 500,
  priorityPct: 10,
  interior: {
    room: { small: 400, medium: 550, large: 750 },
    ceilingPerRoom: 150,
    trimPerRoom: 125,
    doorPerRoom: 90,
    closetPerRoom: 75,
    moveFurniturePerRoom: 50,
    heightPct: { nine: 10, ten: 20, vaulted: 30, veryTall: 45 },
    conditionPct: { sanding: 5, minor: 10, patching: 15, significant: 25 },
    darkToLightPct: 15,
    lightToDarkPct: 10,
  },
  exterior: {
    base: { one: 4500, cape: 5500, two: 7500, three: 10500 },
    sizePct: { small: -20, large: 30, veryLarge: 60 },
    shinglePct: 15,
    vinylPct: -10,
    stuccoPct: 10,
    peelingPct: 15,
    bareWoodPct: 10,
    mildewWash: 300,
    trimOnlyPct: 35,
    sidingOnlyPct: 80,
    doors: 200,
    shutters: 400,
    garageDoor: 250,
    deckOrPorch: 1200,
    accessPct: 5,
  },
  cabinets: {
    base: { small: 3500, medium: 5500, large: 7500, vanity: 800 },
    stainedPct: 15,
    laminatePct: 20,
    island: 600,
    glassDoors: 300,
    hardware: 150,
    insideBoxesPct: 25,
  },
  trim: { door: 90, roomOfTrim: 250, stainedPct: 25, wornPct: 10 },
};

/** Saved overrides (from Firestore) on top of the defaults, so a missing field never breaks pricing. */
export function mergePricing(saved: unknown): PricingConfig {
  const merge = (base: unknown, over: unknown): unknown => {
    if (typeof base === 'number') return typeof over === 'number' && Number.isFinite(over) ? over : base;
    if (base && typeof base === 'object') {
      const o = (over && typeof over === 'object' ? over : {}) as Record<string, unknown>;
      return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, merge(v, o[k])]));
    }
    return base;
  };
  return merge(DEFAULT_PRICING, saved) as PricingConfig;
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

function interior(a: Answers, c: PricingConfig['interior'], lines: EstimateLine[], visit: string[]) {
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
  const hp = h.startsWith('9') ? c.heightPct.nine : h.startsWith('10') ? c.heightPct.ten : h.startsWith('Vaulted') ? c.heightPct.vaulted : h.startsWith('Very tall') ? c.heightPct.veryTall : 0;
  if (hp) lines.push({ label: `Ceiling height (${h})`, amount: pct(sub, hp) });

  const cond = one(a, 'int_condition');
  const cp = cond.includes('sanding') ? c.conditionPct.sanding : cond.includes('minor') ? c.conditionPct.minor : cond.includes('patching') ? c.conditionPct.patching : cond.includes('significant') ? c.conditionPct.significant
    : cond.startsWith('Some nail') ? c.conditionPct.minor : cond.startsWith('Cracks') ? c.conditionPct.patching : cond.startsWith('Peeling') ? c.conditionPct.significant : 0;
  if (cp) lines.push({ label: `Wall prep (${cond.toLowerCase()})`, amount: pct(sub, cp) });
  if (cond.includes('significant') || cond.startsWith('Peeling')) visit.push('Significant wall repairs are best checked in person.');

  const col = one(a, 'int_color');
  if (col === 'Dark to light') lines.push({ label: 'Dark to light colour change (extra coat)', amount: pct(sub, c.darkToLightPct) });
  if (col === 'Light to dark') lines.push({ label: 'Light to dark colour change', amount: pct(sub, c.lightToDarkPct) });
  if (one(a, 'int_furniture') === 'Furnished, please move it') lines.push({ label: 'Moving furniture', amount: rooms * c.moveFurniturePerRoom });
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
  const sdp = sd === 'Wood shingle' ? c.shinglePct : sd === 'Vinyl or aluminium' ? c.vinylPct : sd === 'Stucco or masonry' ? c.stuccoPct : 0;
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
  const access = one(a, 'ext_access');
  if (access && access !== 'No' && access !== 'Not sure' && body) lines.push({ label: `Access (${access.toLowerCase()})`, amount: pct(body, c.accessPct * (access === 'Very tall sections' ? 2 : 1)) });
}

function cabinets(a: Answers, c: PricingConfig['cabinets'], lines: EstimateLine[]) {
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
}

function trimWork(a: Answers, c: PricingConfig['trim'], lines: EstimateLine[]) {
  const doors = num(a, 'trim_doors'), rooms = num(a, 'trim_rooms');
  const base = doors * c.door + rooms * c.roomOfTrim;
  if (!base) return;
  lines.push({ label: `Trim & doors: ${doors} door${doors === 1 ? '' : 's'}, ${rooms} room${rooms === 1 ? '' : 's'} of trim`, amount: base });
  const cur = one(a, 'trim_current');
  if (cur === 'Stained wood') lines.push({ label: 'Stained trim (extra prep)', amount: pct(base, c.stainedPct) });
  if (cur === 'Painted, yellowed or chipped') lines.push({ label: 'Worn trim (extra prep)', amount: pct(base, c.wornPct) });
}

const roundDown = (n: number) => Math.floor(n / 50) * 50;
const roundUp = (n: number) => Math.ceil(n / 50) * 50;

/** The preliminary estimate for a request. Commercial and "something else" are priced after a visit. */
export function estimatePrice(types: ProjectType[], answers: Answers, priority: boolean, c: PricingConfig = DEFAULT_PRICING): PreliminaryEstimate {
  const lines: EstimateLine[] = [];
  const visit: string[] = [];
  if (types.includes('interior')) interior(answers, c.interior, lines, visit);
  if (types.includes('exterior')) exterior(answers, c.exterior, lines, visit);
  if (types.includes('cabinets')) cabinets(answers, c.cabinets, lines);
  if (types.includes('trim')) trimWork(answers, c.trim, lines);
  if (types.includes('commercial')) visit.push('Commercial work is priced after a visit.');
  if (types.includes('other')) visit.push('“Something else” is priced after we talk it through.');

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
