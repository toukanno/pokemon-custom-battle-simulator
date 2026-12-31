import { BATTLE_TUNES } from './battleTunes.js';
import { OCCASION_TUNES } from './occasionTunes.js';
import { BASS, DRUMS, FILLS, SHAPES } from './grooves.js';
import { bars, compose } from './score.js';

// The music, written for this app. A track is a list of bars, see score.js.
// Bass, guitar, arpeggio, stabs and pad are made from the chord of a bar and the
// patterns of grooves.js. A bar's own sound goes before the track's.

/** While putting a team together: a groove that struts, with room to think in it. */
const setup = compose({
  level: 0.9, tempo: 112, voice: 'pluck', bass: 'riff', bassVoice: 'synth', guitar: ['0..0..0.0..m7.0.', '0..0..0.0..mc.7.'], arpeggio: ['pluck', 'drops'], pad: 'warm', drums: 'strut', quiet: 0.7,
  parts: {
    riff: bars(`
      Am7 | r.16
      Am7 | r.16
      Am7 | r.16
      Am7 | r.8 e5.2 g5.2 a5.4`),
    a: bars(`
      Am7 | r.4 e5.2 g5.2 a5.4 r.4
      Am7 | r.2 c6.2 b5.2 g5.2 a5.4 r.4
      F   | r.4 a5.2 c6.2 e6.4 d6.2 c6.2
      G   | d6.6 b5.2 g5.4 r.4
      Am7 | r.4 e5.2 g5.2 a5.4 r.2 c6.2
      C   | e6.4 d6.2 c6.2 g5.4 r.4
      Dm7 | r.2 f5.2 a5.2 c6.2 d6.4 c6.4
      Em  | b5.6 g5.2 e5.4 r.4`),
    b: bars(`
      F   | c6.6 a5.2 c6.4 f6.4
      G   | d6.6 b5.2 d6.8
      Em7 | b5.4 d6.2 e6.2 g6.6 e6.2
      Am  | e6.4 c6.2 b5.2 a5.4 r.4
      F   | a5.3 c6.3 f6.2 e6.4 c6.4
      G   | d6.3 g6.3 d6.2 b5.4 d6.4
      Am  | c6.4 b5.2 c6.2 e6.8
      E   | b5.4 g#5.4 e5.4 r.4`),
    c: bars(`
      Dm7 | f5.4 a5.4 d6.8
      Am7 | c6.6 b5.2 a5.4 e5.4
      F   | a5.4 c6.4 f6.6 e6.2
      C   | e6.6 d6.2 c6.8
      Dm7 | d6.4 f6.4 a6.8
      Am7 | g6.6 e6.2 c6.8
      F   | a5.4 c6.4 e6.4 c6.4
      E   | b5.8 g#5.4 b5.4`),
  },
  form: [
    ['riff', { guitar: ['0..0..3.0..m5.3.', '0..0..3.0..ma.7.'], sweep: [500, 15000], calm: true }],
    ['a', { again: true, quiet: 0.6 }], ['a', { voice: 'synth', harmony: true, arpeggio: ['pluck', 'climb'] }],
    ['b', { voice: 'lead', arpeggio: ['pluck', 'climb'], quiet: 0.9 }],
    ['riff', { guitar: ['0..0..3.0..m5.3.', '0..0..3.0..ma.7.'], stab: ['synth', '....x.......x...'], calm: true }],
    ['c', { voice: 'bell', drums: 'heart', bass: 'hold', guitar: null, pad: 'choir', arpeggio: ['bell', 'climb'], quiet: 0.5, calm: true, rise: 2 }],
    ['b', { voice: 'solo', harmony: true, arpeggio: ['pluck', 'fast'], stab: ['synth', '......x.......x.'], quiet: 0.85, fill: 'stop' }],
  ],
});

