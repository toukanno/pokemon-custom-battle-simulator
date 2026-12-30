import { BATTLE_TUNES } from './battleTunes.js';
import { bars, compose } from './score.js';

// The music, written for this app. A track is a list of bars, see score.js.
// Bass, arpeggio and pad are made from the chord of a bar, and drums from the
// patterns. A bar can bring its own sound along, which goes before the track's.

const CALM_DRUMS = { kick: 'x.........x.....', snare: '........x.......', hat: 'x...x...x...x.x.' };
const DRIVE_DRUMS = { kick: 'x..x..x...x..x..', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' };
const RUSH_DRUMS = { kick: 'x...x...x...x...', snare: '....x..x....x.x.', hat: 'xxxxxxxxxxxxxxxx' };

/** While putting a team together: an afternoon with nothing to hurry for. */
const setup = compose({
  level: 1.15, tempo: 92, voice: 'soft', bass: 'walk', arpeggio: 'slow', pad: true, drums: CALM_DRUMS, calm: true,
  parts: {
    a: bars(`
      Fmaj7 | r.4 a4.2 c5.2 e5.4 c5.4
      Dm7   | d5.6 a4.2 f4.8
      Bbmaj7| r.4 bb4.2 d5.2 f5.4 a5.4
      C     | g5.10 r.6
      Fmaj7 | r.4 a5.2 g5.2 e5.4 c5.4
      Am7   | e5.6 d5.2 c5.8
      Gm7   | r.4 d5.2 f5.2 bb5.4 a5.4
      C     | g5.4 e5.4 c5.4 r.4`),
    b: bars(`
      Bbmaj7| d5.6 f5.2 a5.4 f5.4
      C     | e5.6 g5.2 c6.8
      Am7   | c5.6 e5.2 a5.4 g5.4
      Dm7   | f5.12 r.4
      Gm7   | bb4.4 d5.4 f5.4 g5.4
      C     | e5.6 c5.2 g5.8
      F     | a5.4 g5.2 f5.2 c5.8
      F     | f5.8 r.8`),
    c: bars(`
      Bbmaj7| d5.4 f5.4 a5.6 g5.2
      Am7   | g5.4 e5.4 c5.8
      Gm7   | bb4.4 d5.4 f5.6 d5.2
      C     | e5.4 g5.4 c6.8
      Dm7   | a5.6 f5.2 d5.4 f5.4
      Am7   | e5.4 g5.4 c6.6 a5.2
      Gm7   | bb5.6 a5.2 g5.4 d5.4
      C     | e5.12 r.4`),
  },
  form: [['a'], ['b'], ['a', { voice: 'bell', arpeggio: 'tick' }], ['c', { voice: 'flute' }], ['b', { harmony: true, arpeggio: 'tick' }]],
});

/** Choosing three out of six against the clock: sparse, with a pulse under it. */
const selection = compose({
  level: 1.4, tempo: 112, voice: 'pluck', bass: 'pulse', arpeggio: 'tick', pad: true, calm: true,
  drums: { kick: 'x.......x.......', snare: '............x...', hat: 'x...x...x...x...' },
  parts: {
    a: bars(`
      Gm | g4.2 r.2 bb4.2 r.2 d5.4 c5.4
      Gm | r.4 g4.2 bb4.2 f5.4 d5.4
      Eb | eb5.2 r.2 g5.2 r.2 f5.4 eb5.4
      F  | r.4 c5.2 f5.2 a5.8
      Gm | g5.2 r.2 d5.2 r.2 bb5.4 a5.4
      Cm | r.4 g5.2 eb5.2 c5.8
      D  | f#5.6 a5.2 d5.8
      D  | r.4 a4.4 d5.4 f#5.4`),
    b: bars(`
      Cm | eb5.2 r.2 g5.2 r.2 c6.4 bb5.4
      Gm | r.4 d5.2 g5.2 bb5.8
      Ab | c6.2 r.2 ab5.2 r.2 eb5.4 ab5.4
      Eb | r.4 g5.2 bb5.2 eb6.8
      Cm | c6.2 r.2 g5.2 r.2 eb5.4 g5.4
      F  | r.4 a5.2 c6.2 f5.8
      D  | a5.4 f#5.4 d5.4 f#5.4
      D  | a5.12 r.4`),
  },
  form: [['a'], ['b', { voice: 'bell' }], ['a', { voice: 'koto', harmony: true }], ['b', { voice: 'soft', harmony: true }]],
});

const VERSE = `
    Dm | d5.3 f5.3 g5.2 a5.6 r.2
    Dm | c6.3 a5.3 g5.2 a5.4 f5.4
    F  | a5.3 c6.3 f5.2 g5.4 a5.4
    G  | b5.3 d6.3 b5.2 g5.6 r.2
    Bb | bb5.3 d6.3 c6.2 bb5.4 a5.4
    C  | g5.3 c6.3 e6.2 c6.4 g5.4
    Dm | a5.6 d6.2 f6.3 e6.3 d6.2
    A  | c#6.6 e6.2 a5.8`;

const battle = {
  level: 1, tempo: 160, voice: 'lead', bass: 'drive', arpeggio: 'fast', pad: true, drums: DRIVE_DRUMS,
  bars: bars(`${VERSE}
    Bb | d5.8 f5.4 bb5.4
    C  | c6.6 bb5.2 g5.8
    Am | a5.4 c6.4 e6.6 d6.2
    Dm | d6.12 r.4
    Bb | bb5.4 a5.4 g5.4 f5.4
    C  | e5.4 g5.4 c6.6 bb5.2
    F  | a5.6 c6.2 f6.8
    A  | e6.4 d6.4 c#6.4 a5.4
    Dm | d6.2 a5.2 d6.2 f6.4 d6.2 a5.4
    Eb | eb6.2 bb5.2 eb6.2 g6.4 eb6.2 bb5.4
    Dm | d6.2 a5.2 d6.2 a6.4 f6.2 d6.4
    C  | e6.2 c6.2 e6.2 g6.4 e6.2 c6.4
    Gm | bb5.3 d6.3 g6.2 f6.4 d6.4
    Dm | a5.3 d6.3 f6.2 e6.4 d6.4
    Eb | eb6.3 g6.3 bb5.2 eb6.4 g5.4
    A  | e6.2 r.2 e6.2 r.2 c#6.2 r.2 a5.4`),
};

/** One side is down to its last Pokémon. */
const lastStand = {
  level: 1, tempo: 176, voice: 'lead', bass: 'rush', arpeggio: 'fast', pad: true, drums: RUSH_DRUMS,
  bars: bars(`
    Dm | a5.8 d6.8
    Dm | f6.6 e6.6 d6.4
    Bb | d6.8 f6.8
    Bb | bb6.6 a6.6 f6.4
    C  | g6.8 e6.8
    C  | c6.6 e6.6 g6.4
    A  | a6.12 g6.4
    A  | e6.4 c#6.4 e6.4 a6.4
    ${VERSE.trim()}`),
};

const victory = {
  level: 1.1, tempo: 128, voice: 'lead', bass: 'walk', arpeggio: 'fast', pad: true,
  drums: { kick: 'x.....x.x.......', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.' },
  bars: bars(`
    C  | g4.2 c5.2 e5.4 g5.6 e5.2
    G  | d5.4 g5.4 b5.8
    Am | c6.4 b5.2 a5.2 e5.8
    F  | f5.4 a5.4 c6.4 a5.4
    C  | g5.6 e5.2 c6.4 g5.4
    Em | b5.4 g5.4 e5.8
    F  | a5.4 f5.4 d5.4 f5.4
    G  | g5.8 d5.4 b4.4`),
};

const defeat = {
  level: 1.35, tempo: 76, voice: 'soft', bass: 'hold', arpeggio: 'slow', pad: true, drums: {},
  bars: bars(`
    Am | e5.8 c5.8
    F  | a4.8 c5.4 f5.4
    C  | e5.12 r.4
    G  | d5.8 b4.8
    F  | a4.4 c5.4 f5.8
    C  | e5.8 g5.8
    Dm | f5.4 e5.4 d5.8
    E  | b4.8 g#4.8`),
};

export const TRACKS = { setup, selection, battle, lastStand, victory, defeat, ...BATTLE_TUNES };

const LETTERS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const CHORDS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] };
const accidental = (sign) => (sign === '#' ? 1 : sign === 'b' ? -1 : 0);

