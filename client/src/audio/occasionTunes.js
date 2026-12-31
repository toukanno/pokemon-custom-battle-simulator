import { bars, compose } from './score.js';

// The tunes of the special occasions, all written for this app. Each has a
// groove that none of the places has.

const LIFT = { quiet: 0.5, rise: 2, build: 2, fill: 'stop' };

/** バケモノ解禁戦: slow and very heavy, with a crowd that chants from below. */
const cage = compose({
  level: 1, tempo: 98, voice: 'chant', bass: 'riff', guitar: ['0m.0m.0m1..m0m.0', '0m.0m.0m6..m5.1.'], pad: 'choir', drums: 'crush',
  parts: {
    riff: bars(`
      F#m | r.16
      F#m | r.16
      F#m | r.16
      F#m | r.8 c#5.2 e5.2 f#5.4`),
    a: bars(`
      F#m | f#5.6 g5.2 f#5.4 c#5.4
      F#m | e5.6 d5.2 c#5.8
      G   | d5.4 g5.4 b5.4 a5.2 g5.2
      F#m | a5.6 g5.2 f#5.8
      F#m | f#5.6 g5.2 a5.4 c#6.4
      D   | d6.6 c#6.2 a5.4 f#5.4
      C   | g5.6 e5.2 c6.4 b5.4
      C#  | g#5.4 c#6.4 f5.4 g#5.4`),
    b: bars(`
      F#m | c#6.3 c#6.1 b5.2 c#6.2 f#6.6 e6.2
      G   | d6.3 d6.1 c#6.2 d6.2 g6.6 f#6.2
      A   | e6.4 c#6.2 a5.2 e6.4 a6.4
      C#  | g#6.6 f6.2 c#6.8
      D   | f#6.3 f#6.1 e6.2 d6.2 a5.4 d6.4
      E   | g#6.6 f#6.2 e6.4 b5.4
      G   | g6.4 f#6.2 d6.2 b5.4 d6.4
      C#  | f6.4 g#6.4 c#6.6 r.2`),
    c: bars(`
      D   | a5.12 f#5.4
      C#  | g#5.12 f5.4
      Bm  | f#5.6 b5.2 d6.8
      F#m | c#6.6 a5.2 f#5.8
      G   | b5.6 d6.2 g6.8
      D   | f#6.6 d6.2 a5.8
      C#  | f5.4 g#5.4 c#6.4 f6.4
      C#  | g#6.8 f6.4 c#6.4`),
  },
  form: [
    ['riff', { boom: true, drums: 'taiko', sweep: [300, 16000], guitar: ['0..............m', '1..............m', '0..............m', '6.......5...1...'], rise: 2, fill: 'stop' }],
    ['a', { boom: true, again: true, quiet: 0.78 }],
    ['b', { quiet: 0.92, voice: 'brass', harmony: true, boom: true, guitar: ['X..X..X.X..X..X.', 'X..X..X.X..X.X.X'], bass: 'eighths', arpeggio: ['bow', 'fast'], fill: 'roll' }],
    ['riff', { boom: true, drums: 'crush', stab: ['brass', ['x..x....x.......', 'x..x....X...x...']], calm: true }],
    ['c', { voice: 'bell', drums: 'heart', guitar: null, bass: 'hold', bassVoice: 'growl', arpeggio: ['bell', 'drops'], ...LIFT }],
    ['b', { voice: 'solo', harmony: true, boom: true, guitar: ['X..X..X.X..X..X.', 'X..X..X.X..X.X.X'], bass: 'eighths', arpeggio: ['bow', 'fast'], stab: ['brass', 'X.......x.......'], fill: 'stop', rise: 1 }],
  ],
});

