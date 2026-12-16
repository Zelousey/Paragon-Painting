// Checklist system: reusable templates (checklistTemplates/{id}) that are copied onto a job as
// independent checklists (jobs/{jobId}/checklists/{id}). Copying means later template edits never
// change a checklist a crew is already working through.

export const CHECKLIST_CATEGORIES = [
  { id: 'estimating', label: 'Estimating' },
  { id: 'prep', label: 'Job preparation' },
  { id: 'daily_cleanup', label: 'Daily cleanup' },
  { id: 'quality', label: 'Quality control' },
  { id: 'final_cleanup', label: 'Final cleanup' },
  { id: 'supplies', label: 'Supplies & materials' },
  { id: 'equipment', label: 'Equipment loading' },
  { id: 'inspection', label: 'Property inspection' },
  { id: 'assignment', label: 'Job assignments' },
  { id: 'paint_inventory', label: 'Paint inventory' },
  { id: 'custom', label: 'Custom' },
] as const;
export type ChecklistCategory = (typeof CHECKLIST_CATEGORIES)[number]['id'];
export const categoryLabel = (c: string) => CHECKLIST_CATEGORIES.find((x) => x.id === c)?.label ?? 'Custom';

/** What a checklist item records besides "done". */
export const ITEM_KINDS = [
  { id: 'task', label: 'Task' },
  { id: 'measurement', label: 'Measurement' },
  { id: 'quantity', label: 'Quantity' },
  { id: 'text', label: 'Information to record' },
  { id: 'supply', label: 'Supply item' },
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number]['id'];

export type TemplateItem = {
  id: string;
  title: string;
  description: string;
  kind: ItemKind;
  required: boolean;
  requirePhoto: boolean;
  unit?: string; // e.g. 'sq ft', 'gal', 'ft'
};

export type ChecklistTemplate = {
  id: string;
  name: string;
  category: ChecklistCategory;
  description: string;
  items: TemplateItem[];
  blocksCompletion: boolean; // a job can't be marked complete until this checklist is finished
  starter?: string; // key of the built-in starter it came from
};

export type ItemPhoto = { path: string; url: string; at: string; by: string };
export type SupplyInfo = { needed: string; have: string; toBuy: string; buyer: string; purchased: boolean };

export type ChecklistItem = TemplateItem & {
  done: boolean;
  doneBy: string | null; // uid
  doneByName: string | null;
  doneAt: string | null; // ISO time
  assignee: string | null; // uid of the staff member responsible
  note: string;
  value: string; // measurement / quantity / recorded information
  photos: ItemPhoto[];
  supply?: SupplyInfo;
  // Owner's extra instruction for this one job (2026-12-16): shown first, marked "Special request".
  special?: boolean;
  addedByName?: string;
};

export type JobChecklist = {
  id: string;
  templateId: string | null;
  name: string;
  category: ChecklistCategory;
  blocksCompletion: boolean;
  dueDate: string; // 'YYYY-MM-DD' or ''
  assignedTo: string | null; // uid
  items: ChecklistItem[];
  completedAt: string | null;
};

export const newItemId = () => Math.random().toString(36).slice(2, 10);

export function blankItem(kind: ItemKind = 'task'): TemplateItem {
  return { id: newItemId(), title: '', description: '', kind, required: true, requirePhoto: false };
}

/** Turns template items into fresh, unchecked checklist items. */
export function instantiateItems(items: TemplateItem[]): ChecklistItem[] {
  return items.map((t) => ({
    ...t,
    id: t.id || newItemId(),
    done: false, doneBy: null, doneByName: null, doneAt: null, assignee: null,
    note: '', value: '', photos: [],
    ...(t.kind === 'supply' ? { supply: { needed: '', have: '', toBuy: '', buyer: '', purchased: false } } : {}),
  }));
}

