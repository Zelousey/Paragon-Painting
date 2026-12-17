// Voice walk-through: what the AI may ask for, and how its requests become proposals the owner confirms.
//
// The model (Gemini, functions/src/walkthrough.ts) only returns "ops": small, typed requests like
// "update the room the owner called 'TV room': walls blue". It never edits anything. This file decides,
// in plain code, which room each op means (official name or saved nickname, never a guess), turns ops
// into proposals for the "To confirm" tray, and applies a proposal only when the owner taps ✓.
// Anything ambiguous becomes a question; anything that replaces an earlier value says "from → to".

import { findRooms, nameTaken, newRoom, newSurface, PREP, SHEENS, SIZES, HEIGHTS, SURFACES, MAX_ROOMS, type PrepId, type Room, type SurfaceId } from './walkthrough';

export const ACTIONS = ['add_room', 'update', 'nickname', 'rename', 'remove_room', 'ask'] as const;
export const NOTE_FIELDS = ['instructions', 'customerRequests', 'crewNotes', 'prepNotes'] as const;
type NoteField = (typeof NOTE_FIELDS)[number];

/** One request from the model, after sanitizeOps (every field present; '' / 0 / [] = not said). */
export type VoiceOp = {
  action: (typeof ACTIONS)[number];
  room: string; // an existing room id, if the model is sure
  spoken: string; // the words used for the room: "TV room", "that room" resolved to a name
  newName: string; // add_room: the official name; rename: the new name
  aliases: string[]; // nicknames to add
  allRooms: boolean; // "all ceilings are white"
  extra: boolean; // add_room: an add-on that isn't a room (basement door, railing, shed)
  floor: string; location: string; size: string; height: string; measurements: string;
  surface: SurfaceId | ''; include: 'yes' | 'no' | ''; color: string; product: string; sheen: string; coats: number;
  prepAdd: PrepId[]; prepRemove: PrepId[];
  noteField: NoteField | ''; note: string;
  question: string; options: string[];
  heard: string; // the words this came from
};

const S = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | '' => (list as readonly string[]).includes(String(v)) ? (v as T) : '';
const caseOf = <T extends string>(v: unknown, list: readonly T[]): T | '' => list.find((x) => x.toLowerCase() === S(v, 40).toLowerCase()) ?? '';
const SURFACE_IDS = SURFACES.map((s) => s.id);
const PREP_IDS = PREP.map((p) => p.id);

/** Never trust the model's output: keep only known actions, fields and values, with length limits. */
export function sanitizeOps(raw: unknown): VoiceOp[] {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' && Array.isArray((raw as { ops?: unknown }).ops) ? (raw as { ops: unknown[] }).ops : [];
  const out: VoiceOp[] = [];
  for (const r of list.slice(0, 120)) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const action = oneOf(o.action, ACTIONS);
    if (!action) continue;
    const strs = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.map((x) => S(x, max)).filter(Boolean).slice(0, n) : []);
    const coats = Number(o.coats);
    out.push({
      action,
      room: S(o.room, 20), spoken: S(o.spoken, 60), newName: S(o.newName, 60), aliases: strs(o.aliases, 6, 40),
      allRooms: o.allRooms === true, extra: o.extra === true,
      floor: S(o.floor, 30), location: S(o.location, 80), size: caseOf(o.size, SIZES), height: caseOf(o.height, HEIGHTS), measurements: S(o.measurements, 80),
      surface: oneOf(o.surface, SURFACE_IDS), include: oneOf(o.include, ['yes', 'no'] as const),
      color: S(o.color, 80), product: S(o.product, 80), sheen: caseOf(o.sheen, SHEENS), coats: Number.isInteger(coats) && coats >= 1 && coats <= 4 ? coats : 0,
      prepAdd: (Array.isArray(o.prepAdd) ? o.prepAdd : []).map((p) => oneOf(p, PREP_IDS)).filter(Boolean) as PrepId[],
      prepRemove: (Array.isArray(o.prepRemove) ? o.prepRemove : []).map((p) => oneOf(p, PREP_IDS)).filter(Boolean) as PrepId[],
      noteField: oneOf(o.noteField, NOTE_FIELDS), note: S(o.note, 500),
      question: S(o.question, 200), options: strs(o.options, 6, 60),
      heard: S(o.heard, 300),
    });
  }
  return out;
}