/** `c#5` as a MIDI number. */
export function noteNumber(name) {
  const [, letter, sign, octave] = /^([a-g])([#b]?)(\d)$/.exec(name);
  return LETTERS[letter] + accidental(sign) + (Number(octave) + 1) * 12;
}

/** The pitch class of a chord's root, and its notes above it. */
export function chordTones(name) {
  const [, letter, sign, kind] = /^([A-G])([#b]?)(.*)$/.exec(name);
  return { root: (LETTERS[letter.toLowerCase()] + accidental(sign) + 12) % 12, intervals: CHORDS[kind] };
}

export const frequency = (note) => 440 * 2 ** ((note - 69) / 12);

const BASS = {
  // step: [semitones above the root, length]
  walk: { 0: [0, 5], 6: [7, 2], 8: [12, 4], 12: [7, 3] },
  pulse: { 0: [0, 2], 3: [0, 1], 8: [0, 2], 11: [7, 1], 14: [0, 1] },
  drive: { 0: [0, 2], 2: [0, 1], 3: [12, 2], 6: [0, 2], 8: [0, 2], 10: [7, 1], 11: [12, 2], 14: [7, 2] },
  rush: Object.fromEntries([0, 2, 4, 6, 8, 10, 12, 14].map((step) => [step, [step % 8 === 6 ? 12 : 0, 2]])),
  hold: { 0: [0, 14] },
  gallop: { 0: [0, 2], 2: [0, 1], 3: [0, 1], 4: [12, 2], 6: [0, 1], 7: [0, 1], 8: [0, 2], 10: [0, 1], 11: [0, 1], 12: [12, 2], 14: [7, 2] },
  octave: Object.fromEntries([0, 2, 4, 6, 8, 10, 12, 14].map((step) => [step, [step % 4 === 2 ? 12 : 0, 2]])),
};
const ARPEGGIO = { slow: 4, tick: 2, fast: 1 };

const FILL = { 10: ['snare'], 12: ['tom'], 13: ['tom'], 14: ['snare'], 15: ['snare'] };

/** A second voice: the nearest note of the chord that leaves a third or more to the melody. */
function noteBelow(note, root, intervals) {
  for (let below = note - 3; below > note - 10; below -= 1) if (intervals.includes((below - root + 120) % 12)) return below;
  return null;
}

/** Everything that starts on one step of a track: `{ part, note, length, voice }` or `{ part: 'kick' }`. */
export function notesAt(track, step) {
  const bar = { ...track, ...track.bars[Math.floor(step / 16) % track.bars.length] };
  const at = step % 16;
  const { root, intervals } = chordTones(bar.chord);
  const { voice } = bar;
  const notes = [];

  let start = 0;
  for (const word of bar.melody.split(' ')) {
    const [name, words] = word.split('.');
    const length = Number(words);
    if (start === at && name !== 'r') {
      const note = noteNumber(name);
      notes.push({ part: 'melody', note, length, voice });
      const below = bar.harmony && length > 1 ? noteBelow(note, root, intervals) : null;
      if (below) notes.push({ part: 'harmony', note: below, length, voice });
    }
    start += length;
  }
  const bass = BASS[bar.bass][at];
  // Kept between E1 and D#2, so that a phone's speaker still carries the octave above.
  if (bass) notes.push({ part: 'bass', note: 28 + ((root - 4 + 12) % 12) + bass[0], length: bass[1] });
  const every = ARPEGGIO[bar.arpeggio];
  if (at % every === 0) {
    const index = at / every;
    const tone = intervals[[0, 2, 1, 2][index % 4]] + (index % 8 >= 4 ? 12 : 0);
    notes.push({ part: 'arpeggio', note: 60 + root - (root > 7 ? 12 : 0) + tone, length: every, voice });
  }
  if (bar.pad && at === 0) for (const interval of intervals) notes.push({ part: 'pad', note: 48 + root + interval, length: 16 });
  if (bar.crash && at === 0) notes.push({ part: 'crash' });
  // The fill takes the end of a bar over from the drums.
  if (bar.fill && at >= 10) for (const part of FILL[at] ?? []) notes.push({ part });
  else for (const [drum, pattern] of Object.entries(bar.drums)) if (pattern[at] === 'x') notes.push({ part: drum });
  return notes;
}
