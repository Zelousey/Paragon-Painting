// "See it in a new color" – AI makeover (owner's choice, 2026-12-16). The customer picks what to paint
// and the colours; the makeoverPhoto function asks Google's image model for a freshly painted version
// of their photo. Shared by the website (what can be picked) and the function (checking + the prompt).

export type MakeoverScene = 'house' | 'deck' | 'room';

/** What can be painted, per kind of photo. The names also feed the quick estimate. */
export const MAKEOVER_PARTS: Record<MakeoverScene, { id: string; label: string; hint: string }[]> = {
  house: [
    { id: 'Siding', label: 'Siding', hint: 'the main walls of the house (clapboards, shingles or boards)' },
    { id: 'Trim', label: 'Trim', hint: 'window and door casings, corner boards, fascia and soffits' },
    { id: 'Shutters', label: 'Shutters', hint: 'the window shutters' },
    { id: 'Doors', label: 'Front door', hint: 'the front entry door (the door itself, not its frame)' },
    { id: 'Garage door', label: 'Garage door', hint: 'the garage door' },
    { id: 'Railings', label: 'Porch posts & railings', hint: 'porch posts, columns and railings' },
  ],
  deck: [
    { id: 'Deck floor', label: 'Deck boards', hint: 'the deck floor boards and stair treads' },
    { id: 'Railings', label: 'Railings', hint: 'the deck railings, balusters and top rails' },
    { id: 'Posts', label: 'Posts', hint: 'the deck posts and post caps' },
  ],
  room: [
    { id: 'Walls', label: 'Walls', hint: 'the walls' },
    { id: 'Ceiling', label: 'Ceiling', hint: 'the ceiling' },
    { id: 'Trim', label: 'Trim', hint: 'baseboards, door and window casings and crown moulding' },
    { id: 'Doors', label: 'Doors', hint: 'the interior doors' },
    { id: 'Cabinets', label: 'Cabinets', hint: 'the cabinets and built-ins' },
  ],
};

export type MakeoverChoice = { part: string; code: string; name: string; hex: string };
export type MakeoverRequest = { scene: MakeoverScene; image: string; mime: 'image/jpeg' | 'image/png' | 'image/webp'; choices: MakeoverChoice[] };

export const MAKEOVER_MAX_BYTES = 4 * 1024 * 1024; // the resized photo (the website sends about 0.3–1 MB)