// ---------- Proposals ----------
/** One field change on one room. Paths: floor, location, size, height, measurements, name,
 *  surfaces.<id>.<include|color|product|sheen|coats>, prep (add/remove), aliases (add), notes.<field> (append). */
export type Edit =
  | { kind: 'set'; path: string; label: string; from: string; to: string | number | boolean }
  | { kind: 'prep'; add: PrepId[]; remove: PrepId[]; label: string }
  | { kind: 'alias'; add: string[]; label: string }
  | { kind: 'note'; field: NoteField; text: string; label: string };

/** One answer to a question: a room, a new room, a new extra, or words for the AI. */
export type Option = { label: string; roomId?: string; addNew?: string; addExtra?: string };

export type Proposal = {
  id: string;
  kind: 'add' | 'change' | 'remove' | 'question';
  title: string; // "Living Room" or "New room: Family Room"
  heard: string;
  rooms: { roomId: string; roomName: string; newRoom?: Room; remove?: boolean; edits: Edit[] }[];
  replaces: boolean; // changes something already set: shown as from → to
  skipped: string[]; // "Kitchen kept: ceiling already Beige"
  question?: { text: string; options: Option[]; op: VoiceOp; later?: boolean };
};

const pid = () => Math.random().toString(36).slice(2, 10);
const SURFACE_LABEL = Object.fromEntries(SURFACES.map((s) => [s.id, s.label])) as Record<SurfaceId, string>;
const PREP_LABEL = Object.fromEntries(PREP.map((p) => [p.id, p.label])) as Record<PrepId, string>;
const NOTE_LABEL: Record<NoteField, string> = { instructions: 'Instructions', customerRequests: 'Customer request', crewNotes: 'Crew note', prepNotes: 'Prep note' };
const show = (v: unknown) => (v === true ? 'yes' : v === false ? 'no' : v == null || v === '' ? '' : String(v));

function get(room: Room, path: string): unknown {
  if (path.startsWith('surfaces.')) { const [, id, f] = path.split('.'); return (room.surfaces[id as SurfaceId] ?? newSurface())[f as keyof ReturnType<typeof newSurface>]; }
  return (room as unknown as Record<string, unknown>)[path];
}

/** The field edits an update op asks for on one room (unchanged values are left out). */
function editsFor(room: Room, op: VoiceOp): Edit[] {
  const out: Edit[] = [];
  const set = (path: string, label: string, to: string | number | boolean) => {
    const from = get(room, path);
    if (show(from).toLowerCase() === show(to).toLowerCase()) return; // "sage" = "Sage"
    out.push({ kind: 'set', path, label, from: show(from), to });
  };
  if (op.floor) set('floor', 'Floor', op.floor);
  if (op.location) set('location', 'Where', op.location);
  if (op.size) set('size', 'Size', op.size);
  if (op.height) set('height', 'Ceiling height', op.height);
  if (op.measurements) set('measurements', 'Measurements', op.measurements);
  if (op.surface) {
    const L = SURFACE_LABEL[op.surface];
    // Saying a color or finish for a surface means it's painted, unless they said it isn't.
    const include = op.include === 'no' ? false : op.include === 'yes' || op.color || op.sheen || op.product || op.coats ? true : null;
    if (include !== null) set(`surfaces.${op.surface}.include`, `${L} painted`, include);
    if (op.include !== 'no') {
      if (op.color) set(`surfaces.${op.surface}.color`, `${L} color`, op.color);
      if (op.sheen) set(`surfaces.${op.surface}.sheen`, `${L} finish`, op.sheen);
      if (op.product) set(`surfaces.${op.surface}.product`, `${L} product`, op.product);
      if (op.coats) set(`surfaces.${op.surface}.coats`, `${L} coats`, op.coats);
    }
  }
  const add = op.prepAdd.filter((p) => !room.prep.includes(p));
  const remove = op.prepRemove.filter((p) => room.prep.includes(p));
  if (add.length || remove.length) out.push({ kind: 'prep', add, remove, label: [add.length && `Prep: + ${add.map((p) => PREP_LABEL[p]).join(', ')}`, remove.length && `Prep: no ${remove.map((p) => PREP_LABEL[p]).join(', ')}`].filter(Boolean).join(' · ') });
  if (op.noteField && op.note) out.push({ kind: 'note', field: op.noteField, text: op.note, label: `${NOTE_LABEL[op.noteField]}: ${op.note}` });
  const aliases = op.aliases.filter((a) => !findRooms([room], a).length);
  if (aliases.length) out.push({ kind: 'alias', add: aliases, label: `Also called ${aliases.join(', ')}` });
  return out;
}

