// Popular Sherwin-Williams colours for the "See it in a new color" tool (owner's choice:
// Sherwin-Williams only, 2026-12-09). Names and numbers let a customer ask for the exact paint;
// the hex values are APPROXIMATE screen colours (screens and lighting change how paint looks), so
// the tool tells people to check a physical colour chip before deciding.
// Sherwin-Williams and its colour names are trademarks of The Sherwin-Williams Company; Paragon is
// not affiliated with or endorsed by Sherwin-Williams.

export type SwColor = { code: string; name: string; hex: string; family: SwFamily };
export type SwFamily = 'Whites' | 'Grays & greiges' | 'Blues & greens' | 'Darks' | 'Warm & classic';
export const SW_FAMILIES: SwFamily[] = ['Whites', 'Grays & greiges', 'Blues & greens', 'Darks', 'Warm & classic'];

const c = (code: string, name: string, hex: string, family: SwFamily): SwColor => ({ code: `SW ${code}`, name, hex, family });

export const swColors: SwColor[] = [
  // Whites
  c('7006', 'Extra White', '#EEEFEA', 'Whites'),
  c('7005', 'Pure White', '#EDECE6', 'Whites'),
  c('7008', 'Alabaster', '#EDEAE0', 'Whites'),
  c('7004', 'Snowbound', '#EDEAE5', 'Whites'),
  c('7757', 'High Reflective White', '#F7F7F1', 'Whites'),
  c('7012', 'Creamy', '#EFE8DB', 'Whites'),
  c('6385', 'Dover White', '#F0EADC', 'Whites'),
  c('7566', 'Westhighland White', '#F3EEE3', 'Whites'),
  c('7551', 'Greek Villa', '#F0ECE2', 'Whites'),
  c('7063', 'Nebulous White', '#DFDFDA', 'Whites'),
  c('6203', 'Spare White', '#E4E4DD', 'Whites'),
  c('6119', 'Antique White', '#E8DCC6', 'Whites'),

  // Grays & greiges
  c('7029', 'Agreeable Gray', '#D1CBC1', 'Grays & greiges'),
  c('7015', 'Repose Gray', '#CCC9C0', 'Grays & greiges'),
  c('7036', 'Accessible Beige', '#D1C7B8', 'Grays & greiges'),
  c('7043', 'Worldly Gray', '#CEC8BC', 'Grays & greiges'),
  c('7016', 'Mindful Gray', '#BCB7AD', 'Grays & greiges'),
  c('7044', 'Amazing Gray', '#BEB5A9', 'Grays & greiges'),
  c('7017', 'Dorian Gray', '#ACA79E', 'Grays & greiges'),
  c('7018', 'Dovetail', '#908A83', 'Grays & greiges'),
  c('7019', 'Gauntlet Gray', '#78736E', 'Grays & greiges'),
  c('7647', 'Crushed Ice', '#D6D3CC', 'Grays & greiges'),
  c('7641', 'Colonnade Gray', '#C6C0B6', 'Grays & greiges'),
  c('7023', 'Requisite Gray', '#B9B2A9', 'Grays & greiges'),
  c('7064', 'Passive', '#CBCCC9', 'Grays & greiges'),
  c('7066', 'Gray Matters', '#A7A8A2', 'Grays & greiges'),
  c('7067', 'Cityscape', '#7F817E', 'Grays & greiges'),
  c('7672', 'Knitting Needles', '#C3C1BC', 'Grays & greiges'),
  c('7506', 'Loggia', '#C4B7A5', 'Grays & greiges'),
  c('6106', 'Kilim Beige', '#D7C5AE', 'Grays & greiges'),
  c('6141', 'Softer Tan', '#DACAB2', 'Grays & greiges'),
  c('6150', 'Universal Khaki', '#B8A992', 'Grays & greiges'),

  // Blues & greens
  c('6204', 'Sea Salt', '#CDD2CA', 'Blues & greens'),
  c('6239', 'Upward', '#BFC9D0', 'Blues & greens'),
  c('9139', 'Debonair', '#90A0A6', 'Blues & greens'),
  c('6207', 'Retreat', '#7A8076', 'Blues & greens'),
  c('9130', 'Evergreen Fog', '#95978A', 'Blues & greens'),
  c('6178', 'Clary Sage', '#ACAD97', 'Blues & greens'),
  c('6187', 'Rosemary', '#64695E', 'Blues & greens'),
  c('2848', 'Roycroft Pewter', '#616564', 'Blues & greens'),
  c('7071', 'Gray Screen', '#C6CAC4', 'Blues & greens'),
  c('6252', 'Ice Cube', '#E3E4E1', 'Blues & greens'),
  c('6244', 'Naval', '#2F3D4C', 'Blues & greens'),
  c('2739', 'Charcoal Blue', '#3D4450', 'Blues & greens'),

  // Darks
  c('6258', 'Tricorn Black', '#2F2F30', 'Darks'),
  c('7069', 'Iron Ore', '#434341', 'Darks'),
  c('7674', 'Peppercorn', '#585858', 'Darks'),
  c('7076', 'Cyberspace', '#44484D', 'Darks'),
  c('7048', 'Urbane Bronze', '#54504A', 'Darks'),
  c('6990', 'Caviar', '#313033', 'Darks'),
  c('9154', 'Perle Noir', '#4F4D51', 'Darks'),

  // Warm & classic (doors, shutters, barns, accents)
  c('2802', 'Rookwood Red', '#622F2D', 'Warm & classic'),
  c('2803', 'Rookwood Terra Cotta', '#975840', 'Warm & classic'),
  c('7587', 'Antique Red', '#9F4442', 'Warm & classic'),
  c('6871', 'Positive Red', '#AD2C34', 'Warm & classic'),
  c('2853', 'New Colonial Yellow', '#D9AD7F', 'Warm & classic'),
  c('6142', 'Macadamia', '#CCB79B', 'Warm & classic'),
  c('7507', 'Stone Lion', '#B3A491', 'Warm & classic'),
];

export const colorLabel = (col: SwColor) => `${col.code} ${col.name}`;
