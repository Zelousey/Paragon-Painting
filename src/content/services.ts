export type ProjectType = 'interior' | 'exterior' | 'cabinets' | 'trim' | 'commercial' | 'other';

export type Service = {
  slug: string;
  name: string;
  type: ProjectType;
  short: string;
  intro: string;
  includes: string[];
  goodToKnow: string[];
};

// Draft copy. The owner should confirm which services Paragon actually offers before launch.
export const services: Service[] = [
  {
    slug: 'interior-painting',
    name: 'Interior painting',
    type: 'interior',
    short: 'Walls, ceilings, trim and doors, with furniture protected and rooms left clean.',
    intro:
      'Most interior jobs are won or lost in the preparation. We patch, sand, caulk and prime where it is needed, then apply even coats with clean lines at the ceiling and trim.',
    includes: ['Furniture moved and covered', 'Patching of nail holes and small cracks', 'Two finish coats as standard', 'Daily clean-up, final walkthrough'],
    goodToKnow: ['Most single rooms take one to two days.', 'Changing from a dark to a light colour usually needs a primer coat.'],
  },
  {
    slug: 'exterior-painting',
    name: 'Exterior painting',
    type: 'exterior',
    short: 'Siding, trim, doors and shutters, prepared properly so the finish lasts.',
    intro:
      'New England weather is hard on paint. We scrape, sand and spot-prime bare wood, replace failed caulk and choose products suited to the surface and its exposure.',
    includes: ['Washing and scraping', 'Spot-priming bare wood', 'Caulking of gaps and joints', 'Landscaping protected'],
    goodToKnow: ['Exterior season in Central Mass runs roughly May to October.', 'Homes built before 1978 are worked lead-safe.'],
  },
  {
    slug: 'cabinet-painting',
    name: 'Cabinet painting & refinishing',
    type: 'cabinets',
    short: 'A factory-smooth finish on kitchen and bathroom cabinets, for a fraction of replacement.',
    intro:
      'Doors and drawer fronts are removed, labelled and finished separately for a smooth sprayed coat; the boxes are cleaned, deglossed, primed and painted in place.',
    includes: ['Degreasing and deglossing', 'Bonding primer', 'Durable cabinet-grade enamel', 'Hardware reinstalled or replaced'],
    goodToKnow: ['A typical kitchen takes about a week, start to finish.', 'Laminate and thermofoil cabinets need special primers; ask us first.'],
  },
  {
    slug: 'trim-and-doors',
    name: 'Trim & doors',
    type: 'trim',
    short: 'Baseboards, casings, crown and doors: the details that make a room look finished.',
    intro: 'Trim takes the most wear and shows the most detail. We fill, sand and caulk before brushing or spraying a hard-wearing finish.',
    includes: ['Gaps caulked and holes filled', 'Sanding between coats', 'Doors painted on both sides on request'],
    goodToKnow: ['Oil-to-latex changes need a bonding primer.'],
  },
  {
    slug: 'ceilings',
    name: 'Ceiling painting',
    type: 'interior',
    short: 'Flat, even ceilings without roller marks, including stain blocking.',
    intro: 'Ceilings show every flaw in raking light. We treat water stains with a blocking primer and roll in consistent sections for an even finish.',
    includes: ['Stain-blocking primer where needed', 'Flat ceiling paint', 'Floors and furniture covered'],
    goodToKnow: ['Popcorn ceilings in older homes may need testing before any work.'],
  },
  {
    slug: 'decks-and-fences',
    name: 'Deck & fence staining',
    type: 'exterior',
    short: 'Cleaning, brightening and staining or painting decks, railings and fences.',
    intro: 'We clean and prepare the wood so stain soaks in evenly, then choose a transparent, semi-transparent or solid finish to suit the wood and how it is used.',
    includes: ['Washing and brightening', 'Loose boards and nails noted', 'Stain or paint applied by brush and roller'],
    goodToKnow: ['Structural deck repairs are referred to a licensed builder.'],
  },
  {
    slug: 'drywall-repair',
    name: 'Drywall preparation & repairs',
    type: 'interior',
    short: 'Holes, cracks, dents and tape lines repaired so they disappear under paint.',
    intro: 'Small repairs are part of every interior job. Larger patches are cut in, taped, mudded and sanded smooth before priming.',
    includes: ['Patches up to a few square feet', 'Tape and crack repair', 'Texture matching where possible'],
    goodToKnow: ['Water damage is only repaired after the leak is fixed.'],
  },
  {
    slug: 'commercial-painting',
    name: 'Commercial painting',
    type: 'commercial',
    short: 'Offices, shops, common areas and apartment turnovers, scheduled around your business.',
    intro: 'We work evenings and weekends where needed, provide certificates of insurance, and keep units and common areas usable while we work.',
    includes: ['After-hours scheduling', 'Certificates of insurance on request', 'Per-unit pricing for turnovers'],
    goodToKnow: ['Property managers can set up a standing price list for unit turnovers.'],
  },
  {
    slug: 'specialty',
    name: 'Other specialty work',
    type: 'other',
    short: 'Accent walls, wallpaper removal, garage floors and other projects. Ask us.',
    intro: 'If your project is not listed, send us photos through the estimate form and we will tell you honestly whether it is something we do well.',
    includes: ['Wallpaper removal', 'Accent and feature walls', 'Garage and basement walls'],
    goodToKnow: ['We will refer you to a specialist when that is the better choice.'],
  },
];

export const serviceBySlug = (slug: string) => services.find((s) => s.slug === slug);