const replacing = (edits: Edit[]) => edits.some((e) => e.kind === 'set' && e.from !== '' && !e.path.endsWith('.include'));

/** Apply edits to a room (pure). */
export function applyEdits(room: Room, edits: Edit[]): Room {
  const r: Room = { ...room, surfaces: { ...room.surfaces }, prep: [...room.prep], aliases: [...room.aliases] };
  for (const e of edits) {
    if (e.kind === 'set') {
      if (e.path.startsWith('surfaces.')) {
        const [, id, f] = e.path.split('.') as [string, SurfaceId, keyof ReturnType<typeof newSurface>];
        r.surfaces[id] = { ...(r.surfaces[id] ?? newSurface()), [f]: e.to };
      } else (r as unknown as Record<string, unknown>)[e.path] = e.to;
    } else if (e.kind === 'prep') r.prep = [...r.prep.filter((p) => !e.remove.includes(p)), ...e.add.filter((p) => !r.prep.includes(p))];
    else if (e.kind === 'alias') r.aliases = [...new Set([...r.aliases, ...e.add])].slice(0, 12);
    else if (e.kind === 'note') { const k = e.field; r[k] = (r[k] ? `${r[k]}\n` : '') + e.text; }
  }
  return r;
}

/** Apply a confirmed proposal to the rooms. Edits for a room that no longer exists are skipped. */
export function applyProposal(rooms: Room[], p: Proposal): { rooms: Room[]; missed: string[] } {
  let out = [...rooms];
  const missed: string[] = [];
  for (const t of p.rooms) {
    if (t.newRoom) {
      if (nameTaken(out, t.newRoom.name) || out.length >= MAX_ROOMS) { missed.push(t.newRoom.name); continue; }
      out.push(applyEdits({ ...t.newRoom, order: out.length }, t.edits));
      continue;
    }
    const i = out.findIndex((r) => r.id === t.roomId);
    if (i < 0) { missed.push(t.roomName); continue; }
    if (t.remove) { out = out.filter((r) => r.id !== t.roomId); continue; }
    if (t.edits.some((e) => e.kind === 'set' && e.path === 'name' && nameTaken(out, String(e.to), t.roomId))) { missed.push(t.roomName); continue; }
    out[i] = applyEdits(out[i], t.edits);
  }
  return { rooms: out, missed };
}

/** Which room an op means: one room, several (ask which), or none (ask: new room or which one?). */
const POINTING = /^(that|this|the same|same|it|there|in there|that one|this one|the room|that room|this room|same room|in that room|in this room|in here|here)$/i;

/** Which room an op means. "rooms" has one entry when sure, several when the owner must pick;
 *  "unsure" is set when the model named a room by words that aren't a saved name or nickname. */
function target(work: Room[], op: VoiceOp): { rooms: Room[]; unsure?: Room } {
  const byId = op.room ? work.find((r) => r.id === op.room) : undefined;
  if (!op.spoken || POINTING.test(op.spoken)) return { rooms: byId ? [byId] : [] }; // "that room": the one just talked about
  const named = findRooms(work, op.spoken);
  if (named.length) return { rooms: byId && !named.includes(byId) ? [byId, ...named] : byId ? [byId] : named };
  // Words that aren't a saved name or nickname: the model's guess alone isn't enough.
  return { rooms: [], unsure: byId };
}

/**
 * Turns the model's ops into proposals, in order, as if each earlier one were accepted (so "add the
 * family room… its walls are blue" works in one breath). Nothing here changes the saved rooms.
 */
