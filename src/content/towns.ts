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