/** Choosing three out of six against the clock: something winds up under it. */
const selection = compose({
  level: 0.95, tempo: 132, voice: 'pluck', bass: 'eighths', bassVoice: 'synth', arpeggio: ['bow', 'engine'], pad: 'strings', drums: 'clock', quiet: 0.75,
  parts: {
    a: bars(`
      Em | e5.2 r.2 g5.2 r.2 b5.3 a5.1 g5.4
      Em | r.4 e5.2 g5.2 d6.4 b5.4
      C  | c6.3 b5.3 g5.2 e5.4 g5.4
      D  | a5.6 f#5.2 d5.4 a5.4
      Em | e5.2 r.2 g5.2 r.2 b5.3 d6.1 e6.4
      Em | r.4 b5.2 d6.2 g6.4 e6.4
      F  | f6.4 e6.2 c6.2 a5.4 c6.4
      B  | b5.4 d#6.4 f#6.4 r.4`),
    b: bars(`
      C  | e6.6 d6.2 c6.4 g5.4
      D  | f#6.6 e6.2 d6.4 a5.4
      Bm | d6.4 b5.4 f#5.4 b5.4
      Em | e6.6 b5.2 g5.8
      C  | g5.3 c6.3 e6.2 g6.4 e6.4
      D  | f#6.3 d6.3 a5.2 d6.4 f#6.4
      B  | d#6.2 b5.2 f#5.2 b5.2 d#6.2 f#6.2 b5.4
      B  | f#6.6 e6.2 d#6.4 r.4`),
  },
  form: [
    ['a', { only: 4, silent: true, sweep: [400, 15000], calm: true }],
    ['a', { again: true }], ['b', { voice: 'strings', stab: ['brass', '......x.........'] }],
    ['a', { voice: 'synth', harmony: true, drums: 'hunt', guitar: 'x..m..x..m..x.m.', stab: ['brass', 'x.....x.........'], quiet: 0.85 }],
    ['b', { voice: 'brass', harmony: true, drums: 'drive', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], quiet: 0.9, rise: 2, fill: 'stop' }],
  ],
});

const victory = compose({
  level: 1, tempo: 132, voice: 'brass', bass: 'eighths', arpeggio: ['pluck', 'wave'], pad: 'strings', stab: ['brass', 'X..x..X.........'], drums: 'chorus',
  parts: {
    a: bars(`
      C  | g5.3 c6.3 e6.2 d6.2 e6.2 g6.4
      G  | d6.6 b5.2 g5.4 b5.2 d6.2
      Am | e6.3 d6.3 c6.2 b5.2 c6.2 e6.4
      F  | c6.6 a5.2 f5.4 a5.4
      C  | g5.3 c6.3 e6.2 g6.4 e6.4
      Em | b5.3 e6.3 g6.2 f#6.2 e6.2 b5.4
      F  | a5.3 c6.3 f6.2 e6.4 c6.4
      G  | d6.4 e6.2 d6.2 b5.4 g5.4`),
    b: bars(`
      F  | a5.6 c6.2 f6.8
      G  | b5.6 d6.2 g6.8
      Em | g6.6 f#6.2 e6.4 b5.4
      Am | c6.6 b5.2 a5.8
      F  | a5.4 c6.4 e6.6 f6.2
      G  | d6.4 g5.4 b5.4 d6.4
      C  | e6.6 d6.2 c6.8
      G  | b5.4 d6.4 g6.6 r.2`),
  },
  form: [['a', { boom: true }], ['b', { voice: 'strings', drums: 'parade', harmony: true }], ['a', { voice: 'synth', harmony: true }]],
});

const defeat = compose({
  level: 1, tempo: 76, voice: 'soft', bass: 'hold', bassVoice: 'synth', arpeggio: ['bell', 'slow'], pad: 'choir', drums: 'none', calm: true,
  parts: {
    a: bars(`
      Am | e5.8 c5.8
      F  | a4.8 c5.4 f5.4
      C  | e5.12 r.4
      G  | d5.8 b4.8
      F  | a4.4 c5.4 f5.8
      C  | e5.8 g5.8
      Dm | f5.4 e5.4 d5.8
      E  | b4.8 g#4.8`),
  },
  form: [['a'], ['a', { voice: 'strings', harmony: true, pad: 'warm' }]],
});

