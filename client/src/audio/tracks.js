// The music, written for this app. A track is a list of bars of sixteen steps.
// Each bar has a chord, and a melody of `note.length` words (`r` is a rest);
// bass, arpeggio and pad are made from the chord, and drums from the patterns.

const song = (text) => text.trim().split('\n').map((line) => line.trim().split(/\s*\|\s*/));
const bars = (text) => song(text).map(([chord, melody]) => ({ chord, melody }));

const CALM_DRUMS = { kick: 'x.........x.....', snare: '........x.......', hat: 'x...x...x...x.x.' };
const DRIVE_DRUMS = { kick: 'x..x..x...x..x..', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' };
const RUSH_DRUMS = { kick: 'x...x...x...x...', snare: '....x..x....x.x.', hat: 'xxxxxxxxxxxxxxxx' };

/** While putting a team together: an afternoon with nothing to hurry for. */
const setup = {
  tempo: 92, voice: 'soft', bass: 'walk', arpeggio: 'slow', pad: true, drums: CALM_DRUMS,
  bars: bars(`
    Fmaj7 | r.4 a4.2 c5.2 e5.4 c5.4
    Dm7   | d5.6 a4.2 f4.8
    Bbmaj7| r.4 bb4.2 d5.2 f5.4 a5.4
    C     | g5.10 r.6
    Fmaj7 | r.4 a5.2 g5.2 e5.4 c5.4
    Am7   | e5.6 d5.2 c5.8
    Gm7   | r.4 d5.2 f5.2 bb5.4 a5.4
    C     | g5.4 e5.4 c5.4 r.4
    Bbmaj7| d5.6 f5.2 a5.4 f5.4
    C     | e5.6 g5.2 c6.8
    Am7   | c5.6 e5.2 a5.4 g5.4
    Dm7   | f5.12 r.4
    Gm7   | bb4.4 d5.4 f5.4 g5.4
    C     | e5.6 c5.2 g5.8
    F     | a5.4 g5.2 f5.2 c5.8
    F     | f5.8 r.8`),
};

/** Choosing three out of six against the clock: sparse, with a pulse under it. */
const selection = {
  tempo: 112, voice: 'pluck', bass: 'pulse', arpeggio: 'tick', pad: true,
  drums: { kick: 'x.......x.......', snare: '............x...', hat: 'x...x...x...x...' },
  bars: bars(`
    Gm | g4.2 r.2 bb4.2 r.2 d5.4 c5.4
    Gm | r.4 g4.2 bb4.2 f5.4 d5.4
    Eb | eb5.2 r.2 g5.2 r.2 f5.4 eb5.4
    F  | r.4 c5.2 f5.2 a5.8
    Gm | g5.2 r.2 d5.2 r.2 bb5.4 a5.4
    Cm | r.4 g5.2 eb5.2 c5.8
    D  | f#5.6 a5.2 d5.8
    D  | r.4 a4.4 d5.4 f#5.4`),
};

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
  tempo: 160, voice: 'lead', bass: 'drive', arpeggio: 'fast', pad: true, drums: DRIVE_DRUMS,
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
  tempo: 176, voice: 'lead', bass: 'rush', arpeggio: 'fast', pad: true, drums: RUSH_DRUMS,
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
  tempo: 128, voice: 'lead', bass: 'walk', arpeggio: 'fast', pad: true,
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
  tempo: 76, voice: 'soft', bass: 'hold', arpeggio: 'slow', pad: true, drums: {},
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

export const TRACKS = { setup, selection, battle, lastStand, victory, defeat };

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
};
const ARPEGGIO = { slow: 4, tick: 2, fast: 1 };

/** Everything that starts on one step of a track: `{ part, note, length }` or `{ part: 'kick' }`. */
export function notesAt(track, step) {
  const bar = track.bars[Math.floor(step / 16) % track.bars.length];
  const at = step % 16;
  const { root, intervals } = chordTones(bar.chord);
  const notes = [];

  let start = 0;
  for (const word of bar.melody.split(' ')) {
    const [name, length] = word.split('.');
    if (start === at && name !== 'r') notes.push({ part: 'melody', note: noteNumber(name), length: Number(length) });
    start += Number(length);
  }
  const bass = BASS[track.bass][at];
  // Kept between E1 and D#2, so that a phone's speaker still carries the octave above.
  if (bass) notes.push({ part: 'bass', note: 28 + ((root - 4 + 12) % 12) + bass[0], length: bass[1] });
  const every = ARPEGGIO[track.arpeggio];
  if (at % every === 0) {
    const index = at / every;
    const tone = intervals[[0, 2, 1, 2][index % 4]] + (index % 8 >= 4 ? 12 : 0);
    notes.push({ part: 'arpeggio', note: 60 + root - (root > 7 ? 12 : 0) + tone, length: every });
  }
  if (track.pad && at === 0) for (const interval of intervals) notes.push({ part: 'pad', note: 48 + root + interval, length: 16 });
  for (const [drum, pattern] of Object.entries(track.drums)) if (pattern[at] === 'x') notes.push({ part: drum });
  return notes;
}