export function toProposals(rooms: Room[], ops: VoiceOp[]): Proposal[] {
  let work = rooms.map((r) => ({ ...r }));
  const out: Proposal[] = [];
  const ask = (op: VoiceOp, text: string, options: Option[]) =>
    out.push({ id: pid(), kind: 'question', title: 'Question', heard: op.heard, rooms: [], replaces: false, skipped: [], question: { text, options, op } });

  for (const op of ops) {
    if (op.action === 'ask') {
      // The AI's own question: its options, else every room, and always "a separate extra"; the answer goes back to it.
      if (op.question) ask(op, op.question, [...(op.options.length ? op.options : work.slice(0, 10).map((r) => r.name)), 'A separate extra (not in a room)'].map((label) => ({ label })));
      continue;
    }

    if (op.action === 'add_room') {
      const name = op.newName || op.spoken;
      if (!name) continue;
      const existing = findRooms(work, name);
      if (existing.length === 1) { // already on the map: the rest of what they said updates it
        const more = toProposals(work, [{ ...op, action: 'update', room: existing[0].id, spoken: '' }]);
        for (const m of more) { out.push(m); work = forward(work, m); }
        continue;
      }
      if (existing.length > 1) { ask(op, `Is “${name}” one of these, or a new one?`, [...existing.map((r) => ({ label: r.name, roomId: r.id })), op.extra ? { label: `New extra: ${cap(name)}`, addExtra: cap(name) } : { label: `New room: ${cap(name)}`, addNew: cap(name) }]); continue; }
      if (work.length >= MAX_ROOMS) continue;
      const fresh: Room = { ...newRoom(cap(name), work.length), ...(op.extra ? { extra: true } : {}) };
      const aliases = op.aliases.filter((a) => !nameTaken(work, a) && a.toLowerCase() !== fresh.name.toLowerCase());
      const edits = editsFor(fresh, { ...op, aliases });
      const p: Proposal = { id: pid(), kind: 'add', title: `${fresh.extra ? 'New extra' : 'New room'}: ${fresh.name}`, heard: op.heard, rooms: [{ roomId: fresh.id, roomName: fresh.name, newRoom: fresh, edits }], replaces: false, skipped: [] };
      out.push(p); work = forward(work, p);
      continue;
    }

    if (op.allRooms && op.action === 'update') {
      const edits: Proposal['rooms'] = [];
      const skipped: string[] = [];
      for (const r of work) {
        const e = editsFor(r, op);
        // "All ceilings white" doesn't overrule a room that already has its own instruction.
        const clash = e.filter((x) => x.kind === 'set' && x.from !== '' && !x.path.endsWith('.include'));
        if (clash.length) { skipped.push(`${r.name} kept: ${clash.map((c) => `${c.label.toLowerCase()} already ${(c as { from: string }).from}`).join(', ')}`); continue; }
        if (e.length) edits.push({ roomId: r.id, roomName: r.name, edits: e });
      }
      if (!edits.length && !skipped.length) continue;
      const p: Proposal = { id: pid(), kind: 'change', title: `All rooms (${edits.length})`, heard: op.heard, rooms: edits, replaces: false, skipped };
      out.push(p); work = forward(work, p);
      continue;
    }

    const { rooms: hits, unsure } = target(work, op);
    const spoken = POINTING.test(op.spoken) ? '' : op.spoken;
    if (!hits.length && unsure) { ask(op, `By “${spoken}”, did you mean the ${unsure.name}?`, [{ label: `Yes, the ${unsure.name}`, roomId: unsure.id }, ...choices(work, spoken, op).filter((o) => o.roomId !== unsure.id)]); continue; }
    if (hits.length > 1) { ask(op, `Which room did you mean by “${spoken}”?`, hits.slice(0, 5).map((r) => ({ label: r.name, roomId: r.id }))); continue; }
    if (!hits.length) {
      if (!spoken) { ask(op, 'Which room was that for?', choices(work, extraName(op), op)); continue; }
      ask(op, `“${spoken}” isn’t on the map yet. Is it a new room, an extra, or one of these?`, choices(work, spoken, op));
      continue;
    }
    const room = hits[0];
    let p: Proposal | null = null;
    if (op.action === 'remove_room') p = { id: pid(), kind: 'remove', title: `Remove ${room.name}`, heard: op.heard, rooms: [{ roomId: room.id, roomName: room.name, remove: true, edits: [] }], replaces: true, skipped: [] };
    else if (op.action === 'rename') {
      const to = cap(op.newName);
      if (!to || to === room.name) continue;
      if (nameTaken(work, to, room.id)) { ask(op, `“${to}” is already another room. Rename ${room.name} anyway?`, []); continue; }
      p = { id: pid(), kind: 'change', title: room.name, heard: op.heard, rooms: [{ roomId: room.id, roomName: room.name, edits: [{ kind: 'set', path: 'name', label: 'Name', from: room.name, to }, { kind: 'alias', add: [room.name], label: `“${room.name}” kept as a nickname` }] }], replaces: true, skipped: [] };
    } else {
      const edits = editsFor(room, op);
      if (!edits.length) continue;
      p = { id: pid(), kind: 'change', title: room.name, heard: op.heard, rooms: [{ roomId: room.id, roomName: room.name, edits }], replaces: replacing(edits), skipped: [] };
    }
    out.push(p); work = forward(work, p);
  }
  return out;
}

