import { describe, expect, it } from 'vitest';
import { newRoom, newSurface, type Room } from '../shared/walkthrough';
import { answerQuestion, applyProposal, sanitizeOps, toProposals, voicePrompt, type Proposal } from '../shared/walkthroughVoice';

const op = (o: Record<string, unknown>) => sanitizeOps([o])[0];
const room = (name: string, patch: Partial<Room> = {}): Room => ({ ...newRoom(name, 0, name.toLowerCase().replace(/\W/g, '')), ...patch });
const acceptAll = (rooms: Room[], ps: Proposal[]) => ps.filter((p) => p.kind !== 'question').reduce((rs, p) => applyProposal(rs, p).rooms, rooms);

describe('the model’s output is checked before use', () => {
  it('drops unknown actions and fields, and limits values', () => {
    const ops = sanitizeOps({ ops: [
      { action: 'delete_everything' },
      { action: 'update', room: 'r1', surface: 'roof', sheen: 'shiny', size: 'huge', coats: 9, prepAdd: ['sanding', 'nuke'], color: 'x'.repeat(500), price: 999 },
    ] });
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ action: 'update', surface: '', sheen: '', size: '', coats: 0, prepAdd: ['sanding'] });
    expect(ops[0].color).toHaveLength(80);
    expect(ops[0]).not.toHaveProperty('price');
    expect(sanitizeOps('nonsense')).toEqual([]);
    expect(op({ action: 'update', sheen: 'semi-gloss', size: 'medium' })).toMatchObject({ sheen: 'Semi-gloss', size: 'Medium' });
  });
});

