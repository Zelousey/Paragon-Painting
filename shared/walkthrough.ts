// Walk-throughs: the owner or crew describes a job room by room (by voice or by tapping), and it is
// kept as an editable room map (walkthroughs/{id}). One document per walk-through, linked to the
// existing lead, customer, property and job, so nothing is typed twice. Prices come only from the
// existing pricing rules (estimateParts): this file never invents a price.

import { estimateParts, type PricingConfig, type PreliminaryEstimate } from './pricing';

export const SURFACES = [
  { id: 'walls', label: 'Walls' },
  { id: 'ceiling', label: 'Ceiling' },
  { id: 'baseboards', label: 'Baseboards' },
  { id: 'doorTrim', label: 'Door trim' },
  { id: 'doors', label: 'Doors' },
  { id: 'windows', label: 'Windows / window trim' },
  { id: 'closets', label: 'Closets' },
  { id: 'cabinets', label: 'Cabinets' },
  { id: 'other', label: 'Other surface' },
] as const;
export type SurfaceId = (typeof SURFACES)[number]['id'];

export const PREP = [
  { id: 'sanding', label: 'Sanding' },
  { id: 'scraping', label: 'Scraping' },
  { id: 'patching', label: 'Patching' },
  { id: 'repairs', label: 'Repairs' },
  { id: 'priming', label: 'Priming' },
  { id: 'wallpaper', label: 'Wallpaper removal' },
] as const;
export type PrepId = (typeof PREP)[number]['id'];

export const SHEENS = ['Flat', 'Matte', 'Eggshell', 'Satin', 'Semi-gloss', 'Gloss'] as const;
export const SIZES = ['Small', 'Medium', 'Large'] as const;
export const HEIGHTS = ['About 8 ft', '9 ft', '10 ft or more', 'Stairway or very tall'] as const;
export const FLOORS = ['Basement', '1st floor', '2nd floor', '3rd floor', 'Attic', 'Outside'] as const;

/** One painted surface. `include` null = not said yet (never assumed). */
export type Surface = { include: boolean | null; color: string; product: string; sheen: string; coats: number | null };
export type Room = {
  id: string;
  name: string; // official name, e.g. "Family Room"
  aliases: string[]; // what people call it: "TV room", "back room"
  floor: string; // one of FLOORS or free text ('' = not said)
  location: string; // "back of the first floor"
  size: string; // one of SIZES or ''
  height: string; // one of HEIGHTS or ''
  measurements: string; // free text: "12 x 14"
  surfaces: Partial<Record<SurfaceId, Surface>>;
  prep: PrepId[];
  prepNotes: string;
  instructions: string; // special instructions
  customerRequests: string;
  crewNotes: string;
  completed: boolean;
  extra?: boolean; // an add-on that isn't a room: basement door, front door, railing, shed
  order: number;
};

export type Walkthrough = {
  id: string;
  title: string; // "Smith – 12 Elm St"
  customerName: string;
  address: string;
  townSlug: string;
  leadId: string | null;
  jobId: string | null;
  customerId: string | null;
  propertyId: string | null;
  rooms: Room[];
  transcript: string; // what was said (voice), kept for reference
  status: 'draft' | 'ready' | 'archived';
};

export const MAX_ROOMS = 60;

export function newSurface(): Surface { return { include: null, color: '', product: '', sheen: '', coats: null }; }

export function newRoom(name: string, order: number, id = Math.random().toString(36).slice(2, 10)): Room {
  return { id, name: name.trim(), aliases: [], floor: '', location: '', size: '', height: '', measurements: '', surfaces: {}, prep: [], prepNotes: '', instructions: '', customerRequests: '', crewNotes: '', completed: false, order };
}

// ---------- Status ----------
export type RoomStatus = 'not_started' | 'captured' | 'needs_info' | 'ready' | 'completed';
export const STATUS_LABEL: Record<RoomStatus, string> = {
  not_started: 'Not started', captured: 'Information captured', needs_info: 'Needs more information', ready: 'Ready for estimate', completed: 'Completed',
};

/** What is still unknown about a room, in plain words (empty = nothing missing). */
export function missingInfo(r: Room): string[] {
  const out: string[] = [];
  const included = SURFACES.filter((s) => r.surfaces[s.id]?.include === true);
  if (!included.length) out.push('Which surfaces are painted');
  if (!r.extra && !r.size && !r.measurements) out.push('Room size');
  for (const s of included) {
    const v = r.surfaces[s.id]!;
    if (!v.color) out.push(`${s.label} color`);
    if (!v.sheen && s.id !== 'other' && s.id !== 'cabinets') out.push(`${s.label} finish`);
  }
  return out;
}

export function roomStatus(r: Room): RoomStatus {
  if (r.completed) return 'completed';
  const said = SURFACES.some((s) => r.surfaces[s.id]?.include != null) || r.prep.length > 0 || !!r.size || !!r.measurements
    || !!r.instructions || !!r.customerRequests || !!r.crewNotes;
  if (!said) return 'not_started';
  const missing = missingInfo(r);
  if (!missing.length) return 'ready';
  // Enough to price (size and surfaces) but colors or finishes still open.
  return SURFACES.some((s) => r.surfaces[s.id]?.include === true) && (r.size || r.measurements || r.extra) ? 'captured' : 'needs_info';
}

