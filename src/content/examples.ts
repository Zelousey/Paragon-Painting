// EXAMPLE before/after photos (AI-generated, 2026-12-14) for services that don't have the owner's
// own photos yet. They are NOT Paragon projects: they are only ever shown on service pages with an
// "Example photo" label, never in Our Work, on the map or as a project. Replace each with real job
// photos when available, then delete its entry here and its folder in public/examples/.
export type ExamplePair = { before: { src: string; srcSm: string; caption: string }; after: { src: string; srcSm: string; caption: string } };

const pair = (slug: string, before: string, after: string): ExamplePair => ({
  before: { src: `/examples/${slug}/before.webp`, srcSm: `/examples/${slug}/before-sm.webp`, caption: before },
  after: { src: `/examples/${slug}/after.webp`, srcSm: `/examples/${slug}/after-sm.webp`, caption: after },
});

export const serviceExamples: Record<string, ExamplePair> = {
  'cabinet-painting': pair('cabinet-painting', 'Worn oak cabinets', 'Painted white uppers, navy lowers, new pulls'),
  ceilings: pair('ceilings', 'Stained, patchy ceiling', 'Clean, even flat white'),
  'exterior-painting': pair('exterior-painting', 'Faded, peeling clapboard siding', 'Slate blue siding, crisp white trim'),
  'power-washing': pair('power-washing', 'Algae and mildew on vinyl siding', 'Washed clean'),
};

export const EXAMPLE_NOTE = 'Example photos showing the kind of result to expect. Not a Paragon project: photos of our own work are being added.';

/** A single example "in action" photo used as a service page's main picture (owner, 2026-12-16). */
export const serviceHeroExamples: Record<string, { src: string; srcSm: string; caption: string }> = {
  'power-washing': { src: '/examples/power-washing/action.webp', srcSm: '/examples/power-washing/action-sm.webp', caption: 'Power washing vinyl siding' },
};
