// What's in the photo, from the recognition model's labels (ADE20K classes such as "house", "sky",
// "tree", "railing"). Used to block surfaces that can't be painted, to say what we see, and to name
// each painted area (which the quick estimate uses).

export type Scene = 'house' | 'deck' | 'room' | 'unknown';

/** Things we never paint, with the words we use when someone taps them. */
const BLOCKED: Record<string, string> = {
  sky: 'the sky',
  tree: 'a tree', palm: 'a tree', plant: 'plants or bushes', flower: 'plants or bushes', grass: 'grass', field: 'grass',
  earth: 'the ground', sand: 'the ground', land: 'the ground', dirt: 'the ground', 'dirt track': 'the ground', road: 'the ground', path: 'the ground',
  mountain: 'the background', hill: 'the background', rock: 'rocks', stone: 'rocks',
  person: 'a person', car: 'a car', truck: 'a truck', van: 'a van', bus: 'a vehicle', bicycle: 'a bicycle', minibike: 'a vehicle',
  boat: 'a boat', airplane: 'the background', animal: 'an animal',
  sofa: 'furniture', chair: 'furniture', armchair: 'furniture', table: 'furniture', bed: 'furniture', cushion: 'furniture', lamp: 'a lamp',
  plaything: 'toys', basket: 'furniture', 'swivel chair': 'furniture', bench: 'furniture', rug: 'a rug', curtain: 'curtains',
  television: 'a TV', 'television receiver': 'a TV', screen: 'a screen', painting: 'a picture', picture: 'a picture', mirror: 'a mirror',
};

export const blockedName = (label: string) => BLOCKED[label];

export function detectScene(share: Record<string, number>): Scene {
  const g = (...k: string[]) => k.reduce((s, x) => s + (share[x] ?? 0), 0);
  const outdoors = g('sky', 'tree', 'grass', 'sea', 'water', 'mountain') > 0.05;
  const building = g('house', 'building', 'wall', 'skyscraper');
  const deck = g('railing', 'bannister', 'pier', 'floor', 'sidewalk');
  if (!outdoors && g('ceiling', 'floor', 'wall', 'cabinet') > 0.3) return 'room';
  if (outdoors && deck > 0.1 && deck >= building * 0.6) return 'deck';
  if (building > 0.12) return outdoors ? 'house' : 'room';
  if (deck > 0.1) return 'deck';
  return 'unknown';
}

export const SCENE_TEXT: Record<Scene, string> = {
  house: 'We see a house. Tap the siding, trim, shutters, windows or door you want to change.',
  deck: 'We see a deck. Tap the deck boards, railings or posts you want to change.',
  room: 'We see a room. Tap a wall, the ceiling, trim or cabinets.',
  unknown: 'Tap the surface you want to change.',
};

export const CATEGORIES: Record<Scene, string[]> = {
  house: ['Siding', 'Trim', 'Shutters', 'Windows', 'Doors', 'Other'],
  deck: ['Deck floor', 'Railings', 'Posts', 'Trim', 'Other'],
  room: ['Walls', 'Ceiling', 'Trim', 'Doors', 'Cabinets', 'Other'],
  unknown: ['Siding', 'Walls', 'Trim', 'Doors', 'Deck', 'Other'],
};

/** A first guess at what a fresh selection is. The visitor can change it with one tap. */
export function guessCategory(scene: Scene, label: string | null, sel: { share: number; meanLum: number; chroma: number; pieces: number }): string {
  // A big stretch of a deck photo is the floor, whatever the model called the spot.
  if (scene === 'deck' && sel.share > 0.1 && label !== 'windowpane' && label !== 'door') return 'Deck floor';
  if (label === 'door' || label === 'double door' || label === 'screen door') return 'Doors';
  if (label === 'windowpane' || label === 'window') return 'Windows';
  if (label === 'cabinet' || label === 'kitchen island') return scene === 'room' ? 'Cabinets' : 'Other';
  if (label === 'ceiling') return 'Ceiling';
  if (label === 'railing' || label === 'bannister' || label === 'fence') return scene === 'deck' ? 'Railings' : 'Trim';
  if (label === 'column' || label === 'pole' || label === 'post') return scene === 'deck' ? 'Posts' : 'Trim';
  if (scene === 'deck' && (label === 'floor' || label === 'sidewalk' || label === 'pier' || label === 'sea' || label === 'water' || label === 'stairs')) return 'Deck floor';
  const light = sel.meanLum > 175 && sel.chroma < 18;
  const dark = sel.meanLum < 70;
  if (scene === 'room') return light && sel.pieces >= 4 ? 'Trim' : sel.share > 0.1 ? 'Walls' : light ? 'Trim' : 'Other';
  if (scene === 'deck') return sel.share > 0.08 ? 'Deck floor' : light ? 'Railings' : 'Other';
  // Shares are of the whole photo. Shutters: several dark pieces. Trim: many light pieces. Siding:
  // one big stretch. A single smaller dark or coloured piece on a house is usually the door.
  if (dark && sel.pieces >= 3 && sel.share < 0.12) return 'Shutters';
  if (light && (sel.pieces >= 4 || sel.share < 0.15)) return 'Trim';
  if (sel.share > 0.06) return 'Siding';
  if (light) return 'Trim';
  if (sel.pieces >= 3) return 'Windows';
  if (sel.pieces <= 2 && sel.share < 0.03) return 'Doors';
  return 'Other';
}

/**
 * Kinds of surface. A tap only spreads to pixels of the same kind, so a tap on the ceiling can't
 * leak onto a white floor, and a tap on a white railing can't take the pale deck boards with it.
 * Outdoors, everything on a building counts as one kind (the model labels shutters and trim as
 * "house" anyway); indoors, walls, ceiling, floor and cabinets are kept apart.
 */
const KINDS_OUT: Record<string, number> = {};
const KINDS_IN: Record<string, number> = {};
const put = (map: Record<string, number>, k: number, labels: string[]) => labels.forEach((l) => { map[l] = k; });
const BUILDING = ['house', 'building', 'wall', 'skyscraper', 'hovel', 'tower', 'awning', 'canopy', 'door', 'double door', 'screen door', 'windowpane', 'blind', 'signboard', 'base'];
const RAILS = ['railing', 'bannister', 'fence', 'column', 'pole'];
const DECK = ['floor', 'sidewalk', 'pier', 'sea', 'water', 'lake', 'river', 'stairs', 'step', 'stairway', 'bridge', 'grandstand'];
// Outdoors the model often labels deck boards near a railing as "railing", so the two are one kind.
put(KINDS_OUT, 1, BUILDING); put(KINDS_OUT, 2, RAILS); put(KINDS_OUT, 2, DECK);
put(KINDS_IN, 1, ['wall', 'column']); put(KINDS_IN, 4, ['ceiling']); put(KINDS_IN, 3, ['floor', 'stairs', 'step', 'stairway']);
put(KINDS_IN, 5, ['cabinet', 'wardrobe', 'chest of drawers', 'counter', 'kitchen island', 'bookcase', 'shelf', 'buffet']);
put(KINDS_IN, 6, ['door', 'double door', 'screen door', 'windowpane', 'blind']); put(KINDS_IN, 2, RAILS);
/** 0 = no particular kind (spreads freely). */
export const kindOf = (scene: Scene, label: string) => (scene === 'room' ? KINDS_IN : KINDS_OUT)[label] ?? 0;

/** Water labels: blocked where the water is actually blue, since this model also calls some decks "sea". */
export const WATER = new Set(['sea', 'water', 'lake', 'river', 'swimming pool']);
