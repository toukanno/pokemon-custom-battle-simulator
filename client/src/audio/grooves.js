// What the band does under a melody. A pattern has a character for each of the
// sixteen steps of a bar: `X` loud, `x` normal, `o` quiet. A list of patterns
// takes turns, bar by bar.

export const DRUMS = {
  none: {},
  rock: { kick: ['X..x..x.X.x...x.', 'X..x..x...x..xx.'], snare: '....X..o....X..o', hat: 'x.o.x.o.x.o.x.o.' },
  drive: { kick: ['X..x..X...x..x..', 'X..x..X.x.x..x.x'], snare: '....X.o.....X..o', hat: 'x.x.x.x.x.x.x.x.', open: '..............o.' },
  chorus: { kick: ['X...x.x.X..x..x.', 'X...x.x.X.x...xx'], snare: '....X.......X..o', open: 'x...x...x...x...', ride: '..x...x...x...x.' },
  gallop: { kick: 'X.xxX.xxX.xxX.xx', snare: '....X.......X...', ride: 'x...x...x...x...', hat: '..o...o...o...o.' },
  double: { kick: ['XxxxXxxxXxxxXxxx', 'XxxxXxxxXxxxX.x.'], snare: '....X.......X...', open: 'x...x...x...x...' },
  fast: { kick: 'X..x..X.X..x..X.', snare: '..X...X...X...X.', open: 'x...x...x...x...' },
  half: { kick: ['X.....x...x.....', 'X.....x..x....x.'], snare: '........X.......', hat: 'x...x...x...x.o.' },
  drop: { kick: ['X.....x..x......', 'X..x......x..x..'], snare: '........X......o', clap: '........X.......', hat: ['x.o.x.o.x.o.xoxo', 'x.o.x.oox.o.x.o.'] },
  breaks: { kick: ['X.........X.....', 'X..x......X..x..'], snare: ['....X..o.o..X...', '....X..o.o..X.o.'], hat: 'x.x.x.x.x.x.x.x.', shaker: 'oxoxoxoxoxoxoxox' },
  house: { kick: 'X...X...X...X...', clap: '....X.......X...', open: '..x...x...x...x.', shaker: 'x.oxx.oxx.oxx.ox' },
  pulse: { kick: 'X...X...X...X...', hat: '..o...o...o...o.' },
  heart: { kick: 'X..x....X..x....', shaker: 'o.o.o.o.o.o.o.o.' },
  taiko: { taiko: ['X..x..x.X..x..xx', 'X..x..x.X.xx.xxx'], rim: '....x..x....x...', shaker: 'x.oxx.oxx.oxx.ox' },
  hunt: { kick: ['X..x..x.X.x...x.', 'X..x..x.X..x.xx.'], snare: '....X.......X..o', taiko: ['x.....x.....x...', 'x.....x...x.x.xx'], hat: 'x.x.x.x.x.x.x.x.' },
  march: { kick: 'X...x...X...x.x.', snare: ['X.ooX.o.X.ooXoxx', 'X.ooX.o.xoxoXxxx'], taiko: 'X.......X.....x.', ride: 'x...x...x...x...' },
  water: { kick: 'X.........x.....', rim: ['....x..x....o..x', '..x....x....x...'], shaker: '..o...o...o...o.' },
  strut: { kick: ['X..x..x...X.....', 'X..x..x...X..x..'], snare: '....X..o.o..X...', clap: '....x.......x...', hat: 'x.oxx.oxx.oxx.ox' },
  clock: { kick: ['X.......x..x....', 'X.....x...x.....'], clap: '............x...', hat: 'x.o.x.o.x.o.x.oo', rim: '...x......x.....' },
  crush: { kick: ['X.xX.xXx....X.xX', 'X.xX.xXx..x.X.X.'], snare: '........X.......', open: 'x...x...x...x...', taiko: '........x.......' },
  prowl: { kick: ['X..X......X..X..', 'X..X..x...X.x...'], snare: '....X..o.o..X..o', clap: '....X.......X...', hat: 'x.x.xoxox.x.xoxo', rim: '..x.....x.x...x.' },
  race: { kick: 'X...X...X...X...', snare: '....x.......x..o', clap: '....X.......X...', open: '..X...X...X...X.', hat: 'xo.oxo.oxo.oxo.o' },
  swing: { kick: ['X...x..xX...x...', 'X...x..xX..xx.x.'], snare: ['..X...X..oX...X.', '..X..oX...X..oXo'], ride: 'X.xxx.xxX.xxx.xx' },
  brushes: { kick: 'o...o...o...o...', rim: ['..x...x...x...x.', '..x...x..xx...xx'], ride: 'x.xox.xox.xox.xo' },
  skank: { kick: ['X.......X.x.....', 'X.....x.X.x...x.'], snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', open: '..............x.' },
  parade: { kick: 'X.....x.x.......', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.' },
};

const every = (gap, at) => Object.fromEntries(Array.from({ length: 16 / gap }, (_, index) => [index * gap, at(index)]));

export const BASS = {
  // step: [semitones above the root, length]
  walk: { 0: [0, 5], 6: [7, 2], 8: [12, 4], 12: [7, 3] },
  pulse: { 0: [0, 2], 3: [0, 1], 8: [0, 2], 11: [7, 1], 14: [0, 1] },
  drive: { 0: [0, 2], 2: [0, 1], 3: [12, 2], 6: [0, 2], 8: [0, 2], 10: [7, 1], 11: [12, 2], 14: [7, 2] },
  eighths: every(2, (index) => [index === 7 ? 7 : 0, 2]),
  rush: every(1, (index) => [index % 8 === 6 ? 12 : 0, 1]),
  hold: { 0: [0, 15] },
  gallop: { 0: [0, 2], 2: [0, 1], 3: [0, 1], 4: [0, 2], 6: [0, 1], 7: [0, 1], 8: [0, 2], 10: [0, 1], 11: [0, 1], 12: [12, 2], 14: [7, 2] },
  octave: every(2, (index) => [index % 2 ? 12 : 0, 2]),
  break: { 0: [0, 3], 3: [0, 3], 6: [12, 1], 7: [0, 3], 10: [0, 4], 14: [7, 2] },
  growl: { 0: [0, 6], 6: [0, 2], 9: [0, 3], 12: [0, 4] },
  race: every(1, (index) => (index % 4 < 2 ? null : [index % 4 === 2 ? 0 : 12, 1])),
  // A line of digits walks over the notes of the chord, like the shapes below.
  walking: ['0.1.2.3.4.3.2.1.', '0.2.1.2.4.2.1.2.'],
  skip: ['0.2.1.2.3.2.1.2.', '0.1.2.3.4.3.2.3.'],
};

// For each step the number of a note of the chord, counted upwards from its root.
export const SHAPES = {
  slow: '0...2...1...2...',
  tick: '0.2.1.2.3.5.4.5.',
  fast: '0212354502123545',
  wave: '0123454321234543',
  three: '024024024024' + '0245',
  climb: '0.12.34.5.43.21.',
  engine: '0.00.30.00.30.32',
  drops: '5.....3...4.....',
};

/** The end of a part: what the drums do instead of their pattern, by step. */
export const FILLS = {
  toms: { 8: [['snare', 0.8]], 10: [['snare', 0.7]], 11: [['snare', 0.6]], 12: [['tom', 1, 1.35], ['kick', 0.8]], 13: [['tom', 0.8, 1.15]], 14: [['tom', 1, 0.95], ['kick', 0.8]], 15: [['tom', 1, 0.75]] },
  roll: Object.fromEntries([8, 9, 10, 11, 12, 13, 14, 15].map((step, index) => [step, [['snare', 0.35 + index * 0.09], ...(index % 2 ? [] : [['kick', 0.8]])]])),
  stop: { 8: [['snare', 1], ['kick', 1]], 10: [['snare', 0.9], ['kick', 1]], 11: [['snare', 1], ['kick', 1]] },
};
