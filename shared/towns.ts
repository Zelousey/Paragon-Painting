// Service area around Holland, MA (docs/planning/05_SERVICE_AREA.md).
// Coordinates are approximate town centres, used only to draw the draft map. They are
// never a customer's location: public project markers sit at the town centre.
export type Tier = 'base' | 'core' | 'standard';

export type Town = { slug: string; name: string; lat: number; lon: number; tier: Tier };

export const towns: Town[] = [
  { slug: 'holland', name: 'Holland', lat: 42.094, lon: -72.157, tier: 'base' },
  { slug: 'brimfield', name: 'Brimfield', lat: 42.123, lon: -72.2, tier: 'core' },
  { slug: 'sturbridge', name: 'Sturbridge', lat: 42.108, lon: -72.079, tier: 'core' },
  { slug: 'wales', name: 'Wales', lat: 42.07, lon: -72.222, tier: 'core' },
  { slug: 'monson', name: 'Monson', lat: 42.104, lon: -72.319, tier: 'core' },
  { slug: 'southbridge', name: 'Southbridge', lat: 42.075, lon: -72.034, tier: 'core' },
  { slug: 'charlton', name: 'Charlton', lat: 42.135, lon: -71.97, tier: 'core' },
  { slug: 'brookfield', name: 'Brookfield', lat: 42.214, lon: -72.1, tier: 'core' },
  { slug: 'palmer', name: 'Palmer', lat: 42.158, lon: -72.329, tier: 'standard' },
  { slug: 'warren', name: 'Warren', lat: 42.212, lon: -72.191, tier: 'standard' },
  { slug: 'west-brookfield', name: 'West Brookfield', lat: 42.236, lon: -72.142, tier: 'standard' },
  { slug: 'east-brookfield', name: 'East Brookfield', lat: 42.228, lon: -72.048, tier: 'standard' },
  { slug: 'north-brookfield', name: 'North Brookfield', lat: 42.267, lon: -72.082, tier: 'standard' },
  { slug: 'spencer', name: 'Spencer', lat: 42.244, lon: -71.993, tier: 'standard' },
  { slug: 'dudley', name: 'Dudley', lat: 42.045, lon: -71.93, tier: 'standard' },
  { slug: 'webster', name: 'Webster', lat: 42.05, lon: -71.88, tier: 'standard' },
  { slug: 'oxford', name: 'Oxford', lat: 42.117, lon: -71.865, tier: 'standard' },
  { slug: 'hampden', name: 'Hampden', lat: 42.064, lon: -72.412, tier: 'standard' },
  { slug: 'wilbraham', name: 'Wilbraham', lat: 42.124, lon: -72.432, tier: 'standard' },
  { slug: 'ware', name: 'Ware', lat: 42.26, lon: -72.24, tier: 'standard' },
];

export const townBySlug = (slug: string) => towns.find((t) => t.slug === slug);

// The MA–CT line along the bottom of the service area (it runs nearly straight east–west here).
export const STATE_LINE_LAT = 42.026;

/**
 * The service area as a map shape (owner, 2026-12-17: Massachusetts only, no circle into
 * Connecticut): the outline around every served town, padded by `padKm`, cut at the state line.
 */
export function serviceArea(padKm = 6): [number, number][] {
  const pts: [number, number][] = [];
  for (const t of towns) {
    const dLat = padKm / 111, dLon = padKm / (111 * Math.cos((t.lat * Math.PI) / 180));
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI; pts.push([t.lat + dLat * Math.sin(a), t.lon + dLon * Math.cos(a)]); }
  }
  // Convex hull (monotone chain) in lon/lat.
  const p = [...pts].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of [...p].reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  // Keep the part north of the state line (clip by one horizontal edge).
  const out: [number, number][] = [];
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length];
    const ina = a[0] >= STATE_LINE_LAT, inb = b[0] >= STATE_LINE_LAT;
    if (ina) out.push(a);
    if (ina !== inb) { const t = (STATE_LINE_LAT - a[0]) / (b[0] - a[0]); out.push([STATE_LINE_LAT, a[1] + t * (b[1] - a[1])]); }
  }
  return out;
}

export const tierLabel: Record<Tier, string> = { base: 'Home base', core: 'Close by (about 20 minutes)', standard: 'Also serving (up to about 40 minutes)' };