describe('the walk-through from the brief', () => {
  it('“We’re doing the living room…” adds the room with walls, ceiling, trim and prep', () => {
    const ps = toProposals([], [
      op({ action: 'add_room', newName: 'Living Room', heard: 'doing the living room' }),
      op({ action: 'update', spoken: 'living room', surface: 'walls', color: 'Light gray', sheen: 'Eggshell' }),
      op({ action: 'update', spoken: 'living room', surface: 'ceiling', color: 'White', sheen: 'Flat' }),
      op({ action: 'update', spoken: 'living room', surface: 'baseboards', color: 'White', sheen: 'Semi-gloss' }),
      op({ action: 'update', spoken: 'living room', prepAdd: ['sanding'], noteField: 'prepNotes', note: 'Sanding around the windows' }),
    ]);
    expect(ps.map((p) => p.kind)).toEqual(['add', 'change', 'change', 'change', 'change']);
    const [lr] = acceptAll([], ps);
    expect(lr.name).toBe('Living Room');
    expect(lr.surfaces.walls).toMatchObject({ include: true, color: 'Light gray', sheen: 'Eggshell' });
    expect(lr.surfaces.ceiling).toMatchObject({ include: true, color: 'White', sheen: 'Flat' });
    expect(lr.prep).toEqual(['sanding']);
    expect(lr.prepNotes).toBe('Sanding around the windows');
  });

  it('“the one we call the TV room is actually the family room” makes one room with a nickname', () => {
    const ps = toProposals([], [
      op({ action: 'add_room', newName: 'Family Room', aliases: ['TV room', 'big room in the back'], location: 'Back of the first floor' }),
      op({ action: 'update', spoken: 'TV room', surface: 'walls', color: 'Blue' }),
      op({ action: 'update', spoken: 'TV room', surface: 'ceiling', include: 'yes', color: 'White' }),
    ]);
    const rooms = acceptAll([], ps);
    expect(rooms).toHaveLength(1);
    expect(rooms[0]).toMatchObject({ name: 'Family Room', aliases: ['TV room', 'big room in the back'], location: 'Back of the first floor' });
    expect(rooms[0].surfaces.walls?.color).toBe('Blue');
    // Later, "the TV room" is the Family Room, never a new room
    const again = toProposals(rooms, [op({ action: 'add_room', newName: 'TV Room', surface: 'walls', sheen: 'Eggshell' })]);
    expect(again.map((p) => p.kind)).toEqual(['change']);
    expect(acceptAll(rooms, again)).toHaveLength(1);
  });

  it('“All ceilings are going to be white” skips rooms with their own ceiling color', () => {
    const rooms = [room('Kitchen', { surfaces: { ceiling: { ...newSurface(), include: true, color: 'Beige' } } }), room('Hallway'), room('Bedroom 2')];
    const [p] = toProposals(rooms, [op({ action: 'update', allRooms: true, surface: 'ceiling', color: 'White' })]);
    expect(p.rooms.map((r) => r.roomName)).toEqual(['Hallway', 'Bedroom 2']);
    expect(p.skipped).toEqual(['Kitchen kept: ceiling color already Beige']);
    const after = acceptAll(rooms, [p]);
    expect(after.map((r) => r.surfaces.ceiling?.color)).toEqual(['Beige', 'White', 'White']);
  });

  it('“make the kitchen ceiling the same color as the walls” changes only the kitchen, shown as from → to', () => {
    const rooms = [
      room('Kitchen', { surfaces: { walls: { ...newSurface(), include: true, color: 'Sage' }, ceiling: { ...newSurface(), include: true, color: 'White' } } }),
      room('Hallway', { surfaces: { ceiling: { ...newSurface(), include: true, color: 'White' } } }),
    ];
    const [p] = toProposals(rooms, [op({ action: 'update', room: 'kitchen', spoken: 'kitchen', surface: 'ceiling', color: 'Sage' })]);
    expect(p.replaces).toBe(true);
    expect(p.rooms[0].edits[0]).toMatchObject({ path: 'surfaces.ceiling.color', from: 'White', to: 'Sage' });
    const after = acceptAll(rooms, [p]);
    expect(after[0].surfaces.ceiling?.color).toBe('Sage');
    expect(after[1].surfaces.ceiling?.color).toBe('White');
  });

  it('“we aren’t painting the trim in that room” removes trim from the room just talked about', () => {
    const lr = room('Living Room', { surfaces: { baseboards: { ...newSurface(), include: true, color: 'White' }, doorTrim: { ...newSurface(), include: true } } });
    const ps = toProposals([lr, room('Kitchen')], ['baseboards', 'doorTrim', 'windows'].map((surface) => op({ action: 'update', room: 'livingroom', spoken: 'that room', surface, include: 'no' })));
    const after = acceptAll([lr], ps);
    expect(after[0].surfaces.baseboards).toMatchObject({ include: false, color: 'White' }); // the color is kept in case they change their mind
    expect(after[0].surfaces.doorTrim?.include).toBe(false);
    expect(after[0].surfaces.windows?.include).toBe(false);
  });
});

