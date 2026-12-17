export type ProjectType = 'interior' | 'exterior' | 'cabinets' | 'trim' | 'wallpaper' | 'commercial' | 'other';

// The estimate's questions, per project type (owner's brief 2026-12-16: one question at a time,
// picture choices, a branch of its own for every type). To add or change a question, edit it here:
// the website, the server's validation and the pricing all read this one list. Pricing matches on
// the option text, so when renaming an option used in shared/pricing.ts, change it there too.
//
// - `summary`: the short label in the customer's "Your project" notes.
// - `images`: a picture per option (files under public/estimate/). Options without one show text only.
// - `labels`: what the customer sees, when it differs from the stored option text.
// - `exclusive` (multi only): an option that can't be combined with others, like "Good".
// - `optional`: the customer may skip it.
// - `showIf`: asked only when an earlier answer is one of these (e.g. "Remove the wallpaper?" only after "Yes").
export type Question =
  | { id: string; kind: 'choice'; label: string; summary: string; hint?: string; options: string[]; images?: Record<string, string>; labels?: Record<string, string>; optional?: boolean; showIf?: ShowIf }
  | { id: string; kind: 'multi'; label: string; summary: string; hint?: string; options: string[]; images?: Record<string, string>; exclusive?: string[]; optional?: boolean; showIf?: ShowIf }
  | { id: string; kind: 'number'; label: string; summary: string; hint?: string; min?: number; max?: number; image?: string; optional?: boolean; showIf?: ShowIf }
  | { id: string; kind: 'text'; label: string; summary: string; hint?: string; optional?: boolean; showIf?: ShowIf };

export type ShowIf = { id: string; is: string[] };

/** Whether a question applies, given the answers so far. */
export const applies = (q: { showIf?: ShowIf }, a: Record<string, string | string[] | undefined>) =>
  !q.showIf || (typeof a[q.showIf.id] === 'string' && q.showIf.is.includes(a[q.showIf.id] as string));

export const projectTypes: { id: ProjectType; label: string; hint: string; image: string }[] = [
  { id: 'interior', label: 'Interior', hint: 'Rooms, ceilings, hallways', image: '/estimate/types/interior.webp' },
  { id: 'exterior', label: 'Exterior', hint: 'Siding, trim, doors, decks', image: '/estimate/types/exterior.webp' },
  { id: 'cabinets', label: 'Cabinets', hint: 'Kitchen or bathroom', image: '/estimate/types/cabinets.webp' },
  { id: 'trim', label: 'Trim & doors', hint: 'Baseboards, casings, doors', image: '/estimate/types/trim.webp' },
  { id: 'wallpaper', label: 'Wallpaper removal', hint: 'Stripped and ready for paint', image: '/estimate/types/wallpaper.webp' },
  { id: 'commercial', label: 'Commercial', hint: 'Offices, shops, rentals', image: '/estimate/types/commercial.webp' },
  { id: 'other', label: 'Something else', hint: 'Fences and more', image: '/estimate/types/fence.webp' },
];

export const branchTitles: Record<ProjectType, string> = {
  interior: 'Interior', exterior: 'Exterior', cabinets: 'Cabinets', trim: 'Trim & doors', wallpaper: 'Wallpaper removal', commercial: 'Commercial', other: 'Fence & other',
};

const I = (f: string) => `/estimate/interior/${f}.webp`;
// Exterior, cabinets, trim, commercial and fence pictures are AI-made placeholders (owner, 2026-12-16),
// to be replaced with real job photos over time: see docs/IMAGE-CHECKLIST.md.
const E = (f: string) => `/estimate/exterior/${f}.webp`;
const C = (f: string) => `/estimate/cabinets/${f}.webp`;
const T = (f: string) => `/estimate/trim/${f}.webp`;
const M = (f: string) => `/estimate/commercial/${f}.webp`;
const F = (f: string) => `/estimate/fence/${f}.webp`;