/** The second half of 捕食モード: something with teeth goes round in the dark. */
const prowl = compose({
  level: 1, tempo: 122, voice: 'pluck', bass: 'riff', bassVoice: 'growl', guitar: ['0..0..3...0.6.5.', '0..0..3...0.b.a.'], drums: 'prowl',
  parts: {
    a: bars(`
      G#m | g#5.2 r.2 b5.2 r.1 a#5.1 g#5.4 r.4
      G#m | g#5.2 r.2 d6.2 r.1 c#6.1 b5.4 g#5.4
      G#m | g#5.2 r.2 b5.2 r.1 c#6.1 d#6.4 r.4
      E   | e6.3 d#6.3 b5.2 g#5.8
      C#m | c#6.2 r.2 e6.2 r.1 d#6.1 c#6.4 r.4
      G#m | b5.2 r.2 d#6.2 r.1 c#6.1 b5.4 g#5.4
      A   | e6.3 c#6.3 a5.2 c#6.4 e6.4
      D#  | d#6.3 a#5.3 g5.2 d#6.8`),
    b: bars(`
      E   | b5.4 e6.4 g#6.6 f#6.2
      F#  | f#6.6 e6.2 c#6.4 a#5.4
      G#m | d#6.3 b5.3 g#5.2 d#6.4 g#6.4
      B   | f#6.6 d#6.2 b5.8
      E   | b5.4 e6.4 g#6.4 b6.4
      F#  | a#6.6 g#6.2 f#6.4 c#6.4
      C#m | e6.3 g#6.3 e6.2 c#6.4 e6.4
      D#  | d#6.4 g6.4 a#6.6 r.2`),
    c: bars(`
      G#m | d#6.12 b5.4
      A   | e6.12 c#6.4
      G#m | d#6.6 c#6.2 b5.8
      A   | c#6.4 e6.4 a6.8
      F#  | a#5.4 c#6.4 f#6.8
      E   | g#6.6 f#6.2 e6.8
      D#  | d#6.2 a#5.2 g5.2 a#5.2 d#6.2 g6.2 a#6.4
      D#  | g6.4 d#6.4 a#5.4 d#6.4`),
  },
  form: [
    ['a', { only: 4, silent: true, boom: true, guitar: null, bass: 'growl', drums: 'heart', sweep: [250, 15000], calm: true, rise: 2 }],
    ['a', { boom: true, again: true, quiet: 0.8, guitar: null, bass: 'growl', arpeggio: ['pluck', 'engine'] }],
    ['a', { voice: 'synth', harmony: true, quiet: 0.92, stab: ['synth', '......x.......x.'] }],
    ['b', { voice: 'lead', harmony: true, boom: true, bass: 'eighths', guitar: ['X.....X...X..X..', 'X.....X...X.x.x.'], arpeggio: ['pluck', 'fast'], pad: 'warm', fill: 'roll' }],
    ['c', { voice: 'flute', drums: 'water', bass: 'hold', guitar: null, pad: 'choir', arpeggio: ['pluck', 'three'], ...LIFT, rise: 4 }],
    ['a', { voice: 'solo', boom: true, stab: ['brass', 'X.....x.......x.'] }],
    ['b', { voice: 'solo', harmony: true, up: 1, boom: true, bass: 'eighths', guitar: ['X.....X...X..X..', 'X.....X...X.x.x.'], arpeggio: ['pluck', 'fast'], pad: 'warm', stab: ['synth', 'X.....x...X.....'], fill: 'stop' }],
  ],
});

