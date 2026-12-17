// Priority (expedited) service (owner, 2026-12-17): optional, controlled in Settings → Priority service.
// When it's off, customers never see it and the server ignores any request for it.
export type PrioritySettings = {
  enabled: boolean;
  pct: number; // added to the estimate
  note: string; // what customers are told it means
  hideWhenFull: boolean; // not offered while "How busy are we?" says fully booked
};
export const DEFAULT_PRIORITY: PrioritySettings = { enabled: true, pct: 10, note: 'We’ll fit you in sooner when we have room in the schedule.', hideWhenFull: true };

export function cleanPriority(x: unknown): PrioritySettings {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : DEFAULT_PRIORITY.enabled,
    pct: typeof o.pct === 'number' && Number.isFinite(o.pct) && o.pct >= 1 && o.pct <= 50 ? Math.round(o.pct) : DEFAULT_PRIORITY.pct,
    note: typeof o.note === 'string' && o.note.trim() ? o.note.trim().slice(0, 160) : DEFAULT_PRIORITY.note,
    hideWhenFull: typeof o.hideWhenFull === 'boolean' ? o.hideWhenFull : DEFAULT_PRIORITY.hideWhenFull,
  };
}

/** Whether customers are offered priority right now. */
export const priorityOffered = (p: PrioritySettings, availabilityStatus: string | null | undefined) =>
  p.enabled && !(p.hideWhenFull && availabilityStatus === 'full');

/** The two answers of the estimate's priority question, with the owner's percentage. */
export const priorityOptions = (pct: number) => ['Regular scheduling', `Priority (sooner, about +${pct}%)`];
export const isPriorityAnswer = (v: unknown) => typeof v === 'string' && v.startsWith('Priority (');