describe('when it isn’t sure, it asks', () => {
  const rooms = [room('Main Bedroom'), room('Bedroom 2'), room('Kitchen')];
  it('“paint the bedroom blue” with two bedrooms asks which one', () => {
    const [q] = toProposals(rooms, [op({ action: 'update', spoken: 'bedroom', surface: 'walls', color: 'Blue' })]);
    expect(q.kind).toBe('question');
    expect(q.question!.options.map((o) => o.label)).toEqual(['Main Bedroom', 'Bedroom 2']);
    const [p] = answerQuestion(rooms, q.question!, { roomId: 'bedroom2' });
    expect(acceptAll(rooms, [p])[1].surfaces.walls?.color).toBe('Blue');
  });
  it('a room name nobody has used asks “new room or one of these?”, and remembers the answer as a nickname', () => {
    const [q] = toProposals(rooms, [op({ action: 'update', spoken: 'the den', surface: 'walls', color: 'Tan' })]);
    expect(q.question!.options.find((o) => o.addNew)).toMatchObject({ addNew: 'The Den' });
    expect(q.question!.options.find((o) => o.addExtra)).toMatchObject({ addExtra: 'The Den' });
    const [p] = answerQuestion(rooms, q.question!, { roomId: 'kitchen' });
    const after = acceptAll(rooms, [p]);
    expect(after[2]).toMatchObject({ aliases: ['the den'] });
    expect(after[2].surfaces.walls?.color).toBe('Tan');
  });
  it('when the model guesses a room from words that aren’t a saved name, it checks first', () => {
    const [q] = toProposals(rooms, [op({ action: 'update', room: 'kitchen', spoken: 'back room', surface: 'walls', color: 'Tan' })]);
    expect(q.question!.text).toBe('By “back room”, did you mean the Kitchen?');
  });
  it('renaming to a name another room has is not done silently', () => {
    const [q] = toProposals(rooms, [op({ action: 'rename', spoken: 'bedroom 2', newName: 'Kitchen' })]);
    expect(q.kind).toBe('question');
  });
  it('a rename keeps the old name as a nickname', () => {
    const [p] = toProposals(rooms, [op({ action: 'rename', spoken: 'bedroom 2', newName: 'guest room' })]);
    const after = acceptAll(rooms, [p]);
    expect(after[1]).toMatchObject({ name: 'Guest Room', aliases: ['Bedroom 2'] });
  });
  it('a value that’s already set the same way makes no proposal', () => {
    const r = [room('Kitchen', { surfaces: { walls: { ...newSurface(), include: true, color: 'Sage' } } })];
    expect(toProposals(r, [op({ action: 'update', spoken: 'kitchen', surface: 'walls', color: 'sage' })])).toEqual([]);
  });
  it('a proposal for a room the owner removed meanwhile is skipped, not applied elsewhere', () => {
    const [p] = toProposals(rooms, [op({ action: 'update', spoken: 'kitchen', size: 'Large' })]);
    expect(applyProposal(rooms.filter((r) => r.id !== 'kitchen'), p).missed).toEqual(['Kitchen']);
  });
});

it('the prompt carries the rooms, nicknames and the new speech', () => {
  const t = voicePrompt([room('Family Room', { aliases: ['TV room'] })], 'earlier words', 'familyroom', 'walls are blue');
  expect(t).toContain('"aliases":["TV room"]');
  expect(t).toContain('NEW SPEECH: "walls are blue"');
  expect(t).toContain('ROOM TALKED ABOUT LAST: familyroom');
});

describe('one card per room', () => {
  it('joins a room’s changes, and a second value for a field replaces the first', async () => {
    const { groupProposals } = await import('../shared/walkthroughVoice');
    const kitchen = room('Kitchen', { surfaces: { walls: { ...newSurface(), include: true, color: 'White' } } });
    const ps = toProposals([kitchen, room('Hallway')], [
      op({ action: 'update', spoken: 'kitchen', surface: 'walls', color: 'Gray' }),
      op({ action: 'update', spoken: 'hallway', size: 'Small' }),
      op({ action: 'update', spoken: 'kitchen', surface: 'walls', color: 'Warmer gray', sheen: 'Satin' }),
    ]);
    const g = groupProposals(ps);
    expect(g.map((p) => p.title)).toEqual(['Kitchen', 'Hallway']);
    const color = g[0].rooms[0].edits.find((e) => e.kind === 'set' && e.path === 'surfaces.walls.color');
    expect(color).toMatchObject({ from: 'White', to: 'Warmer gray' });
    expect(acceptAll([kitchen], [g[0]])[0].surfaces.walls).toMatchObject({ color: 'Warmer gray', sheen: 'Satin' });
  });
  it('a new room and what was said about it make one card', async () => {
    const { groupProposals } = await import('../shared/walkthroughVoice');
    const g = groupProposals(toProposals([], [op({ action: 'add_room', newName: 'Office' }), op({ action: 'update', spoken: 'office', surface: 'walls', color: 'Tan' })]));
    expect(g).toHaveLength(1);
    expect(g[0].kind).toBe('add');
    expect(acceptAll([], g)[0].surfaces.walls?.color).toBe('Tan');
  });
});