/** A match from a 挑戦状リンク: flat out down a night road, with the beat on every step. */
const letter = compose({
  level: 1, tempo: 156, voice: 'lead', bass: 'race', bassVoice: 'synth', arpeggio: ['pluck', 'fast'], pad: 'strings', drums: 'race',
  parts: {
    d: bars(`
      A   | e6.2 c#6.1 e6.1 r.1 c#6.1 e6.2 a6.3 g#6.3 e6.2
      B   | f#6.2 d#6.1 f#6.1 r.1 d#6.1 f#6.2 b6.3 a6.3 f#6.2
      C#m | g#6.2 e6.1 g#6.1 r.1 e6.1 c#6.2 g#5.2 c#6.2 e6.4
      G#  | d#6.3 c6.3 g#5.2 c6.2 d#6.2 g#6.4`),
    a: bars(`
      C#m | c#6.4 g#5.2 c#6.4 d#6.2 e6.4
      A   | e6.3 d#6.3 c#6.2 a5.4 c#6.4
      B   | d#6.4 b5.2 d#6.4 e6.2 f#6.4
      G#m | d#6.6 b5.2 g#5.8
      C#m | c#6.4 g#5.2 c#6.4 e6.2 g#6.4
      A   | a6.3 g#6.3 e6.2 c#6.4 e6.4
      F#m | f#6.3 e6.3 c#6.2 a5.4 c#6.4
      G#  | c6.4 d#6.4 g#5.6 r.2`),
    b: bars(`
      F#m | a5.6 c#6.2 f#6.8
      B   | b5.6 d#6.2 f#6.8
      E   | g#6.6 f#6.2 e6.4 b5.4
      A   | c#6.6 e6.2 a6.8
      F#m | f#6.4 a6.4 g#6.4 f#6.4
      C#m | e6.6 d#6.2 c#6.8
      G#  | d#6.2 c6.2 g#5.2 c6.2 d#6.2 c6.2 d#6.2 g#6.2
      G#  | g#6.4 f#6.4 d#6.4 c6.4`),
    c: bars(`
      C#m | g#6.6 e6.2 c#6.4 g#6.4
      A   | a6.3 g#6.3 e6.2 c#6.4 e6.4
      E   | b5.4 e6.4 g#6.6 f#6.2
      B   | f#6.6 d#6.2 b5.4 d#6.4
      C#m | e6.3 g#6.3 c#6.2 e6.4 g#6.4
      A   | a6.6 g#6.2 e6.8
      F#m | f#6.3 a6.3 f#6.2 c#6.4 f#6.4
      G#  | g#6.4 d#6.4 c6.4 g#5.4`),
  },
  form: [
    ['d', { voice: 'synth', drums: 'pulse', bass: 'hold', sweep: [500, 16000], calm: true, rise: 2, build: 1 }],
    ['d', { voice: 'synth', boom: true, again: true, stab: ['brass', 'X.....x.........'], fill: 'roll' }],
    ['a', { quiet: 0.82 }], ['a', { harmony: true, quiet: 0.9, stab: ['synth', '..x...x...x..x..'], rise: 1 }],
    ['b', { voice: 'strings', drums: 'pulse', bass: 'hold', arpeggio: ['bell', 'climb'], ...LIFT }],
    ['c', { voice: 'synth', harmony: true, boom: true, guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], stab: ['brass', '......x.......X.'] }],
    ['d', { voice: 'solo', boom: true, guitar: 'x..x..x.x..x..x.', fill: 'stop', rise: 1 }],
    ['c', { voice: 'solo', harmony: true, up: 2, boom: true, guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], stab: ['brass', 'X.....x...X.....'], fill: 'stop' }],
  ],
});

