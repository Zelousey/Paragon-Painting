// Portfolio projects: what the website shows on Our work, the map, town and service pages.
// Stored in Firestore `publicProjects` and edited by the owner/admin in the dashboard.
// Until the owner has saved any, the site shows the starter projects below (the owner's own
// photos, already in the repository under public/projects/).
import type { ProjectType } from './estimateQuestions';

export const PHOTO_KINDS = ['before', 'after', 'progress', 'crew'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

export type ProjectPhoto = {
  src: string; // full size: /projects/... (starter) or a Firebase Storage download URL
  srcSm?: string; // small version for cards; falls back to src
  kind: PhotoKind;
  caption: string;
};

export type PublicProject = {
  id: string;
  slug: string;
  title: string;
  type: ProjectType;
  services: string[]; // service slugs this project illustrates
  townSlug: string | null; // null until the owner adds the town (then it appears on the map)
  completed: string; // 'YYYY-MM' or ''
  size: string;
  summary: string;
  photos: ProjectPhoto[];
  published: boolean;
  featured: boolean;
  order: number;
};

export const SERVICE_OPTIONS: { slug: string; label: string }[] = [
  { slug: 'interior-painting', label: 'Interior painting' },
  { slug: 'exterior-painting', label: 'Exterior painting' },
  { slug: 'cabinet-painting', label: 'Cabinets' },
  { slug: 'trim-and-doors', label: 'Trim & doors' },
  { slug: 'ceilings', label: 'Ceilings' },
  { slug: 'decks-and-fences', label: 'Decks, docks & fences' },
  { slug: 'drywall-repair', label: 'Drywall repair' },
  { slug: 'commercial-painting', label: 'Commercial' },
  { slug: 'power-washing', label: 'Power washing' },
  { slug: 'specialty', label: 'Specialty / floors' },
];

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'project';

const p = (dir: string, file: string, kind: PhotoKind, caption: string): ProjectPhoto => ({
  src: `/projects/${dir}/${file}.webp`,
  srcSm: `/projects/${dir}/${file}-sm.webp`,
  kind,
  caption,
});

// Descriptions only say what the photos show; the owner adds towns, dates and details.
export const starterProjects: PublicProject[] = [
  {
    id: 'starter-living-room-bay-nook', slug: 'living-room-and-bay-window-nook', title: 'Living room and bay window nook', type: 'interior',
    services: ['interior-painting', 'trim-and-doors', 'drywall-repair'], townSlug: null, completed: '', size: 'Living room and dining nook',
    summary: 'Colour samples tested on the walls, then the living room painted a warm taupe. In the bay window, patched walls were finished smooth and the new built-in bench and window trim painted crisp white.',
    photos: [
      p('living-room-bay-nook', 'before-1', 'before', 'Before: colour samples on the old grey walls'),
      p('living-room-bay-nook', 'after-1', 'after', 'After: warm taupe walls'),
      p('living-room-bay-nook', 'before-2', 'before', 'Before: patched walls and a bare plywood bench'),
      p('living-room-bay-nook', 'after-2', 'after', 'After: smooth walls, white bench and trim'),
    ],
    published: true, featured: true, order: -2,
  },
  {
    id: 'starter-office-accent-walls', slug: 'office-accent-walls', title: 'Office accent walls', type: 'commercial',
    services: ['commercial-painting', 'interior-painting'], townSlug: null, completed: '', size: 'Two-window office suite',
    summary: 'A plain white office repainted with a soft mauve and a slate grey accent wall, cutting in clean lines under the open black ceiling.',
    photos: [
      p('office-accent-walls', 'before-1', 'before', 'Before: plain white walls'),
      p('office-accent-walls', 'after-1', 'after', 'After: soft mauve walls'),
      p('office-accent-walls', 'before-2', 'before', 'Before: the other side of the room'),
      p('office-accent-walls', 'after-2', 'after', 'After: slate grey accent wall'),
    ],
    published: true, featured: true, order: -1,
  },
  {
    id: 'starter-lakefront-deck', slug: 'lakefront-deck', title: 'Lakefront deck repaint', type: 'exterior',
    services: ['decks-and-fences', 'exterior-painting'], townSlug: null, completed: '', size: 'Large wraparound deck',
    summary: 'A weathered, peeling deck on a lake house, prepared and repainted in a soft blue that sits well with the white railings and grey shingles.',
    photos: [p('lakefront-deck', 'before-1', 'before', 'Before: worn, peeling deck boards'), p('lakefront-deck', 'after-1', 'after', 'After: repainted in a soft blue')],
    published: true, featured: true, order: 1,
  },
  {
    id: 'starter-lakefront-dock', slug: 'lakefront-dock', title: 'Lakeside dock refinish', type: 'exterior',
    services: ['decks-and-fences', 'power-washing'], townSlug: null, completed: '', size: 'Fixed dock platform',
    summary: 'Faded, flaking red dock boards cleaned, prepared and refinished in a clean grey that matches the granite steps.',
    photos: [p('lakefront-dock', 'before-1', 'before', 'Before: faded red paint, worn through in places'), p('lakefront-dock', 'after-1', 'after', 'After: refinished in grey')],
    published: true, featured: true, order: 2,
  },
  {
    id: 'starter-screened-porch', slug: 'screened-porch-floor', title: 'Screened porch floor stain', type: 'exterior',
    services: ['decks-and-fences'], townSlug: null, completed: '', size: 'Screened porch',
    summary: 'New pressure-treated porch floor and posts stained a warm cedar tone.',
    photos: [p('screened-porch', 'before-1', 'before', 'Before: new, unfinished boards'), p('screened-porch', 'after-1', 'after', 'After: stained a warm cedar tone')],
    published: true, featured: true, order: 3,
  },
  {
    id: 'starter-deck-stairs-patio', slug: 'deck-stairs-and-patio', title: 'Deck, stairs and patio refresh', type: 'exterior',
    services: ['decks-and-fences', 'exterior-painting'], townSlug: null, completed: '', size: 'Second-storey deck, stairs and patio',
    summary: 'A tired red deck and long staircase repainted in a deep red, and the stamped-concrete patio below coated in a light grey.',
    photos: [
      p('deck-stairs-patio', 'before-1', 'before', 'Before: faded deck and stairs'),
      p('deck-stairs-patio', 'after-1', 'after', 'After: deck and stairs repainted'),
      p('deck-stairs-patio', 'progress-1', 'progress', 'Coating the patio'),
    ],
    published: true, featured: false, order: 4,
  },
  {
    id: 'starter-boiler-room', slug: 'boiler-room-floor', title: 'Boiler room floor coating', type: 'commercial',
    services: ['commercial-painting', 'specialty'], townSlug: null, completed: '', size: 'Commercial mechanical room',
    summary: 'A stained, rust-marked concrete floor in a commercial boiler room cleaned and coated in a durable grey floor finish.',
    photos: [p('boiler-room-floor', 'before-1', 'before', 'Before: stained concrete'), p('boiler-room-floor', 'after-1', 'after', 'After: grey floor coating')],
    published: true, featured: true, order: 5,
  },
  {
    id: 'starter-office-walls', slug: 'office-walls', title: 'Office and play space repaint', type: 'commercial',
    services: ['commercial-painting', 'interior-painting'], townSlug: null, completed: '', size: 'Open-plan office and hallway',
    summary: 'Walls in a commercial office and children’s play space repainted from grey to a soft pink, with the black ceiling and trim lines kept crisp.',
    photos: [
      p('office-walls', 'before-1', 'before', 'Before: grey walls'),
      p('office-walls', 'after-2', 'after', 'After: soft pink walls'),
      p('office-walls', 'before-2', 'before', 'Before: hallway side'),
      p('office-walls', 'after-1', 'after', 'After: hallway side'),
    ],
    published: true, featured: false, order: 6,
  },
];

export const crewPhoto = p('crew', 'ladder', 'crew', 'Paragon crew at work');

// TEMPORARY filler crew photos chosen by the owner (2026-11-30); to be replaced with
// normal crew photos before the site is shared with customers.
export const crewPhotos: ProjectPhoto[] = [
  p('crew', 'filler-1', 'crew', 'Paragon crew'),
  p('crew', 'filler-2', 'crew', 'Paragon crew'),
  p('crew', 'filler-3', 'crew', 'Paragon crew'),
];

// The three projects in the home page's "Our Work" row, in order (owner, 2026-12-14: keep the
// office and the deck, show the boiler room instead of the bay-window living room). Any slug that
// isn't published falls back to the featured projects.
// Projects shown only under Our Work (/work), never on the home, services, areas or colour pages
// (owner brief 2026-12-17: the living-room photo with the messy couch belongs in Our Work only).
export const OUR_WORK_ONLY_SLUGS = ['living-room-and-bay-window-nook'];

export const HOME_WORK_SLUGS = ['office-accent-walls', 'boiler-room-floor', 'lakefront-deck'];

export function coverPhoto(pr: PublicProject): ProjectPhoto | undefined {
  return pr.photos.find((x) => x.kind === 'after') ?? pr.photos[0];
}

export function beforeAfterPair(pr: PublicProject): { before: ProjectPhoto; after: ProjectPhoto } | null {
  const before = pr.photos.find((x) => x.kind === 'before');
  const after = pr.photos.find((x) => x.kind === 'after');
  return before && after ? { before, after } : null;
}