/** One card per room: later changes to a room join its earlier proposal (a second value for the same
 *  field replaces the first, keeping the original "from"). Questions, removals and all-room changes stay apart. */
export function groupProposals(list: Proposal[]): Proposal[] {
  const out: Proposal[] = [];
  const single = (p: Proposal) => p.kind !== 'question' && p.kind !== 'remove' && p.rooms.length === 1 && !p.rooms[0].remove && !p.title.startsWith('All rooms');
  for (const p of list) {
    const target = single(p) && p.kind === 'change' ? out.find((q) => single(q) && q.rooms[0].roomId === p.rooms[0].roomId) : undefined;
    if (!target) { out.push(p); continue; }
    const edits = [...target.rooms[0].edits];
    for (const e of p.rooms[0].edits) {
      const i = e.kind === 'set' ? edits.findIndex((x) => x.kind === 'set' && x.path === e.path) : -1;
      if (i >= 0 && e.kind === 'set') edits[i] = { ...e, from: (edits[i] as typeof e).from };
      else edits.push(e);
    }
    const merged: Proposal = { ...target, rooms: [{ ...target.rooms[0], edits }], replaces: target.replaces || p.replaces, heard: [target.heard, p.heard].filter(Boolean).join(' … ').slice(0, 600), skipped: [...target.skipped, ...p.skipped] };
    out[out.indexOf(target)] = merged;
  }
  return out;
}

/** The owner picked an answer to a question: the op it came from becomes a normal proposal. */
export function answerQuestion(rooms: Room[], q: NonNullable<Proposal['question']>, choice: Omit<Option, 'label'>): Proposal[] {
  if (choice.addExtra) return toProposals(rooms, [{ ...q.op, action: 'add_room', newName: choice.addExtra, spoken: '', room: '', extra: true }]);
  if (choice.addNew) {
    const base: VoiceOp = { ...q.op, action: 'add_room', newName: choice.addNew, spoken: '', room: '' };
    return toProposals(rooms, [base]);
  }
  if (choice.roomId) {
    const room = rooms.find((r) => r.id === choice.roomId);
    if (!room) return [];
    // The words they used become a nickname, so next time it's understood.
    const spoken = q.op.spoken && !findRooms(rooms, q.op.spoken).length && !nameTaken(rooms, q.op.spoken) ? [q.op.spoken] : [];
    const action = q.op.action === 'add_room' ? 'update' : q.op.action;
    return toProposals(rooms, [{ ...q.op, action, room: room.id, spoken: '', aliases: [...q.op.aliases, ...spoken] }]);
  }
  return [];
}

/** A name for something said without a room: "Basement door" from the words, or the surface. */
function extraName(op: VoiceOp): string {
  const words = (op.newName || op.spoken || '').trim();
  if (words) return cap(words);
  return op.surface ? SURFACE_LABEL[op.surface] : 'Extra item';
}

/** Answers for "which room?": every room, a new extra, a new room. Never a question with nothing to pick. */
function choices(work: Room[], label: string, op: VoiceOp): Option[] {
  const name = cap(label || extraName(op));
  return [
    ...work.slice(0, 12).map((r) => ({ label: r.name, roomId: r.id })),
    { label: `Add as an extra: ${name}`, addExtra: name },
    ...(op.extra ? [] : [{ label: `New room: ${name}`, addNew: name }]),
  ];
}

function forward(work: Room[], p?: Proposal): Room[] { return p ? applyProposal(work, p).rooms : work; }
const cap = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// ---------- What the model sees ----------
/** A short summary of the rooms for the model (ids, names, nicknames and what's set). */
export function roomsForModel(rooms: Room[]) {
  return rooms.slice(0, MAX_ROOMS).map((r) => ({
    id: r.id, name: r.name, aliases: r.aliases, floor: r.floor, size: r.size, ...(r.extra ? { extra: true } : {}),
    surfaces: Object.fromEntries(Object.entries(r.surfaces).filter(([, s]) => s && s.include != null).map(([k, s]) => [k, [s!.include ? 'painted' : 'not painted', s!.color, s!.sheen].filter(Boolean).join(', ')])),
    prep: r.prep,
  }));
}

