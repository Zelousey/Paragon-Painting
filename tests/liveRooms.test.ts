import { describe, expect, it } from 'vitest';
import { prompts, splitByRoom } from '../shared/liveRooms';
import { newRoom } from '../shared/walkthrough';

const SAID = 'okay so the living room walls are light gray eggshell ceiling white flat some sanding by the windows '
  + 'now the kitchen walls white satin and patching by the stove '
  + 'and the bathroom ceiling needs priming its a small room '
  + 'oh and also the basement door paint it white semi gloss';

describe('rooms found while talking', () => {
  it('splits a ramble into one part per room, in order, with extras marked', () => {
    const parts = splitByRoom(SAID);
    expect(parts.map((p) => p.name)).toEqual(['Living Room', 'Kitchen', 'Bathroom', 'Basement Door']);
    expect(parts[0].text.startsWith('okay so the living room')).toBe(true); // words before the first room join it
    expect(parts[1].text).toContain('patching by the stove');
    expect(parts.map((p) => p.extra)).toEqual([false, false, false, true]);
  });
  it('checks what each room has covered, and prompts for the rest', () => {
    const [lr, k, b] = splitByRoom(SAID);
    expect(lr.covered).toEqual({ surfaces: true, color: true, finish: true, prep: true, size: false });
    expect(prompts(lr)).toEqual(['Size: small, medium, large?']);
    expect(k.covered.size).toBe(false);
    expect(prompts(b)).toEqual(['Colors?', 'Finish: flat, eggshell, satin, semi-gloss?']);
  });
  it('going back to a room adds to it; saved nicknames count', () => {
    const fam = { ...newRoom('Family Room', 0, 'fr'), aliases: ['TV room'] };
    const parts = splitByRoom('the kitchen walls white then the tv room walls blue back in the kitchen the ceiling is flat', [fam]);
    expect(parts.map((p) => p.name)).toEqual(['Kitchen', 'Family Room']);
    expect(parts[0].text).toContain('the ceiling is flat');
  });
  it('“main bedroom” and “second bedroom” are different rooms; a basement door isn’t the basement', () => {
    expect(splitByRoom('master bedroom walls blue then the second bedroom walls green then the basement walls white and the basement door').map((p) => p.name))
      .toEqual(['Main Bedroom', 'Bedroom 2', 'Basement', 'Basement Door']);
  });
  it('no room named: one unnamed part (organized as before)', () => {
    expect(splitByRoom('walls white satin')).toEqual([{ name: '', extra: false, text: 'walls white satin', covered: expect.any(Object) }]);
  });
});

it('lead-in words go with the room they introduce', () => {
  const [lr, k] = splitByRoom('living room walls gray and now the kitchen walls white');
  expect(lr.text).toBe('living room walls gray');
  expect(k.text).toBe('and now the kitchen walls white');
});