// ---------- Finding a room by what someone called it ----------
const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/\b(the|a|an|room|rm)\b/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
// Same-meaning words only. A nickname like "TV room" is never assumed to be another room: only the
// nicknames saved on a room count.
const WORDS: Record<string, string> = { main: 'master', primary: 'master', bath: 'bathroom', br: 'bedroom', bed: 'bedroom', '2': 'two', second: 'two', '3': 'three', third: 'three', hall: 'hallway', stairs: 'stairway', stair: 'stairway' };
// Words are sorted, so "second bedroom" and "Bedroom 2" are the same.
const canon = (s: string) => norm(s).split(' ').map((w) => WORDS[w] ?? w).sort().join(' ');

/** Rooms that match a spoken name, by official name or nickname. Exact matches first; if several
 *  rooms match equally, the caller must ask which one (never guess). */
export function findRooms(rooms: Room[], spoken: string): Room[] {
  const q = canon(spoken);
  if (!q) return [];
  const names = (r: Room) => [r.name, ...r.aliases].map(canon);
  const exact = rooms.filter((r) => names(r).includes(q));
  if (exact.length) return exact;
  // "bedroom" matches "Bedroom 2" and "Main bedroom": several matches = ambiguous, the caller asks.
  return rooms.filter((r) => names(r).some((n) => n.split(' ').includes(q) || (q.includes(' ') && n.includes(q))));
}

/** A new official name that doesn't clash with another room's name or nickname. */
export function nameTaken(rooms: Room[], name: string, exceptId?: string): boolean {
  const q = canon(name);
  return rooms.some((r) => r.id !== exceptId && [r.name, ...r.aliases].map(canon).includes(q));
}

// ---------- Estimate from the rooms (existing pricing rules only) ----------
const SIZE_ANSWER: Record<string, string> = { Small: 'Small (bathroom, office)', Medium: 'Medium (bedroom)', Large: 'Large (living room, open plan)' };

/** The answers the existing interior estimate would have for this room. */
export function roomAnswers(r: Room): Record<string, string | string[]> {
  const inc = (id: SurfaceId) => r.surfaces[id]?.include === true;
  const surfaces = [
    inc('walls') && 'Walls', inc('ceiling') && 'Ceilings',
    (inc('baseboards') || inc('doorTrim') || inc('windows')) && 'Trim',
    inc('doors') && 'Doors', inc('closets') && 'Closets',
  ].filter(Boolean) as string[];
  const cond = [
    r.prep.includes('sanding') && 'Needs sanding',
    r.prep.includes('patching') && 'Needs patching (cracks, larger holes)',
    r.prep.includes('repairs') && 'Needs significant repairs (peeling, water damage)',
  ].filter(Boolean) as string[];
  const a: Record<string, string | string[]> = { int_rooms: '1', int_surfaces: surfaces };
  if (r.size) a.int_size = SIZE_ANSWER[r.size] ?? SIZE_ANSWER.Medium;
  if (r.height) a.int_height = r.height;
  if (cond.length) a.int_condition = cond;
  if (r.prep.includes('wallpaper')) { a.int_wallpaper = 'Yes'; a.int_wallpaper_remove = 'Yes, remove it'; a.int_wallpaper_rooms = '1'; }
  return a;
}

/** Rooms that can't be priced from the walk-through yet, and why. */
export function unpriced(rooms: Room[]): string[] {
  const out: string[] = [];
  for (const r of rooms) {
    const painted = (roomAnswers(r).int_surfaces as string[]).length > 0;
    if (!painted && !r.prep.includes('wallpaper')) { if (SURFACES.some((s) => r.surfaces[s.id]?.include)) out.push(`${r.name}: priced after a visit (cabinets or other surfaces)`); else out.push(`${r.name}: no surfaces chosen yet`); continue; }
    if (!r.size && !r.extra) out.push(`${r.name}: size not said, priced as medium`);
    if (r.surfaces.cabinets?.include) out.push(`${r.name}: cabinets priced separately`);
  }
  return out;
}

/** The estimate for the walk-through: each room priced by the interior rules, one minimum and range. */
export function estimateWalkthrough(rooms: Room[], c?: PricingConfig): PreliminaryEstimate {
  const parts = rooms
    .filter((r) => (roomAnswers(r).int_surfaces as string[]).length > 0)
    .map((r) => ({ label: r.name, types: ['interior' as const], answers: roomAnswers(r) }));
  return estimateParts(parts, false, c);
}

/** A rough interior size from measurements like "12 x 14" (for the size chip). */
export function sizeFromMeasurements(m: string): string {
  const n = m.match(/(\d+(?:\.\d+)?)\s*(?:'|ft|feet)?\s*(?:x|by|×)\s*(\d+(?:\.\d+)?)/i);
  if (!n) return '';
  const area = Number(n[1]) * Number(n[2]);
  return area < 100 ? 'Small' : area <= 220 ? 'Medium' : 'Large';
}