/** 今日の一戦: a big band that swings, and takes whatever the day deals. A bar here is two of theirs. */
const luck = compose({
  level: 1, tempo: 106, swing: 0.32, voice: 'brass', bass: 'walking', drums: 'swing',
  parts: {
    a: bars(`
      Bbm7 | bb5.2 db6.1 bb5.2 ab5.1 f5.2 r.2 ab5.1 bb5.3 r.2
      Bbm7 | r.2 f5.1 ab5.1 bb5.2 db6.1 eb6.3 db6.2 bb5.4
      Eb7  | eb6.2 g6.1 eb6.2 db6.1 bb5.2 r.2 db6.1 eb6.3 r.2
      Bbm7 | r.2 db6.1 eb6.1 f6.2 eb6.1 db6.3 bb5.6
      Gb7  | gb6.3 e6.1 db6.2 bb5.2 gb5.4 bb5.4
      F7   | a5.1 c6.2 eb6.1 f6.4 r.1 eb6.1 c6.2 a5.4
      Bbm7 | bb5.2 db6.1 f6.3 ab6.2 f6.2 db6.2 bb5.4
      F7   | c6.2 a5.1 f5.3 r.2 a5.2 c6.2 eb6.4`),
    b: bars(`
      Ebm7   | gb6.3 f6.1 eb6.4 r.1 bb5.1 db6.2 eb6.4
      Ab7    | eb6.3 c6.1 ab5.4 r.1 ab5.1 c6.2 eb6.4
      Dbmaj7 | f6.3 eb6.1 db6.2 c6.2 ab5.4 db6.4
      Gbmaj7 | bb5.1 db6.2 f6.5 db6.2 bb5.2 f6.4
      Ebm7   | gb6.3 f6.1 eb6.2 gb6.2 bb6.8
      F7     | a6.3 f6.1 eb6.2 c6.2 a5.4 c6.4
      Bbm7   | db6.1 f6.2 bb6.5 ab6.2 f6.2 db6.4
      F7     | eb6.2 c6.1 a5.3 f5.2 a5.2 c6.2 eb6.4`),
    c: bars(`
      Bbm7 | r.3 f6.1 eb6.2 db6.2 r.3 bb5.1 db6.4
      Gb7  | r.3 e6.1 db6.2 bb5.2 r.8
      Ebm7 | r.3 gb6.1 f6.2 eb6.2 r.3 db6.1 eb6.4
      F7   | r.3 eb6.1 c6.2 a5.2 c6.8
      Bbm7 | f6.6 ab6.2 f6.4 db6.4
      Gb7  | e6.6 db6.2 bb5.8
      Ebm7 | gb5.1 bb5.1 db6.1 eb6.1 gb6.4 f6.4 eb6.4
      F7   | a5.1 c6.1 eb6.1 f6.1 a6.4 f6.6 r.2`),
    d: bars(`
      Bbm7 | bb5.1 c6.1 db6.1 f6.1 eb6.1 db6.1 bb5.1 ab5.1 bb5.2 db6.1 f6.3 r.2
      Bbm7 | ab6.2 f6.1 ab6.2 f6.1 eb6.1 db6.1 bb5.4 r.4
      Eb7  | eb6.1 f6.1 g6.1 bb6.1 ab6.1 g6.1 eb6.1 db6.1 eb6.2 g6.1 bb6.3 r.2
      Eb7  | db6.2 bb5.1 db6.2 eb6.1 g6.2 db6.4 r.4
      Gb7  | gb6.2 e6.1 db6.2 bb5.1 db6.2 e6.4 gb6.4
      F7   | f6.2 eb6.1 c6.2 a5.1 c6.2 eb6.4 f6.4
      Bbm7 | bb6.3 ab6.1 f6.2 eb6.2 db6.2 bb5.2 ab5.4
      F7   | c6.1 eb6.1 f6.1 a6.1 f6.4 r.8`),
  },
  form: [
    ['c', { only: 4, silent: true, drums: 'brushes', quiet: 0.8, calm: true, stab: ['brass', ['................', '................', '................', 'x..x..x.X.......']] }],
    ['a', { boom: true, again: true, quiet: 0.78 }], ['a', { harmony: true, quiet: 0.84, stab: ['organ', '...x..x....x..x.'], rise: 1 }],
    ['b', { harmony: true, quiet: 0.86, boom: true, stab: ['organ', 'X..x....X..x..x.'], guitar: '..x...x...x...x.', fill: 'roll' }],
    ['d', { voice: 'organ', drums: 'swing', stab: ['brass', ['............x..x', '........x..x....']], quiet: 0.9 }],
    ['c', { voice: 'bell', drums: 'brushes', quiet: 0.7, calm: true, rise: 1 }],
    ['d', { voice: 'solo', boom: true, stab: ['brass', ['X..x........x..x', '........x..x....']], guitar: '..x...x...x...x.', fill: 'stop' }],
    ['b', { harmony: true, quiet: 0.92, up: 2, boom: true, stab: ['organ', 'X..x....X..x..x.'], guitar: 'X..x..x.X..x..x.', fill: 'stop' }],
  ],
});

