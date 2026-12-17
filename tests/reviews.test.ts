import { describe, expect, it } from 'vitest';
import { averageRating, cleanRating, cleanReview, followUpEmail, publicName } from '../shared/reviews';

describe('reviews: input checks', () => {
  it('a rating needs 1–5 stars; email and follow-up are optional', () => {
    expect(cleanRating({ rating: 0 }).ok).toBe(false);
    expect(cleanRating({ rating: 6 }).ok).toBe(false);
    expect(cleanRating({ rating: 4.5 }).ok).toBe(false);
    expect(cleanRating({ rating: 5 })).toEqual({ ok: true, value: { rating: 5, name: '', email: null, followUp: false, jobId: null } });
    expect(cleanRating({ rating: 4, email: 'not-an-email' }).ok).toBe(false);
    // no email = no follow-up, whatever the box says
    const r = cleanRating({ rating: 4, followUp: true, email: '' });
    expect(r.ok && r.value.followUp).toBe(false);
    const r2 = cleanRating({ rating: 4, followUp: true, email: ' Pat@Example.COM ', jobId: '../x' });
    expect(r2.ok && r2.value).toMatchObject({ email: 'pat@example.com', followUp: true, jobId: null });
  });
  it('a review needs a valid link token, stars and a few words; control characters are removed', () => {
    const token = 'a'.repeat(32);
    expect(cleanReview({ token: 'short', rating: 5, text: 'Great job' }).ok).toBe(false);
    expect(cleanReview({ token, rating: 5, text: 'ok' }).ok).toBe(false);
    const r = cleanReview({ token, rating: 5, text: 'Great\u0000 job\u0007 on the deck', consent: 'yes' });
    expect(r.ok && r.value).toMatchObject({ text: 'Great job on the deck', consent: false });
    expect(cleanReview({ token, rating: 5, text: 'x'.repeat(5000) }).ok && (cleanReview({ token, rating: 5, text: 'x'.repeat(5000) }) as { value: { text: string } }).value.text.length).toBe(1500);
  });
  it('public names are first name and last initial', () => {
    expect(publicName('dana lee')).toBe('Dana L.');
    expect(publicName('  Pat  ')).toBe('Pat');
    expect(publicName('Mary Ann van der Berg')).toBe('Mary B.');
    expect(publicName('')).toBe('A Paragon customer');
    expect(averageRating([{ rating: 5 }, { rating: 4 }, { rating: 4 }])).toBe(4.3);
  });
  it('the follow-up email has only the business contact details', () => {
    const m = followUpEmail('Dana Lee', 'https://example.com/review?t=abc');
    expect(m.text).toContain('Hi Dana,');
    expect(m.text).toContain('https://example.com/review?t=abc');
    expect(m.text).toContain('paragonpainting@yahoo.com');
    expect(m.text).not.toMatch(/gmail/i);
  });
});
