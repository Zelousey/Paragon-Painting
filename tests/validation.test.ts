import { describe, expect, it } from 'vitest';
import { validateEstimate } from '../shared/estimateValidation';

const good = {
  draftId: 'abcdef12-3456',
  projectTypes: ['interior'],
  built: 'before-1978',
  answers: { int_rooms: '3', int_color: 'Dark to light', int_surfaces: ['Walls', 'Ceilings'] },
  notes: 'Hallway too',
  contact: { name: 'Pat Doe', email: 'Pat@Example.com', phone: '(413) 555-0123', address: '1 Main St', town: 'sturbridge', contactPref: 'Email', timeline: 'Within a month', heard: 'Google' },
  smsConsent: true,
  source: 'PC7Q2',
};

describe('validateEstimate', () => {
  it('accepts a complete request and cleans it', () => {
    const r = validateEstimate(good);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.contact.phone).toBe('4135550123');
    expect(r.value.contact.email).toBe('pat@example.com');
    expect(r.value.answers).toEqual({ int_rooms: '3', int_color: 'Dark to light', int_surfaces: ['Walls', 'Ceilings'] });
  });

  it('drops answers that are not real options or belong to other project types', () => {
    const r = validateEstimate({ ...good, answers: { int_color: 'Purple', ext_stories: '2', int_rooms: '999', hacker: 'x', int_surfaces: ['Walls', '<script>'] } });
    expect(r.ok && r.value.answers).toEqual({ int_surfaces: ['Walls'] });
  });

  it('drops unknown top-level fields', () => {
    const r = validateEstimate({ ...good, status: 'accepted', price: 1 });
    expect(r.ok && Object.keys(r.value)).not.toContain('status');
  });

  it('rejects missing contact details, bad town and bad source', () => {
    const r = validateEstimate({ ...good, contact: { ...good.contact, phone: '123', email: 'nope', town: 'boston' } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(' ')).toMatch(/phone.*|email|town/i);
    const s = validateEstimate({ ...good, source: '../../etc' });
    expect(s.ok && s.value.source).toBe(null);
  });

  it('rejects a bad draft id and no project type', () => {
    expect(validateEstimate({ ...good, draftId: '../x' }).ok).toBe(false);
    expect(validateEstimate({ ...good, projectTypes: ['roofing'] }).ok).toBe(false);
    expect(validateEstimate(null).ok).toBe(false);
  });

  it('sms consent is only true when exactly true', () => {
    const r = validateEstimate({ ...good, smsConsent: 'yes' });
    expect(r.ok && r.value.smsConsent).toBe(false);
  });
});

describe('follow-up questions', () => {
  it('drops answers to follow-ups that do not apply', () => {
    const r = validateEstimate({ ...good, answers: { int_rooms: '3', int_wallpaper: 'No', int_wallpaper_remove: 'Yes, remove it', int_wallpaper_rooms: '3' } });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.answers.int_wallpaper).toBe('No');
      expect(r.value.answers.int_wallpaper_remove).toBeUndefined();
      expect(r.value.answers.int_wallpaper_rooms).toBeUndefined();
    }
  });
  it('keeps them when they apply, and accepts the standalone wallpaper service', () => {
    const r = validateEstimate({ ...good, answers: { int_rooms: '3', int_wallpaper: 'Yes', int_wallpaper_remove: 'Yes, remove it', int_wallpaper_rooms: '2' } });
    expect(r.ok && r.value.answers.int_wallpaper_rooms).toBe('2');
    const w = validateEstimate({ ...good, projectTypes: ['wallpaper'], answers: { wp_rooms: '2', wp_size: 'Medium (bedroom)' } });
    expect(w.ok).toBe(true);
  });
});
