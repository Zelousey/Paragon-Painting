import { describe, expect, it } from 'vitest';
import { newPart } from '../src/lib/useSpeech';

describe('speech: no repeated words', () => {
  it('trims a repeated start (Android sends the whole phrase again)', () => {
    expect(newPart('kitchen walls white satin', 'kitchen walls white satin ceiling flat')).toBe('ceiling flat');
    expect(newPart('', 'living room walls gray')).toBe('living room walls gray');
  });
  it('keeps short phrases that really repeat', () => {
    expect(newPart('white', 'white flat')).toBe('white flat');
  });
});