describe('talking through the whole job', () => {
  it('splits a long recording at sentence ends, or at words when there are none', async () => {
    const { splitSpeech } = await import('../shared/walkthroughVoice');
    expect(splitSpeech('  living room walls gray  ')).toEqual(['living room walls gray']);
    const sentences = Array.from({ length: 40 }, (_, i) => `Room ${i} walls white.`).join(' ');
    const parts = splitSpeech(sentences, 200);
    expect(parts.every((p) => p.length <= 200)).toBe(true);
    expect(parts.join(' ')).toBe(sentences);
    expect(parts.every((p) => p.endsWith('.'))).toBe(true);
    const runOn = Array.from({ length: 300 }, (_, i) => `word${i}`).join(' ');
    const r = splitSpeech(runOn, 500);
    expect(r.length).toBeGreaterThan(1);
    expect(r.join(' ')).toBe(runOn);
  });
  it('the AI is told a recording covers many rooms', () => {
    expect(voicePrompt([], '', '', 'x')).toContain('WHOLE house in one go');
  });
});

describe('extras and add-ons (the basement door)', () => {
  it('an add-on becomes an extra, not a question', async () => {
    const ps = toProposals([room('Kitchen')], [
      op({ action: 'add_room', newName: 'Basement Door', extra: true, heard: 'also the basement door' }),
      op({ action: 'update', spoken: 'basement door', surface: 'doors', color: 'White', sheen: 'Semi-gloss' }),
    ]);
    const { groupProposals } = await import('../shared/walkthroughVoice');
    const g = groupProposals(ps);
    expect(g.map((p) => p.title)).toEqual(['New extra: Basement Door']);
    const after = acceptAll([room('Kitchen')], g);
    expect(after[1]).toMatchObject({ name: 'Basement Door', extra: true });
    expect(after[1].surfaces.doors).toMatchObject({ include: true, color: 'White', sheen: 'Semi-gloss' });
    const { roomStatus, estimateWalkthrough } = await import('../shared/walkthrough');
    expect(roomStatus(after[1])).toBe('ready'); // no room size needed for an extra
    const { DEFAULT_PRICING } = await import('../shared/pricing');
    expect(estimateWalkthrough([after[1]], DEFAULT_PRICING).lines[0]).toMatchObject({ label: 'Basement Door: Interior: 1 room (doors)', amount: DEFAULT_PRICING.interior.doorPerRoom });
  });
  it('“which room?” always lists every room plus “Add as an extra” and “New room”', () => {
    const rooms = [room('Kitchen'), room('Living Room')];
    const [q] = toProposals(rooms, [op({ action: 'update', surface: 'doors', color: 'White', heard: 'paint the basement door white' })]);
    expect(q.question!.options.map((o) => o.label)).toEqual(['Kitchen', 'Living Room', 'Add as an extra: Doors', 'New room: Doors']);
    const [q2] = toProposals(rooms, [op({ action: 'update', spoken: 'basement door', surface: 'doors', color: 'White' })]);
    expect(q2.question!.options.map((o) => o.label)).toEqual(['Kitchen', 'Living Room', 'Add as an extra: Basement Door', 'New room: Basement Door']);
    const [p] = answerQuestion(rooms, q2.question!, q2.question!.options[2]);
    const after = acceptAll(rooms, [p]);
    expect(after[2]).toMatchObject({ name: 'Basement Door', extra: true });
    expect(after[2].surfaces.doors?.color).toBe('White');
  });
  it('even with no rooms yet, a question has choices', () => {
    const [q] = toProposals([], [op({ action: 'update', spoken: 'basement door', surface: 'doors', color: 'White' })]);
    expect(q.question!.options.map((o) => o.label)).toEqual(['Add as an extra: Basement Door', 'New room: Basement Door']);
  });
  it('the AI’s own question gets every room and “a separate extra” when it gave no choices', () => {
    const [q] = toProposals([room('Kitchen')], [op({ action: 'ask', question: 'Which room does the basement door belong to?' })]);
    expect(q.question!.options.map((o) => o.label)).toEqual(['Kitchen', 'A separate extra (not in a room)']);
  });
  it('the AI is told about extras', () => {
    expect(voicePrompt([], '', '', 'x')).toContain('EXTRAS');
  });
});
