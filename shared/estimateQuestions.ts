export type ProjectType = 'interior' | 'exterior' | 'cabinets' | 'trim' | 'commercial' | 'other';

// Questions per project type (docs/planning/01 §4.1). Only the branches for the chosen
// project types are shown. Each answer is stored by its id.
export type Question =
  | { id: string; kind: 'choice'; label: string; hint?: string; options: string[] }
  | { id: string; kind: 'multi'; label: string; hint?: string; options: string[] }
  | { id: string; kind: 'number'; label: string; hint?: string; min?: number; max?: number }
  | { id: string; kind: 'text'; label: string; hint?: string };

export const projectTypes: { id: ProjectType; label: string; hint: string }[] = [
  { id: 'interior', label: 'Interior', hint: 'Rooms, ceilings, hallways' },
  { id: 'exterior', label: 'Exterior', hint: 'Siding, trim, doors, decks' },
  { id: 'cabinets', label: 'Cabinets', hint: 'Kitchen or bathroom' },
  { id: 'trim', label: 'Trim & doors', hint: 'Baseboards, casings, doors' },
  { id: 'commercial', label: 'Commercial', hint: 'Offices, shops, rentals' },
  { id: 'other', label: 'Something else', hint: 'Tell us about it' },
];

export const branchTitles: Record<ProjectType, string> = {
  interior: 'Interior', exterior: 'Exterior', cabinets: 'Cabinets', trim: 'Trim & doors', commercial: 'Commercial', other: 'Other',
};

export const branches: Record<ProjectType, Question[]> = {
  interior: [
    { id: 'int_rooms', kind: 'number', label: 'How many rooms?', hint: 'Count hallways and stairways as rooms.', min: 1, max: 40 },
    { id: 'int_size', kind: 'choice', label: 'Typical room size', options: ['Small (bathroom, office)', 'Medium (bedroom)', 'Large (living room, open plan)', 'A mix'] },
    { id: 'int_height', kind: 'choice', label: 'Ceiling height', options: ['About 8 ft', '9 ft', '10 ft or more', 'Vaulted or stairway', 'Very tall (12 ft+ or two-storey)'] },
    { id: 'int_surfaces', kind: 'multi', label: 'What should be painted?', options: ['Walls', 'Ceilings', 'Trim', 'Doors', 'Closets'] },
    { id: 'int_condition', kind: 'choice', label: 'Condition of the walls', hint: 'Pick the closest. Your photos help us check.', options: ['Good – ready for paint', 'Needs sanding', 'Needs minor repairs (nail holes, small dents)', 'Needs patching (cracks, larger holes)', 'Needs significant repairs (peeling, water damage)'] },
    { id: 'int_color', kind: 'choice', label: 'Colour change', options: ['Same or similar colour', 'Light to light', 'Dark to light', 'Light to dark', 'Not decided yet'] },
    { id: 'int_furniture', kind: 'choice', label: 'Furniture in the rooms?', options: ['Rooms will be empty', 'Some furniture, we can move it', 'Furnished, please move it'] },
  ],
  exterior: [
    { id: 'ext_stories', kind: 'choice', label: 'How many storeys?', options: ['1', '1.5 (cape)', '2', '3 or more'] },
    { id: 'ext_size', kind: 'choice', label: 'Roughly how big is the house?', options: ['Small (under 1,500 sq ft)', 'Average (1,500–2,500 sq ft)', 'Large (2,500–3,500 sq ft)', 'Very large (over 3,500 sq ft)', 'Not sure'] },
    { id: 'ext_siding', kind: 'choice', label: 'Siding', options: ['Wood clapboard', 'Wood shingle', 'Vinyl or aluminium', 'Stucco or masonry', 'Not sure'] },
    { id: 'ext_condition', kind: 'multi', label: 'What do you see?', hint: 'Choose any that apply.', options: ['Peeling or flaking', 'Bare wood', 'Soft or rotted wood', 'Mildew', 'Mostly fine'] },
    { id: 'ext_include', kind: 'multi', label: 'Include', options: ['Siding', 'Trim', 'Doors', 'Shutters', 'Garage door', 'Deck or porch'] },
    { id: 'ext_access', kind: 'choice', label: 'Anything that makes access hard?', options: ['No', 'Steep ground', 'Dense landscaping', 'Very tall sections', 'Not sure'] },
  ],
  cabinets: [
    { id: 'cab_size', kind: 'choice', label: 'Kitchen size', options: ['Small (under 20 doors and drawers)', 'Medium (20–35)', 'Large (over 35)', 'Bathroom vanity only'] },
    { id: 'cab_finish', kind: 'choice', label: 'Current finish', options: ['Stained wood', 'Painted', 'Laminate or thermofoil', 'Not sure'] },
    { id: 'cab_extras', kind: 'multi', label: 'Also', options: ['Island', 'Glass-front doors', 'New hardware', 'Inside of boxes'] },
  ],
  trim: [
    { id: 'trim_doors', kind: 'number', label: 'How many doors?', hint: 'Enter 0 if none.', min: 0, max: 80 },
    { id: 'trim_rooms', kind: 'number', label: 'How many rooms of baseboard and casing?', min: 0, max: 40 },
    { id: 'trim_current', kind: 'choice', label: 'Current trim', options: ['Painted, good shape', 'Painted, yellowed or chipped', 'Stained wood', 'Not sure'] },
  ],
  commercial: [
    { id: 'com_kind', kind: 'choice', label: 'Type of property', options: ['Office', 'Retail', 'Apartment turnover', 'Common areas', 'Other'] },
    { id: 'com_size', kind: 'text', label: 'Approximate size', hint: 'Square feet, or number of rooms or units.' },
    { id: 'com_hours', kind: 'choice', label: 'When can we work?', options: ['Business hours', 'Evenings or weekends only', 'Flexible'] },
    { id: 'com_recurring', kind: 'choice', label: 'One-off or ongoing?', options: ['One project', 'Recurring (turnovers, maintenance)'] },
  ],
  other: [{ id: 'oth_desc', kind: 'text', label: 'Tell us about the project', hint: 'What, where, and roughly how big.' }],
};

export const timelines = ['As soon as possible', 'Within a month', '1–3 months', 'Flexible', 'A specific date'];