/** 勝ち抜きチャレンジ after five wins: the only one in a major key, and it jumps on every offbeat. */
const streak = compose({
  level: 1, tempo: 178, voice: 'organ', bass: 'skip', guitar: '..x...x...x...x.', stab: ['organ', '..x...x...x...x.'], drums: 'skank',
  parts: {
    d: bars(`
      A | a5.2 a5.1 c#6.1 e6.2 c#6.2 e6.2 f#6.2 e6.4
      G | b5.2 b5.1 d6.1 g6.2 d6.2 e6.2 d6.2 b5.4
      D | a5.2 a5.1 d6.1 f#6.2 d6.2 f#6.2 g6.2 f#6.4
      E | g#6.3 f#6.3 e6.2 b5.4 e6.4`),
    a: bars(`
      A   | a5.2 c#6.2 e6.4 r.2 e6.2 f#6.2 e6.2
      D   | f#6.3 e6.3 d6.2 a5.6 r.2
      A   | a5.2 c#6.2 e6.4 r.2 a6.2 g#6.2 e6.2
      E   | f#6.3 e6.3 b5.2 g#5.6 r.2
      F#m | f#5.2 a5.2 c#6.4 r.2 c#6.2 e6.2 c#6.2
      D   | d6.3 c#6.3 a5.2 f#5.4 a5.4
      G   | b5.3 d6.3 g6.2 f#6.2 d6.2 b5.4
      E   | e6.4 b5.2 e6.2 g#6.6 r.2`),
    b: bars(`
      D   | f#6.4 f#6.2 e6.2 d6.4 a5.4
      A   | e6.4 e6.2 c#6.2 a5.8
      E   | b5.4 e6.4 g#6.4 f#6.2 e6.2
      F#m | c#6.3 e6.3 f#6.2 a6.6 r.2
      D   | a6.4 a6.2 f#6.2 d6.4 f#6.4
      A   | e6.6 f#6.2 e6.4 c#6.4
      Bm  | d6.3 f#6.3 b5.2 d6.4 f#6.4
      E   | e6.4 b5.4 g#6.6 r.2`),
    c: bars(`
      F#m | c#6.12 a5.4
      D   | a5.6 d6.2 f#6.8
      A   | e6.12 c#6.4
      E   | b5.6 e6.2 g#6.8
      F#m | a6.6 g#6.2 f#6.8
      D   | f#6.6 e6.2 d6.8
      Bm  | d6.4 f#6.4 b6.8
      E   | g#6.2 e6.2 b5.2 e6.2 g#6.2 b6.2 e6.4`),
  },
  form: [
    ['d', { voice: 'brass', boom: true, fill: 'roll' }], ['d', { voice: 'brass', harmony: true, boom: true, again: true, fill: 'stop' }],
    ['a', { quiet: 0.85 }], ['a', { voice: 'lead', harmony: true, quiet: 0.92, rise: 1 }],
    ['b', { voice: 'brass', harmony: true, boom: true, drums: 'fast', bass: 'eighths', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], pad: 'warm', fill: 'roll' }],
    ['d', { voice: 'brass', harmony: true, fill: 'stop' }],
    ['c', { voice: 'strings', drums: 'half', bass: 'hold', guitar: 'X...............', stab: null, pad: 'warm', arpeggio: ['bell', 'climb'], ...LIFT }],
    ['b', { voice: 'solo', harmony: true, boom: true, drums: 'fast', bass: 'eighths', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], pad: 'warm' }],
    ['b', { voice: 'brass', harmony: true, up: 2, boom: true, drums: 'chorus', pad: 'warm', arpeggio: ['pluck', 'fast'], fill: 'stop' }],
  ],
});

export const OCCASION_TUNES = { cage, prowl, letter, luck, streak };