/** Why an item can't be ticked yet, or null if it can. */
export function cannotComplete(item: ChecklistItem): string | null {
  if (item.requirePhoto && item.photos.length === 0) return 'Add a photo first';
  if ((item.kind === 'measurement' || item.kind === 'quantity') && item.required && !item.value.trim()) return `Enter the ${item.kind} first`;
  return null;
}

export function progress(items: ChecklistItem[]) {
  const total = items.length;
  const done = items.filter((i) => i.done).length;
  const requiredLeft = items.filter((i) => i.required && !i.done).length;
  return { total, done, requiredLeft, percent: total ? Math.round((done / total) * 100) : 0, complete: total > 0 && requiredLeft === 0 };
}

// ---------- Starter templates (from the owner's specification, 2026-12-02) ----------
type Seed = [string, ItemKind?, Partial<TemplateItem>?];
const build = (seeds: Seed[]): TemplateItem[] =>
  seeds.map(([title, kind = 'task', extra = {}], i) => ({ id: `s${i + 1}`, title, description: '', kind, required: true, requirePhoto: false, ...extra }));

export const starterTemplates: Omit<ChecklistTemplate, 'id'>[] = [
  {
    starter: 'estimating', name: 'Estimating visit', category: 'estimating', blocksCompletion: false,
    description: 'Work through this at the property when quoting a job.',
    items: build([
      ['Customer name and contact information', 'text'],
      ['Property address', 'text'],
      ['Take pictures of all rooms or exterior areas', 'task', { requirePhoto: true }],
      ['Measure walls and ceilings', 'measurement', { unit: 'sq ft' }],
      ['Identify surfaces being painted', 'text'],
      ['Identify required repairs', 'text'],
      ['Check for peeling paint or water damage', 'task'],
      ['Identify necessary preparation work', 'text'],
      ['Determine paint type and finish', 'text'],
      ['Determine number of coats', 'quantity', { unit: 'coats' }],
      ['Record requested colors', 'text'],
      ['Calculate estimated material requirements', 'quantity', { unit: 'gal' }],
      ['Calculate labor requirements', 'quantity', { unit: 'hours' }],
      ['Identify special equipment requirements', 'text', { required: false }],
      ['Discuss expectations with customer', 'task'],
      ['Record any special requests', 'text', { required: false }],
      ['Complete estimate', 'task'],
    ]),
  },
  {
    starter: 'daily_cleanup', name: 'Daily cleanup', category: 'daily_cleanup', blocksCompletion: false,
    description: 'Before leaving the job site each day.',
    items: build([
      ['Clean brushes and rollers'], ['Secure paint cans and materials'], ['Remove trash'], ['Clean paint spills'],
      ['Remove masking materials when appropriate', 'task', { required: false }], ['Organize equipment'],
      ['Make sure walkways are clear'], ['Secure the property'],
      ['Take end-of-day pictures', 'task', { requirePhoto: true }],
      ['Update project progress', 'text'], ['Report any problems', 'text', { required: false }],
    ]),
  },
  {
    starter: 'final_cleanup', name: 'Final project cleanup', category: 'final_cleanup', blocksCompletion: true,
    description: 'Complete before the job is marked finished.',
    items: build([
      ['Inspect all painted surfaces'], ['Check for missed spots'], ['Check for uneven coverage'], ['Check edges and corners'],
      ['Complete touch-ups'], ['Remove tape and protective coverings'], ['Clean floors and surfaces'], ['Remove leftover materials'],
      ['Return furniture to its original position'], ['Inspect the property for damage'],
      ['Take final project pictures', 'task', { requirePhoto: true }],
      ['Complete final walkthrough'], ['Get customer approval', 'text'],
    ]),
  },
  {
    starter: 'supplies', name: 'Supplies & materials', category: 'supplies', blocksCompletion: false,
    description: 'Prepare materials before the job starts.',
    items: build([
      ['Paint colors confirmed', 'text'], ['Paint quantities calculated', 'supply'], ['Primer', 'supply'], ['Brushes and rollers', 'supply'],
      ['Roller covers', 'supply'], ['Extension poles', 'supply'], ['Drop cloths', 'supply'], ["Painter's tape", 'supply'],
      ['Sandpaper', 'supply'], ['Spackle and repair materials', 'supply'], ['Caulking', 'supply'], ['Ladders', 'supply'],
      ['Sprayer and equipment', 'supply', { required: false }], ['Safety equipment', 'supply'],
    ]),
  },
  {
    starter: 'prep', name: 'Job preparation', category: 'prep', blocksCompletion: false,
    description: 'Before painting begins.',
    items: build([['Furniture protection'], ['Floor coverings'], ['Masking'], ['Surface preparation'], ['Repairs'], ['Sanding'], ['Priming']]),
  },
  {
    starter: 'quality', name: 'Quality control', category: 'quality', blocksCompletion: true,
    description: 'Catch mistakes before the customer sees them.',
    items: build([
      ['Inspect finished surfaces'], ['Check paint coverage'], ['Check edges and corners'], ['Identify missed areas', 'text', { required: false }],
      ['Verify touch-ups'], ['Pictures of completed rooms', 'task', { requirePhoto: true }],
    ]),
  },
  {
    starter: 'equipment', name: 'Equipment loading', category: 'equipment', blocksCompletion: false,
    description: 'Check before leaving the shop so nothing is forgotten.',
    items: build([
      ['Ladders and planks'], ['Drop cloths and plastic'], ['Brushes, rollers, trays and poles'], ['Tape and masking paper'],
      ['Sprayer, hoses and tips', 'task', { required: false }], ['Patching and caulking supplies'], ['Paint and primer for the job'],
      ['Safety gear (masks, glasses, gloves)'], ['Cleanup supplies and trash bags'],
    ]),
  },
  {
    starter: 'inspection', name: 'Before & after property inspection', category: 'inspection', blocksCompletion: false,
    description: 'Record existing conditions before work starts, to prevent disputes.',
    items: build([
      ['Photograph floors', 'task', { requirePhoto: true }], ['Photograph furniture', 'task', { requirePhoto: true }],
      ['Photograph existing wall damage', 'task', { requirePhoto: true }], ['Photograph areas around the worksite', 'task', { requirePhoto: true }],
      ['Record pre-existing damage', 'text'], ['Compare before-and-after conditions', 'text'],
    ]),
  },
  {
    starter: 'assignment', name: 'Job assignments', category: 'assignment', blocksCompletion: false,
    description: 'Who does what, and by when. Assign each item to a crew member.',
    items: build([['Surface preparation'], ['Cutting in'], ['Rolling'], ['Trim and doors'], ['Cleanup'], ['Final inspection']]),
  },
  {
    starter: 'paint_inventory', name: 'Paint inventory', category: 'paint_inventory', blocksCompletion: false,
    description: 'Colors, brands and quantities used on this job.',
    items: build([
      ['Paint colors used', 'text'], ['Paint brands', 'text'], ['Gallons used', 'quantity', { unit: 'gal' }],
      ['Leftover paint left with customer', 'quantity', { unit: 'gal' }], ['Other materials used', 'text', { required: false }],
    ]),
  },
];

/** A one-off instruction the owner adds to a job's checklist ("Special request"). */
export function specialItem(title: string, description: string, required: boolean, byName: string): ChecklistItem {
  return {
    ...blankItem('task'), id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, title: title.trim().slice(0, 200),
    description: description.trim().slice(0, 500), required, done: false, doneBy: null, doneByName: null, doneAt: null,
    assignee: null, note: '', value: '', photos: [], special: true, addedByName: byName.slice(0, 60),
  };
}

/** Special requests not done yet (for the little badge on Today and the job page). */
export const openSpecials = (items: ChecklistItem[]) => items.filter((i) => i.special && !i.done).length;