/** Checks what the browser sent. Returns the clean request or a reason. */
export function checkMakeover(x: unknown): { ok: true; value: MakeoverRequest } | { ok: false; error: string } {
  const d = x as Partial<MakeoverRequest>;
  if (!d || typeof d !== 'object') return { ok: false, error: 'Nothing was sent.' };
  if (d.scene !== 'house' && d.scene !== 'deck' && d.scene !== 'room') return { ok: false, error: 'Choose house, deck or room.' };
  if (d.mime !== 'image/jpeg' && d.mime !== 'image/png' && d.mime !== 'image/webp') return { ok: false, error: 'Send a JPEG, PNG or WebP photo.' };
  if (typeof d.image !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(d.image) || d.image.length < 1000) return { ok: false, error: 'The photo is missing.' };
  if (d.image.length * 0.75 > MAKEOVER_MAX_BYTES) return { ok: false, error: 'The photo is too large.' };
  const parts = new Set(MAKEOVER_PARTS[d.scene].map((p) => p.id));
  if (!Array.isArray(d.choices) || d.choices.length < 1 || d.choices.length > 8) return { ok: false, error: 'Pick at least one thing to paint.' };
  const choices: MakeoverChoice[] = [];
  for (const c of d.choices) {
    if (!c || !parts.has(c.part)) return { ok: false, error: 'Unknown part.' };
    if (typeof c.code !== 'string' || !/^SW \d{4}$/.test(c.code)) return { ok: false, error: 'Unknown colour.' };
    if (typeof c.name !== 'string' || !/^[A-Za-z0-9 '&.-]{2,40}$/.test(c.name)) return { ok: false, error: 'Unknown colour.' };
    if (typeof c.hex !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(c.hex)) return { ok: false, error: 'Unknown colour.' };
    if (choices.some((o) => o.part === c.part)) return { ok: false, error: 'Each part once, please.' };
    choices.push({ part: c.part, code: c.code, name: c.name, hex: c.hex.toUpperCase() });
  }
  return { ok: true, value: { scene: d.scene, image: d.image, mime: d.mime, choices } };
}

/** The instruction for the image model. Only the chosen parts change; everything else stays. */
export function makeoverPrompt(r: Pick<MakeoverRequest, 'scene' | 'choices'>): string {
  const what = r.scene === 'room' ? 'room' : r.scene === 'deck' ? 'deck' : 'house';
  const hint = (id: string) => MAKEOVER_PARTS[r.scene].find((p) => p.id === id)?.hint ?? id;
  const lines = r.choices.map((c) => `- ${hint(c.part)}: Sherwin-Williams ${c.code} "${c.name}", colour ${c.hex}`);
  return [
    `Edit this photo of a ${what} to show it right after a professional painting crew has repainted it.`,
    'Repaint ONLY these parts, in these exact colours:',
    ...lines,
    'The new paint must look fresh and flawless: smooth, even coverage with crisp, clean edges; no peeling, flaking, scraped or bare wood, cracks, stains or patches showing through. Repair the look of weathered paint only on the parts listed.',
    'Keep everything else exactly as it is: the same camera angle, framing and size, the same roof, windows and glass, landscaping, sky, people and objects, and the same daylight, shadows and reflections. Do not add, remove or move anything, and do not change any part that is not listed.',
    'The result must be a single photorealistic photo, not an illustration.',
  ].join('\n');
}

/** Owner controls (dashboard → Settings → Color tool). Stored in settings/makeover. */
export type MakeoverSettings = {
  enabled: boolean;
  freePerAccount: number; // pictures each customer account gets in total
  perDay: number; // per account
  perMonth: number; // per account
  siteDay: number; // whole website, per day
  siteMonth: number; // whole website, per month
  costCents: number; // estimated cost of one picture, for the usage report
};
export const DEFAULT_MAKEOVER: MakeoverSettings = { enabled: true, freePerAccount: 6, perDay: 3, perMonth: 6, siteDay: 100, siteMonth: 600, costCents: 4 };

export function mergeMakeover(saved: unknown): MakeoverSettings {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>;
  const n = (k: keyof MakeoverSettings, max: number) => {
    const v = s[k];
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v) : (DEFAULT_MAKEOVER[k] as number);
  };
  return {
    enabled: typeof s.enabled === 'boolean' ? s.enabled : DEFAULT_MAKEOVER.enabled,
    freePerAccount: n('freePerAccount', 1000), perDay: n('perDay', 100), perMonth: n('perMonth', 1000),
    siteDay: n('siteDay', 10000), siteMonth: n('siteMonth', 100000), costCents: n('costCents', 100),
  };
}

export type MakeoverUsage = { total: number; day: string; dayCount: number; month: string; monthCount: number };

/** Can this account make another picture? null = yes, otherwise the reason to show. */
export function makeoverRefusal(s: MakeoverSettings, u: MakeoverUsage, site: { dayCount: number; monthCount: number }, today: string, staff: boolean): string | null {
  if (!s.enabled) return 'The color makeover is switched off right now. Call us and we’ll happily talk colors.';
  if (site.dayCount >= s.siteDay || site.monthCount >= s.siteMonth) return 'We’ve made all the new looks we can for today. Please try again tomorrow, or call us to talk colors.';
  if (staff) return null;
  const dayCount = u.day === today ? u.dayCount : 0;
  const monthCount = u.month === today.slice(0, 7) ? u.monthCount : 0;
  if (u.total >= s.freePerAccount) return `You’ve used all ${s.freePerAccount} of your free new looks. Call us and we’ll bring color samples to your home.`;
  if (dayCount >= s.perDay) return `That’s ${s.perDay} new looks today, the most for one day. Please come back tomorrow.`;
  if (monthCount >= s.perMonth) return 'You’ve reached this month’s limit for new looks. Call us and we’ll happily talk colors.';
  return null;
}
