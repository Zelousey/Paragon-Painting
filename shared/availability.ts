// How soon Paragon can start new work, set by office staff on the dashboard (Today → Schedule) and
// shown next to every estimate. Never a made-up number: if staff haven't set it, nothing is shown.

export const AVAILABILITY_STATUSES = ['open', 'moderate', 'busy', 'full'] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];
export type Availability = { status: AvailabilityStatus; weeksMin: number; weeksMax: number; note?: string };

export const STATUS_LABEL: Record<AvailabilityStatus, string> = {
  open: 'Available / open schedule',
  moderate: 'Moderately booked',
  busy: 'Busy',
  full: 'Fully booked / backed up',
};

/** Starting weeks when staff pick a status (they can change them). */
export const STATUS_WEEKS: Record<AvailabilityStatus, [number, number]> = { open: [1, 2], moderate: [2, 4], busy: [4, 6], full: [8, 12] };

export function isAvailability(x: unknown): x is Availability {
  const a = x as Availability;
  return !!a && AVAILABILITY_STATUSES.includes(a.status) && Number.isInteger(a.weeksMin) && Number.isInteger(a.weeksMax)
    && a.weeksMin >= 0 && a.weeksMax >= a.weeksMin && a.weeksMax <= 52;
}

const weeks = (a: Availability) =>
  a.weeksMin === a.weeksMax ? `${a.weeksMax} week${a.weeksMax === 1 ? '' : 's'}` : a.weeksMin === 0 ? `up to ${a.weeksMax} weeks` : `${a.weeksMin}–${a.weeksMax} weeks`;

/** "Approximately 2–4 weeks" (or the fully-booked wording). */
export function availabilityText(a: Availability) {
  if (a.status === 'full') return `We’re fully booked right now. New projects are being scheduled about ${weeks(a)} out.`;
  if (a.status === 'open' && a.weeksMax <= 1) return 'We have openings now: usually within about a week.';
  return `Approximately ${weeks(a)}.`;
}
