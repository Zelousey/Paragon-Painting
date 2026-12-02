// Calendar helpers. Dates are plain 'YYYY-MM-DD' strings (the job's local dates), so no time zones are involved.

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}

/** The days shown for a month view: whole weeks, Sunday first, covering the month. */
export function monthGrid(year: number, month0: number): string[] {
  const first = new Date(year, month0, 1);
  const start = new Date(year, month0, 1 - first.getDay());
  const last = new Date(year, month0 + 1, 0);
  const weeks = Math.ceil((first.getDay() + last.getDate()) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => ymd(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)));
}

const MAX_SPAN = 120; // a typo'd completion date shouldn't paint a job across a whole year

/** First and last day a job occupies: start date through estimated completion (or just the start day). */
export function jobSpan(j: { startDate: string; dueDate: string }): [string, string] | null {
  if (!j.startDate) return null;
  let end = j.dueDate && j.dueDate >= j.startDate ? j.dueDate : j.startDate;
  const cap = addDays(j.startDate, MAX_SPAN);
  if (end > cap) end = cap;
  return [j.startDate, end];
}

export const onDay = (j: { startDate: string; dueDate: string }, day: string) => {
  const s = jobSpan(j);
  return !!s && s[0] <= day && day <= s[1];
};

export const monthTitle = (year: number, month0: number) =>
  new Date(year, month0, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