export const TRACKS = { setup, selection, victory, defeat, ...BATTLE_TUNES, ...OCCASION_TUNES };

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

/** A second voice: the nearest note of the chord that leaves a third or more to the melody. */
function noteBelow(note, root, intervals) {
  for (let below = note - 3; below > note - 10; below -= 1) if (intervals.includes((below - root + 120) % 12)) return below;
  return null;
}

const LOUD = { X: 1, x: 0.75, o: 0.35 };
const OFFSETS = '0123456789abc';

const turnOf = (patterns, turn) => (Array.isArray(patterns) ? patterns[turn % patterns.length] : patterns);

/** How many steps something in a pattern sounds: until the next thing in it. */
function until(pattern, at) {
  let end = at + 1;
  while (end < 16 && pattern[end] === '.') end += 1;
  return end - at;
}

/** Which bar of a track a step is in. After its last bar a tune goes on at `again`. */
export function barAt({ bars: all, again = 0 }, step) {
  const index = Math.floor(step / 16);
  return all[index < all.length ? index : again + ((index - again) % (all.length - again))];
}

/**
 * The riff of the guitars. `X` is a chord that rings, `x` a short one and `m` a
 * damped stroke, all on the root of the bar; a digit is that many semitones above it.
 */
function riffAt(pattern, at) {
  const mark = pattern[at];
  if (mark === '.') return null;
  if (mark === 'm') return { offset: 0, length: 1, muted: true };
  if (mark === 'x') return { offset: 0, length: 1, muted: false };
  const length = until(pattern, at);
  return mark === 'X' ? { offset: 0, length, muted: false } : { offset: OFFSETS.indexOf(mark), length: Math.min(3, length), muted: false };
}

const toneOf = (mark, intervals) => intervals[mark % intervals.length] + Math.floor(mark / intervals.length) * 12;

/** A step of a bass that walks: `[semitones above the root, length]`. */
const stepOf = (pattern, at, intervals) => (pattern[at] === '.' ? null : [toneOf(Number(pattern[at]), intervals), until(pattern, at)]);

/** How far a build has come, from 0 to 1. */
const buildUp = ([passed, length], at) => (passed * 16 + at) / (length * 16);

function drumsAt(bar, at) {
  if (bar.build) {
    // Towards the drop the snare goes from beats to sixteenths, and gets louder.
    const done = buildUp(bar.build, at);
    const gap = done < 0.5 ? 4 : done < 0.75 ? 2 : 1;
    return [...(at % gap === 0 ? [{ part: 'snare', level: 0.3 + done * 0.6 }] : []), ...(at % 4 === 0 && done < 0.75 ? [{ part: 'kick', level: 0.9 }] : [])];
  }
  const fill = FILLS[bar.fill];
  if (fill && at >= 8) return (fill[at] ?? []).map(([part, level, speed]) => ({ part, level, speed }));
  return Object.entries(DRUMS[bar.drums]).flatMap(([part, patterns]) => {
    const mark = turnOf(patterns, bar.turn)[at];
    return mark === '.' ? [] : [{ part, level: LOUD[mark] }];
  });
}

/** How much later than its place a step is played, in steps: a tune that swings drags every second one. */
export const lateBy = ({ swing = 0 }, step) => (step % 2 ? swing : 0);

const STEADY = ['melody', 'harmony', 'crash', 'boom'];

/**
 * Everything that starts on one step of a track. Where a bar is `quiet`, the band
 * steps back behind the melody, and in a `build` it comes forward again.
 */