export const branches: Record<ProjectType, Question[]> = {
  interior: [
    { id: 'int_rooms', kind: 'number', label: 'How many rooms?', summary: 'Rooms', hint: 'Count hallways and stairways as rooms.', min: 1, max: 40, image: I('rooms') },
    { id: 'int_size', kind: 'choice', label: 'What size are the rooms?', summary: 'Room size', hint: 'Pick the typical one.', options: ['Small (bathroom, office)', 'Medium (bedroom)', 'Large (living room, open plan)'],
      images: { 'Small (bathroom, office)': I('size-small'), 'Medium (bedroom)': I('size-medium'), 'Large (living room, open plan)': I('size-large') } },
    { id: 'int_height', kind: 'choice', label: 'How high are the ceilings?', summary: 'Ceiling height', options: ['About 8 ft', '9 ft', '10 ft or more', 'Stairway or very tall'],
      images: { 'About 8 ft': I('height-8'), '9 ft': I('height-9'), '10 ft or more': I('height-10'), 'Stairway or very tall': I('height-stair') } },
    { id: 'int_surfaces', kind: 'multi', label: 'What should be painted?', summary: 'Surfaces', hint: 'Choose all that apply.', options: ['Walls', 'Ceilings', 'Trim', 'Doors', 'Closets'],
      images: { Walls: I('surf-walls'), Ceilings: I('surf-ceiling'), Trim: I('surf-trim'), Doors: I('surf-doors'), Closets: I('surf-closets') } },
    { id: 'int_condition', kind: 'multi', label: 'What shape are the walls in?', summary: 'Wall condition', hint: 'Choose all that apply. Your photos help us check.', exclusive: ['Good – ready for paint'],
      options: ['Good – ready for paint', 'Needs sanding', 'Needs minor repairs (nail holes, small dents)', 'Needs patching (cracks, larger holes)', 'Needs significant repairs (peeling, water damage)'],
      images: { 'Good – ready for paint': I('cond-good'), 'Needs sanding': I('cond-sanding'), 'Needs minor repairs (nail holes, small dents)': I('cond-minor'), 'Needs patching (cracks, larger holes)': I('cond-patching'), 'Needs significant repairs (peeling, water damage)': I('cond-significant') } },
    // Wallpaper (owner, 2026-12-17): asked of every interior job; removal only if they say so.
    { id: 'int_wallpaper', kind: 'choice', label: 'Is there wallpaper on any of the walls?', summary: 'Wallpaper', options: ['No', 'Yes'], images: { Yes: I('wallpaper-yes') } },
    { id: 'int_wallpaper_remove', kind: 'choice', label: 'Would you like us to remove the wallpaper?', summary: 'Remove wallpaper', hint: 'Painting over wallpaper often shows seams and can peel later, so we usually recommend removing it.', options: ['Yes, remove it', 'No, paint over it'], showIf: { id: 'int_wallpaper', is: ['Yes'] } },
    { id: 'int_wallpaper_rooms', kind: 'number', label: 'How many of the rooms have wallpaper?', summary: 'Rooms with wallpaper', min: 1, max: 40, showIf: { id: 'int_wallpaper_remove', is: ['Yes, remove it'] } },
    { id: 'int_color', kind: 'choice', label: 'Are you changing the color?', summary: 'Color change', options: ['Same or similar color', 'Light to dark', 'Dark to light', 'Not decided yet'],
      images: { 'Same or similar color': I('color-c'), 'Light to dark': I('color-a'), 'Dark to light': I('color-b') } },
    { id: 'int_furniture', kind: 'choice', label: 'Will there be furniture in the rooms?', summary: 'Furniture', options: ['Rooms will be empty', 'Some furniture, we can move it', 'Furnished, please move it'],
      images: { 'Rooms will be empty': I('furn-empty'), 'Some furniture, we can move it': I('furn-some'), 'Furnished, please move it': I('furn-full') } },
    { id: 'int_paint', kind: 'choice', label: 'Any paint preference?', summary: 'Paint', hint: 'Optional: most people let us choose (Sherwin-Williams, eggshell walls, flat ceilings).', optional: true,
      options: ['Recommend for me', 'Low odor (zero VOC)', 'Extra washable (kids, pets)', 'Flat or matte walls', 'A specific product (tell us in the notes)'] },
  ],
  exterior: [
    { id: 'ext_include', kind: 'multi', label: 'Which parts of the house?', summary: 'Painting', hint: 'Choose all that apply.', options: ['Siding', 'Trim', 'Doors', 'Shutters', 'Windows', 'Railings', 'Garage door', 'Deck or porch'],
      images: { Siding: E('part-siding'), Trim: E('part-trim'), Doors: E('part-doors'), Shutters: E('part-shutters'), Windows: E('part-windows'), Railings: E('part-railings'), 'Garage door': E('part-garage'), 'Deck or porch': E('part-deck') } },
    { id: 'ext_stories', kind: 'choice', label: 'How many stories?', summary: 'Stories', options: ['1', '1.5 (cape)', '2', '3 or more'],
      labels: { '1': '1 story', '1.5 (cape)': '1½ stories (cape)', '2': '2 stories', '3 or more': '3 or more stories' },
      images: { '1': E('stories-1'), '1.5 (cape)': E('stories-cape'), '2': E('stories-2'), '3 or more': E('stories-3') } },
    { id: 'ext_size', kind: 'choice', label: 'Roughly how big is the house?', summary: 'House size', options: ['Small (under 1,500 sq ft)', 'Average (1,500–2,500 sq ft)', 'Large (2,500–3,500 sq ft)', 'Very large (over 3,500 sq ft)', 'Not sure'] },
    { id: 'ext_siding', kind: 'choice', label: 'What is the siding?', summary: 'Siding', options: ['Wood clapboard', 'Wood shingle', 'Vinyl or aluminum', 'Fiber cement', 'Stucco or masonry', 'Not sure'],
      images: { 'Wood clapboard': E('part-siding'), 'Wood shingle': E('siding-shingle'), 'Vinyl or aluminum': E('siding-vinyl'), 'Fiber cement': E('siding-fiber'), 'Stucco or masonry': E('siding-stucco') } },
    { id: 'ext_condition', kind: 'multi', label: 'What do you see on the outside?', summary: 'Condition', hint: 'Choose any that apply.', exclusive: ['Mostly fine'], options: ['Mostly fine', 'Peeling or flaking', 'Chalky or faded', 'Bare wood', 'Soft or rotted wood', 'Mildew'],
      images: { 'Mostly fine': E('stories-2'), 'Peeling or flaking': E('cond-peeling'), 'Chalky or faded': E('cond-chalky'), 'Bare wood': E('cond-bare'), 'Soft or rotted wood': E('cond-rot'), Mildew: E('cond-mildew') } },
    { id: 'ext_access', kind: 'choice', label: 'Anything that makes it hard to reach?', summary: 'Access', options: ['No', 'Steep ground', 'Dense landscaping', 'Very tall sections', 'Not sure'] },
    { id: 'ext_color', kind: 'choice', label: 'Are you changing colors?', summary: 'Colors', options: ['Same or similar colors', 'New colors', 'Not decided yet'] },
  ],
  cabinets: [
    { id: 'cab_room', kind: 'multi', label: 'Which cabinets?', summary: 'Cabinets', hint: 'Choose all that apply.', options: ['Kitchen', 'Bathroom', 'Laundry or built-ins'] },
    { id: 'cab_size', kind: 'choice', label: 'How many doors and drawers?', summary: 'Doors and drawers', options: ['Small (under 20 doors and drawers)', 'Medium (20–35)', 'Large (over 35)', 'Bathroom vanity only'] },
    { id: 'cab_installed', kind: 'choice', label: 'Are the cabinets installed?', summary: 'Installed', options: ['Installed', 'Already removed'] },
    { id: 'cab_finish', kind: 'choice', label: 'What is the current finish?', summary: 'Current finish', options: ['Stained wood', 'Painted', 'Laminate or thermofoil', 'Not sure'],
      images: { 'Stained wood': C('finish-stained'), Painted: C('finish-painted'), 'Laminate or thermofoil': C('finish-laminate') } },
    { id: 'cab_condition', kind: 'multi', label: 'What shape are they in?', summary: 'Condition', hint: 'Choose all that apply.', exclusive: ['Good'], options: ['Good', 'Worn or chipped (needs sanding)', 'Damaged or needs repairs'],
      images: { Good: C('finish-painted'), 'Worn or chipped (needs sanding)': C('cond-worn'), 'Damaged or needs repairs': C('cond-damaged') } },
    { id: 'cab_color', kind: 'choice', label: 'What color are you thinking?', summary: 'New color', options: ['White or off-white', 'A color', 'Two-tone (island different)', 'Not decided yet'] },
    { id: 'cab_paint', kind: 'choice', label: 'Any finish preference?', summary: 'Finish', hint: 'Optional: we use a hard, smooth cabinet enamel in satin unless you’d like otherwise.', optional: true,
      options: ['Recommend for me', 'Satin (soft shine)', 'Semi-gloss (shinier, easiest to wipe)', 'A specific product (tell us in the notes)'] },
    { id: 'cab_extras', kind: 'multi', label: 'Anything else?', summary: 'Extras', hint: 'Choose any, or skip.', optional: true, options: ['Island', 'Glass-front doors', 'New hardware', 'Inside of boxes'] },
  ],
  trim: [
    { id: 'trim_where', kind: 'choice', label: 'Inside or outside?', summary: 'Where', options: ['Inside', 'Outside', 'Both'] },
    { id: 'trim_types', kind: 'multi', label: 'Which trim?', summary: 'Trim', hint: 'Choose all that apply.', options: ['Baseboards', 'Door casings', 'Window trim', 'Crown molding', 'Wainscoting'],
      images: { Baseboards: T('type-baseboards'), 'Door casings': T('type-casings'), 'Window trim': T('type-window'), 'Crown molding': T('type-crown'), Wainscoting: T('type-wainscoting') } },
    { id: 'trim_rooms', kind: 'number', label: 'How many rooms of trim?', summary: 'Rooms of trim', hint: 'Enter 0 for doors only.', min: 0, max: 40 },
    { id: 'trim_doors', kind: 'number', label: 'How many doors?', summary: 'Doors', hint: 'Enter 0 if none.', min: 0, max: 80 },
    { id: 'trim_current', kind: 'choice', label: 'What is the trim like now?', summary: 'Current trim', options: ['Painted, good shape', 'Painted, yellowed or chipped', 'Stained wood', 'Not sure'] },
    { id: 'trim_finish', kind: 'choice', label: 'Any finish preference?', summary: 'Finish', hint: 'Most people let us choose: we use a hard-wearing semi-gloss enamel.', options: ['Recommend for me', 'Semi-gloss (shinier, easiest to wipe)', 'Satin (softer shine)'] },
    { id: 'trim_color', kind: 'choice', label: 'Which color?', summary: 'Color', options: ['Same color', 'White', 'A new color', 'Not decided yet'] },
  ],
  wallpaper: [
    { id: 'wp_rooms', kind: 'number', label: 'How many rooms have wallpaper to remove?', summary: 'Rooms', min: 1, max: 40, image: I('wallpaper-yes') },
    { id: 'wp_size', kind: 'choice', label: 'What size are the rooms?', summary: 'Room size', hint: 'Pick the typical one.', options: ['Small (bathroom, office)', 'Medium (bedroom)', 'Large (living room, open plan)'],
      images: { 'Small (bathroom, office)': I('size-small'), 'Medium (bedroom)': I('size-medium'), 'Large (living room, open plan)': I('size-large') } },
    { id: 'wp_layers', kind: 'choice', label: 'How many layers of wallpaper?', summary: 'Layers', options: ['One layer', 'More than one', 'Not sure'] },
    { id: 'wp_walls', kind: 'choice', label: 'What are the walls under it?', summary: 'Walls', hint: 'Older homes often have plaster.', options: ['Drywall', 'Plaster', 'Not sure'] },
    { id: 'wp_paint', kind: 'choice', label: 'Painting afterwards?', summary: 'After removal', hint: 'To have us paint too, also choose Interior painting.', options: ['We’ll paint it ourselves', 'Paragon will paint it', 'Not sure yet'] },
  ],
  commercial: [
    { id: 'com_kind', kind: 'choice', label: 'What kind of property?', summary: 'Property', options: ['Office', 'Retail', 'Apartment turnover', 'Common areas', 'Medical or school', 'Warehouse or industrial', 'Other'],
      images: { Office: M('office'), Retail: M('retail'), 'Apartment turnover': M('apartment'), 'Common areas': M('common'), 'Medical or school': M('medical'), 'Warehouse or industrial': M('warehouse') } },
    { id: 'com_where', kind: 'choice', label: 'Inside or outside?', summary: 'Where', options: ['Interior', 'Exterior', 'Both'] },
    { id: 'com_sqft', kind: 'choice', label: 'Roughly how much space?', summary: 'Size', options: ['Under 2,000 sq ft', '2,000–5,000 sq ft', '5,000–10,000 sq ft', '10,000–25,000 sq ft', 'Over 25,000 sq ft', 'Not sure'] },
    { id: 'com_areas', kind: 'multi', label: 'Which areas?', summary: 'Areas', hint: 'Choose all that apply.', options: ['Offices', 'Hallways', 'Common areas', 'Restrooms', 'Stairwells', 'Exterior walls'] },
    { id: 'com_condition', kind: 'choice', label: 'What shape are the surfaces in?', summary: 'Condition', options: ['Good', 'Scuffs and dings', 'Needs repairs', 'Not sure'] },
    { id: 'com_hours', kind: 'choice', label: 'When can we work?', summary: 'Hours', options: ['Business hours', 'Evenings or weekends only', 'Flexible'] },
    { id: 'com_recurring', kind: 'choice', label: 'One project or ongoing?', summary: 'Type of work', options: ['One project', 'Recurring (turnovers, maintenance)'] },
    { id: 'com_size', kind: 'text', label: 'Anything about access or scheduling?', summary: 'Notes', hint: 'For example: number of units, tenants in place, security sign-in.', optional: true },
  ],
  other: [
    { id: 'fence_material', kind: 'choice', label: 'What is the fence made of?', summary: 'Fence', hint: 'Not a fence? Choose “Something else”.', options: ['Wood', 'Vinyl', 'Metal or iron', 'Brick or stone wall', 'Something else'],
      images: { Wood: '/estimate/types/fence.webp', Vinyl: F('mat-vinyl'), 'Metal or iron': F('mat-metal'), 'Brick or stone wall': F('mat-brick') } },
    { id: 'fence_length', kind: 'choice', label: 'Roughly how long is it?', summary: 'Length', hint: 'A normal step is about 2½ ft.', options: ['Under 50 ft', '50–100 ft', '100–200 ft', '200–300 ft', 'Over 300 ft', 'Not sure'] },
    { id: 'fence_height', kind: 'choice', label: 'How tall?', summary: 'Height', options: ['4 ft or less', '5–6 ft', 'Over 6 ft'] },
    { id: 'fence_sides', kind: 'choice', label: 'One side or both?', summary: 'Sides', options: ['One side', 'Both sides'] },
    { id: 'fence_condition', kind: 'multi', label: 'What shape is it in?', summary: 'Condition', hint: 'Choose all that apply.', exclusive: ['Good'], options: ['Good', 'Weathered or gray', 'Peeling paint or stain', 'Damaged or loose boards'],
      images: { Good: '/estimate/types/fence.webp', 'Weathered or gray': F('cond-weathered'), 'Peeling paint or stain': F('cond-peeling'), 'Damaged or loose boards': F('cond-damaged') } },
    // We recommend the product (shared/recommend.ts) instead of asking for one (owner, 2026-12-17).
    { id: 'fence_look', kind: 'choice', label: 'What look do you want?', summary: 'Look', hint: 'No need to know paint types: we’ll recommend the right product for your fence.',
      options: ['Natural wood look', 'A solid color', 'Just protect it (clear)', 'Recommend for me'],
      images: { 'Natural wood look': F('finish-semi'), 'A solid color': F('finish-solid'), 'Just protect it (clear)': F('finish-sealer') } },
    { id: 'fence_color', kind: 'choice', label: 'Changing the color?', summary: 'Color', options: ['Same color', 'New color', 'Not decided yet'] },
    { id: 'fence_access', kind: 'choice', label: 'Is it easy to get along both sides?', summary: 'Access', options: ['Easy', 'Plants or shrubs along it', 'Slope or uneven ground', 'Neighbor’s side is hard to reach'] },
    { id: 'oth_desc', kind: 'text', label: 'Anything else we should know?', summary: 'Details', hint: 'Or tell us about a project that isn’t a fence.', optional: true },
  ],
};

export const timelines = ['As soon as possible', 'Within a month', '1–3 months', 'Flexible', 'A specific date'];

/** Options removed or renamed in v2 (Dec 2026), still accepted from older links and saved answers. */
export const legacyOptions: Record<string, string[]> = {
  int_size: ['A mix'],
  int_height: ['Vaulted or stairway', 'Very tall (12 ft+ or two-storey)'],
  int_color: ['Same or similar colour', 'Light to light'],
  ext_siding: ['Vinyl or aluminium'],
  cab_room: ['Kitchen and bathroom', 'Other (laundry, built-ins)'],
  fence_material: ['Chain link'],
  fence_color: ['Natural wood look'],
  trim_finish: ['Semi-gloss', 'Satin', 'Not sure'],
};

/** Answers saved as one value before a question allowed several (Dec 2026) still read as a list. */
export const asList = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