export const VOICE_INSTRUCTIONS = `You help a house-painting company turn what the owner says during a walk-through into small, exact
requests ("ops"). You never decide prices. Reply with JSON {"ops": [...]} only.

Rooms already on the map are given with their id, official name, nicknames (aliases), floor and what is set.
Recent speech is given for context; only make ops for the NEW speech.

Rules:
- The owner usually talks through the WHOLE house in one go, room after room, without stopping. Make ops for
  every room and every detail mentioned, in order. A new room starts when they name one ("now the kitchen",
  "moving on to the bathroom", "upstairs, the main bedroom"); details after that belong to it until the next.
- Speech-to-text has no punctuation and mishears words ("semi gloss", "egg shell", "flat white"); read it
  for meaning. Ignore filler ("um", "so", "okay", "let me see").
- One op per room and surface. A sentence about walls and ceiling of one room = two update ops.
- Refer to an existing room by putting its id in "room" AND the words the owner used in "spoken".
  "that room", "in there", "same room" mean the room talked about just before: use its id and its name.
- A room not on the map: action "add_room" with an official "newName" (Title Case, e.g. "Family Room").
  If the owner gives a nickname ("the one we call the TV room"), put it in "aliases".
  "X is actually the Y" or "we call it X" means Y is the official name and X a nickname.
- Never invent values. Only fill what the owner said. Unknown = empty string, 0 or [].
- surface ids: walls, ceiling, baseboards, doorTrim, doors, windows, closets, cabinets, other.
  "trim" alone means baseboards, doorTrim and windows (three ops). "Not painting the trim" = include "no" for those.
- include: "yes" if they will paint it, "no" if they say it is not painted, "" if not said.
- sheen: Flat, Matte, Eggshell, Satin, Semi-gloss or Gloss. size: Small, Medium or Large. height: "About 8 ft", "9 ft", "10 ft or more", "Stairway or very tall".
- floor: "Basement", "1st floor", "2nd floor", "3rd floor", "Attic" or "Outside".
- prepAdd / prepRemove ids: sanding, scraping, patching, repairs, priming, wallpaper.
  Details like "sanding around the windows" also go in noteField "prepNotes".
- "All ceilings are white" = one update op with allRooms true, surface "ceiling", color "White".
- Corrections ("actually", "change", "make it") are update ops on the right room with the new value.
  "Same color as the walls" = use that room's current wall color as the color.
  "A warmer gray" = color "Warmer gray" (the owner picks the exact color later).
- Customer wishes go in noteField "customerRequests"; things for the crew in "crewNotes"; other instructions in "instructions".
- Add-ons that aren't inside a room (a basement door, the front door, a railing, a shed, a bulkhead, porch posts)
  are EXTRAS: action "add_room" with extra true and a short newName ("Basement Door"), plus update ops for what
  to paint on it (a door = surface "doors"; railings or posts = surface "other"). Don't ask which room they belong to.
- Renaming a room = action "rename" with "newName". Removing = "remove_room".
- If you can't tell which room or what was meant, use action "ask" with a short "question" and up to 4 "options".
- "heard": the few words each op came from.`;

/** The text sent to the model for one chunk of speech. */
export function voicePrompt(rooms: Room[], recent: string, lastRoom: string, text: string, hint = '') {
  return `${VOICE_INSTRUCTIONS}

ROOMS: ${JSON.stringify(roomsForModel(rooms))}
ROOM TALKED ABOUT LAST: ${lastRoom || 'none'}
RECENT SPEECH (context only): ${JSON.stringify(recent.slice(-1500))}
${hint ? `THIS PART IS ABOUT: ${JSON.stringify(hint)} (add it with add_room if it isn't on the map, then put every detail from this part into it)\n` : ''}NEW SPEECH: ${JSON.stringify(text)}`;
}

/** Splits a long recording into parts for the model, at sentence ends when there are any, else at words. */
export function splitSpeech(text: string, max = 2500): string[] {
  const words = text.replace(/\s+/g, ' ').trim();
  if (!words) return [];
  if (words.length <= max) return [words];
  const sentences = words.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [words];
  const out: string[] = [];
  let cur = '';
  const push = (piece: string) => {
    if ((cur + ' ' + piece).trim().length > max && cur) { out.push(cur.trim()); cur = ''; }
    cur = `${cur} ${piece}`.trim();
  };
  for (const s of sentences) {
    if (s.length <= max) { push(s.trim()); continue; }
    for (const w of s.split(' ')) push(w); // a very long run-on sentence (speech often has no periods)
  }
  if (cur) out.push(cur.trim());
  return out;
}
