// Live room detection while the owner talks (no AI, instant): finds room names in the words as they come
// in, splits the talk into one part per room, and checks which details each part mentions, so the talk
// panel can show rooms appearing and prompt for what hasn't been said yet. After "Done talking", each
// room's part is organized by the AI on its own, so no room gets skipped.

import { findRooms, type Room } from './walkthrough';

/** Spoken room words → official name. Longer phrases first so "main bedroom" wins over "bedroom". */
const ROOM_WORDS: [RegExp, string, boolean?][] = [
  [/\b(master|main|primary) (bed ?room|bedroom)\b/, 'Main Bedroom'],
  [/\b(second|2nd|two) bed ?room\b|\bbed ?room (two|2)\b/, 'Bedroom 2'],
  [/\b(third|3rd|three) bed ?room\b|\bbed ?room (three|3)\b/, 'Bedroom 3'],
  [/\b(fourth|4th|four) bed ?room\b|\bbed ?room (four|4)\b/, 'Bedroom 4'],
  [/\bguest (bed ?room|room)\b/, 'Guest Room'],
  [/\b(kids|kid's|children's) (bed ?room|room)\b/, 'Kids Room'],
  [/\bnursery\b/, 'Nursery'],
  [/\bliving ?room\b/, 'Living Room'],
  [/\bfamily ?room\b/, 'Family Room'],
  [/\b(tv|television) room\b/, 'TV Room'],
  [/\bden\b/, 'Den'],
  [/\bdining ?room\b/, 'Dining Room'],
  [/\bkitchen\b/, 'Kitchen'],
  [/\b(master|main|primary) bath(room)?\b/, 'Main Bathroom'],
  [/\b(half bath|powder room)\b/, 'Half Bath'],
  [/\b(upstairs|second floor) bath(room)?\b/, 'Upstairs Bathroom'],
  [/\b(downstairs|first floor) bath(room)?\b/, 'Downstairs Bathroom'],
  [/\bbath ?room\b/, 'Bathroom'],
  [/\bbed ?room\b/, 'Bedroom'],
  [/\b(hallway|hall way|upstairs hall|downstairs hall)\b/, 'Hallway'],
  [/\b(stairway|stair ?case|stairwell)\b/, 'Stairway'],
  [/\b(foyer|entry ?way|front entry|entrance)\b/, 'Entryway'],
  [/\bmud ?room\b/, 'Mudroom'],
  [/\blaundry( room)?\b/, 'Laundry'],
  [/\b(home )?office\b/, 'Office'],
  [/\bsun ?room\b/, 'Sunroom'],
  [/\bplay ?room\b/, 'Playroom'],
  [/\bbonus room\b/, 'Bonus Room'],
  [/\b(finished )?basement\b(?! door)/, 'Basement'],
  [/\battic\b/, 'Attic'],
  [/\bgarage\b(?! door)/, 'Garage'],
  [/\bporch\b/, 'Porch'],
  [/\bbasement door\b/, 'Basement Door', true],
  [/\bfront door\b/, 'Front Door', true],
  [/\bback door\b/, 'Back Door', true],
  [/\bgarage door\b/, 'Garage Door', true],
  [/\b(railing|banister|hand ?rail)s?\b/, 'Railings', true],
];

export type Coverage = { surfaces: boolean; color: boolean; finish: boolean; prep: boolean; size: boolean };
export type LivePart = { name: string; extra: boolean; text: string; covered: Coverage };

const COLOR = /\b(white|off.white|gray|grey|beige|greige|tan|taupe|cream|ivory|blue|navy|green|sage|olive|yellow|gold|red|pink|purple|black|brown|charcoal|color|colour|same color|sw \d|sherwin|agreeable|alabaster|repose|accessible|pure white|extra white|snowbound|sea salt|naval)\b/;
const FINISH = /\b(flat|matte|eggshell|egg shell|satin|semi.?gloss|semi gloss|high gloss|gloss|sheen|finish)\b/;
const SURFACE = /\b(walls?|ceilings?|trim|baseboards?|base boards?|doors?|windows?|casings?|closets?|cabinets?|crown)\b/;
const PREP = /\b(sand|sanding|patch|patching|prime|primer|priming|scrape|scraping|repair|repairs|spackle|caulk|wallpaper|holes?|cracks?|no prep|ready)\b/;
const SIZE = /\b(small|medium|large|big|huge|tiny|\d+ ?(by|x) ?\d+|square feet|sq ?ft|feet|foot|high ceilings?|vaulted|cathedral)\b/;