export function notesAt(track, step) {
  const { quiet, build } = barAt(track, step);
  const notes = partsAt(track, step);
  if (!quiet) return notes;
  const strength = build ? quiet + (0.95 - quiet) * buildUp(build, step % 16) : quiet;
  return notes.map((note) => (STEADY.includes(note.part) ? note : { ...note, level: (note.level ?? 1) * strength }));
}

/** The same at full strength, as Band.play takes it: `{ part, note, length, voice }` or `{ part: 'kick', level }`. */
function partsAt(track, step) {
  const bar = { drums: 'none', turn: 0, up: 0, ...track, ...barAt(track, step) };
  const at = step % 16;
  const chord = chordTones(bar.chord);
  const { intervals } = chord;
  const root = (chord.root + bar.up) % 12;
  const { voice, up } = bar;
  const notes = [];

  let start = 0;
  for (const word of bar.melody.split(' ')) {
    const [name, words] = word.split('.');
    const length = Number(words);
    if (start === at && name !== 'r') {
      const note = noteNumber(name) + up;
      notes.push({ part: 'melody', note, length, voice });
      const below = bar.harmony && length > 1 ? noteBelow(note, root, intervals) : null;
      if (below) notes.push({ part: 'harmony', note: below, length, voice });
    }
    start += length;
  }

  if (at === 0) {
    if (bar.boom) notes.push({ part: 'boom' });
    if (bar.crash) notes.push({ part: 'crash' });
    if (bar.rise) notes.push({ part: 'rise', length: bar.rise * 16 });
    if (bar.sweep) notes.push({ part: 'sweep', from: bar.sweep[0], to: bar.sweep[1], length: bar.sweep[2] * 16 });
  }

  // In a `stop` only the melody goes on over the last beat.
  const last = bar.fill === 'stop' && !bar.build ? 12 : 16;
  if (at >= last) return notes;
  const held = (length) => Math.min(length, last - at);
  // Both are kept at the bottom of their range, whatever the key.
  const low = 28 + ((root - 4 + 12) % 12);
  const riff = bar.guitar ? riffAt(turnOf(bar.guitar, bar.turn), at) : null;
  if (riff) notes.push({ part: 'guitar', note: low + 12 + riff.offset, length: held(riff.length), muted: riff.muted });
  if (bar.bass === 'riff') {
    if (riff) notes.push({ part: 'bass', note: low + riff.offset, length: held(riff.length), voice: bar.bassVoice ?? 'pick' });
  } else {
    const line = BASS[bar.bass];
    const bass = Array.isArray(line) ? stepOf(turnOf(line, bar.turn), at, intervals) : line?.[at];
    if (bass) notes.push({ part: 'bass', note: low + bass[0], length: held(bass[1]), voice: bar.bassVoice ?? 'pick' });
  }
  if (bar.arpeggio) {
    const [instrument, shape] = bar.arpeggio;
    const mark = SHAPES[shape][at];
    if (mark !== '.') {
      notes.push({ part: 'arpeggio', note: 60 + root - (root > 7 ? 12 : 0) + toneOf(mark, intervals), length: 1, voice: instrument, side: at % 4 < 2 ? -1 : 1, level: at % 4 ? 0.8 : 1 });
    }
  }
  if (bar.stab) {
    const [instrument, patterns] = bar.stab;
    const pattern = turnOf(patterns, bar.turn);
    const mark = pattern[at];
    if (mark !== '.') {
      const length = mark === 'X' ? held(until(pattern, at)) : 1;
      for (const interval of intervals) notes.push({ part: 'stab', note: 55 + ((root + interval - 55 + 120) % 12), length, voice: instrument });
    }
  }
  if (bar.pad && at === 0) for (const interval of intervals) notes.push({ part: 'pad', note: 52 + ((root + interval - 52 + 120) % 12), length: last, voice: bar.pad });
  return [...notes, ...drumsAt(bar, at)];
}
