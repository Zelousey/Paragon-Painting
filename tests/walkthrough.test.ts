import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICING, estimatePrice } from '../shared/pricing';
import { estimateWalkthrough, findRooms, missingInfo, nameTaken, newRoom, newSurface, roomAnswers, roomStatus, sizeFromMeasurements, unpriced, type Room } from '../shared/walkthrough';

const room = (name: string, patch: Partial<Room> = {}): Room => ({ ...newRoom(name, 0, name.toLowerCase().replace(/\W/g, '')), ...patch });
const painted = (color = '', sheen = '') => ({ ...newSurface(), include: true, color, sheen });

describe('finding rooms by what people call them', () => {
  const rooms = [
    room('Family Room', { aliases: ['TV room', 'back room', 'big room'] }),
    room('Main Bedroom'), room('Bedroom 2'), room('Living Room'), room('Hallway'),
  ];
  it('matches official names and nicknames, ignoring "the", "room" and case', () => {
    expect(findRooms(rooms, 'the TV room').map((r) => r.name)).toEqual(['Family Room']);
    expect(findRooms(rooms, 'Back Room').map((r) => r.name)).toEqual(['Family Room']);
    expect(findRooms(rooms, 'family room').map((r) => r.name)).toEqual(['Family Room']);
    expect(findRooms(rooms, 'living').map((r) => r.name)).toEqual(['Living Room']);
    expect(findRooms(rooms, 'hall').map((r) => r.name)).toEqual(['Hallway']);
  });
  it('treats same-meaning words alike: master, main and primary; second and 2', () => {
    expect(findRooms(rooms, 'master bedroom').map((r) => r.name)).toEqual(['Main Bedroom']);
    expect(findRooms(rooms, 'primary bedroom').map((r) => r.name)).toEqual(['Main Bedroom']);
    expect(findRooms(rooms, 'second bedroom').map((r) => r.name)).toEqual(['Bedroom 2']);
  });
  it('returns every match when it is ambiguous, so the app asks instead of guessing', () => {
    expect(findRooms(rooms, 'bedroom').map((r) => r.name).sort()).toEqual(['Bedroom 2', 'Main Bedroom']);
  });
  it('never assumes a nickname that was not saved', () => {
    expect(findRooms([room('Family Room')], 'TV room')).toEqual([]);
    expect(findRooms(rooms, 'sunroom')).toEqual([]);
  });
  it('blocks duplicate names and nicknames', () => {
    expect(nameTaken(rooms, 'tv room')).toBe(true);
    expect(nameTaken(rooms, 'Family room')).toBe(true);
    expect(nameTaken(rooms, 'Family Room', 'familyroom')).toBe(false); // its own name
    expect(nameTaken(rooms, 'Kitchen')).toBe(false);
  });
});

describe('room status and missing information', () => {
  it('goes from not started to needs info to captured to ready', () => {
    expect(roomStatus(room('Den'))).toBe('not_started');
    const blue = room('Bedroom', { surfaces: { walls: painted('Blue') } });
    expect(roomStatus(blue)).toBe('needs_info');
    expect(missingInfo(blue)).toEqual(['Room size', 'Walls finish']);
    const sized = { ...blue, size: 'Medium' };
    expect(roomStatus(sized)).toBe('captured');
    expect(roomStatus({ ...sized, surfaces: { walls: painted('Blue', 'Eggshell') } })).toBe('ready');
    expect(roomStatus({ ...sized, completed: true })).toBe('completed');
  });
  it('a surface marked "No" is never counted as missing', () => {
    const r = room('Kitchen', { size: 'Large', surfaces: { walls: painted('White', 'Satin'), ceiling: { ...newSurface(), include: false } } });
    expect(missingInfo(r)).toEqual([]);
  });
  it('guesses a size from measurements', () => {
    expect(sizeFromMeasurements('8 x 10')).toBe('Small');
    expect(sizeFromMeasurements("12' by 14'")).toBe('Medium');
    expect(sizeFromMeasurements('20x18')).toBe('Large');
    expect(sizeFromMeasurements('big')).toBe('');
  });
});

describe('estimate from the rooms uses the existing pricing rules', () => {
  it('one room prices the same as the website estimate for that room', () => {
    const r = room('Living Room', { size: 'Large', surfaces: { walls: painted('Gray', 'Eggshell'), ceiling: painted('White', 'Flat'), baseboards: painted('White', 'Semi-gloss') }, prep: ['sanding'] });
    const site = estimatePrice(['interior'], { int_rooms: '1', int_size: 'Large (living room, open plan)', int_surfaces: ['Walls', 'Ceilings', 'Trim'], int_condition: ['Needs sanding'] }, false);
    const w = estimateWalkthrough([r], DEFAULT_PRICING);
    expect(w.total).toBe(site.total);
    expect(w.lines[0].label).toMatch(/^Living Room: /);
  });
  it('adds rooms together with one minimum and one range', () => {
    const a = room('Bath', { size: 'Small', surfaces: { walls: painted() } });
    const b = room('Office', { size: 'Small', surfaces: { walls: painted() } });
    const w = estimateWalkthrough([a, b], DEFAULT_PRICING);
    expect(w.total).toBe(2 * DEFAULT_PRICING.interior.room.small); // 700: above the minimum, no minimum line
    expect(w.lines.some((l) => /Minimum/.test(l.label))).toBe(false);
    expect(estimateWalkthrough([a], DEFAULT_PRICING).total).toBe(DEFAULT_PRICING.minimum); // one small room: the minimum
  });
  it('wallpaper removal and unknown sizes follow the same rules and are listed', () => {
    const r = room('Dining Room', { surfaces: { walls: painted() }, prep: ['wallpaper'] });
    expect(roomAnswers(r).int_wallpaper_remove).toBe('Yes, remove it');
    expect(unpriced([r])).toEqual(['Dining Room: size not said, priced as medium']);
    expect(unpriced([room('Pantry')])).toEqual(['Pantry: no surfaces chosen yet']);
  });
});