function coverage(text: string): Coverage {
  const t = text.toLowerCase();
  return { surfaces: SURFACE.test(t), color: COLOR.test(t), finish: FINISH.test(t), prep: PREP.test(t), size: SIZE.test(t) };
}

/**
 * Splits what was said into one part per room, in the order rooms were first mentioned. Words before the
 * first room join the first room; going back to a room ("back in the kitchen") adds to that room's part.
 * Rooms already on the map are matched by their name or nickname, so "TV room" can be the Family Room.
 */
export function splitByRoom(text: string, rooms: Room[] = []): LivePart[] {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t) return [];
  const lower = t.toLowerCase();
  // Every room mention with its position: saved names and nicknames first, then common room words.
  type Hit = { at: number; end: number; name: string; extra: boolean };
  const hits: Hit[] = [];
  for (const r of rooms) {
    for (const n of [r.name, ...r.aliases]) {
      const re = new RegExp(`\\b${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, ' ?')}\\b`, 'g');
      for (const m of lower.matchAll(re)) hits.push({ at: m.index ?? 0, end: (m.index ?? 0) + m[0].length, name: r.name, extra: !!r.extra });
    }
  }
  for (const [re, name, extra] of ROOM_WORDS) {
    for (const m of lower.matchAll(new RegExp(re.source, 'g'))) {
      const at = m.index ?? 0, end = at + m[0].length;
      if (hits.some((h) => at < h.end && end > h.at)) continue; // already part of a longer or saved name
      const saved = findRooms(rooms, name)[0];
      hits.push({ at, end, name: saved?.name ?? name, extra: saved ? !!saved.extra : !!extra });
    }
  }
  hits.sort((a, b) => a.at - b.at);
  if (!hits.length) return [{ name: '', extra: false, text: t, covered: coverage(t) }];
  // A room's part starts at the words leading into it ("now the kitchen", "moving on to the bathroom").
  const LEAD = /(?:\b(?:and|now|then|next|also|so|okay|ok|moving on to|on to|over to|going to|in|into|for|the|our|their|my|a|an|up|upstairs|downstairs)\s+){0,5}$/;
  const startOf = (at: number) => at - (lower.slice(Math.max(0, at - 60), at).match(LEAD)?.[0].length ?? 0);
  const parts = new Map<string, LivePart>();
  hits.forEach((h, i) => {
    const from = i === 0 ? 0 : startOf(h.at);
    const to = i + 1 < hits.length ? startOf(hits[i + 1].at) : t.length;
    const piece = t.slice(from, to).trim();
    const cur = parts.get(h.name);
    if (cur) cur.text = `${cur.text} ${piece}`;
    else parts.set(h.name, { name: h.name, extra: h.extra, text: piece, covered: coverage('') });
  });
  for (const p of parts.values()) p.covered = coverage(p.text);
  return [...parts.values()];
}

/** What to prompt for while talking about a room (what hasn't been mentioned yet). */
export function prompts(p: LivePart): string[] {
  const out: string[] = [];
  if (!p.covered.surfaces) out.push(p.extra ? 'What gets painted?' : 'Walls, ceiling, trim, doors?');
  if (!p.covered.color) out.push('Colors?');
  if (!p.covered.finish) out.push('Finish: flat, eggshell, satin, semi-gloss?');
  if (!p.extra && !p.covered.size) out.push('Size: small, medium, large?');
  if (!p.covered.prep) out.push('Any prep: sanding, patching, wallpaper?');
  return out;
}
