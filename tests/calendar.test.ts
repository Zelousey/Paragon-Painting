import { describe, expect, it } from 'vitest';
import { addDays, jobSpan, monthGrid, onDay } from '../shared/calendar';

describe('calendar helpers', () => {
  it('month grid covers whole weeks, Sunday first', () => {
    const g = monthGrid(2026, 11); // December 2026 starts on a Tuesday
    expect(g[0]).toBe('2026-11-29');
    expect(g).toContain('2026-12-01');
    expect(g).toContain('2026-12-31');
    expect(g.length % 7).toBe(0);
    expect(g.length).toBe(35);
    expect(monthGrid(2026, 1).length).toBe(28); // Feb 2026: starts Sunday, 28 days
    expect(monthGrid(2026, 7).length).toBe(42); // Aug 2026 starts on Saturday
  });
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('a job spans start through estimated completion', () => {
    const j = { startDate: '2026-12-07', dueDate: '2026-12-09' };
    expect(onDay(j, '2026-12-06')).toBe(false);
    expect(onDay(j, '2026-12-07')).toBe(true);
    expect(onDay(j, '2026-12-09')).toBe(true);
    expect(onDay(j, '2026-12-10')).toBe(false);
  });
  it('no start date: not on the calendar; bad or missing end: start day only; long spans are capped', () => {
    expect(jobSpan({ startDate: '', dueDate: '2026-12-09' })).toBeNull();
    expect(jobSpan({ startDate: '2026-12-07', dueDate: '' })).toEqual(['2026-12-07', '2026-12-07']);
    expect(jobSpan({ startDate: '2026-12-07', dueDate: '2026-12-01' })).toEqual(['2026-12-07', '2026-12-07']);
    expect(jobSpan({ startDate: '2026-01-01', dueDate: '2027-12-31' })![1]).toBe('2026-05-01');
  });
});
