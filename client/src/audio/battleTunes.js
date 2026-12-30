import { bars, compose } from './score.js';

// The tunes of the battles: one for each place, and two for special matches.
// All were written for this app. The form of each lasts more than a minute.

const ROCK = { kick: 'x..x..x...x..x..', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' };
const HALF = { kick: 'x.....x...x.....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.' };
const CLUB = { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx' };
const TOMS = { kick: 'x..x..x.x..x..x.', tom: '..x..x...x..x...', hat: 'x...x...x...x...' };
const MARCH = { kick: 'x...x...x...x.x.', snare: 'x..xx.x.x..xx.xx', hat: '....x.......x...' };
const RUSH = { kick: 'x...x...x...x...', snare: '....x..x....x.x.', hat: 'xxxxxxxxxxxxxxxx' };
const PULSE = { kick: 'x.......x.......', hat: 'x...x...x...x...' };
const RIM = { kick: 'x.....x.........', tom: '........x.....x.', hat: '..x...x...x...x.' };

/** 海風アリーナ: open sky, and a rhythm that leans forward. */
const coastal = compose({
  level: 1, tempo: 152, voice: 'lead', bass: 'drive', arpeggio: 'fast', pad: true, drums: ROCK,
  parts: {
    a: bars(`
      D  | f#5.3 a5.3 d6.4 a5.2 b5.4
      A  | c#6.3 a5.3 e5.4 r.2 e5.4
      Bm | f#5.3 b5.3 d6.4 c#6.2 b5.4
      G  | d6.6 b5.2 g5.4 a5.4
      D  | f#5.3 a5.3 d6.4 e6.2 f#6.4
      A  | e6.3 c#6.3 a5.4 r.2 a5.4
      G  | b5.3 d6.3 g5.4 b5.2 d6.4
      A  | c#6.4 e6.4 a5.6 r.2`),
    b: bars(`
      G  | b5.6 a5.2 b5.4 d6.4
      D  | a5.8 f#5.4 a5.4
      Em | g5.6 f#5.2 g5.4 b5.4
      Bm | f#5.10 r.2 f#5.4
      G  | g5.6 a5.2 b5.4 d6.4
      F#m| c#6.6 a5.2 f#5.8
      Em | g5.4 b5.4 e6.6 d6.2
      A  | c#6.4 b5.4 a5.4 c#6.4`),
    c: bars(`
      C  | e6.4 r.2 c6.2 g5.4 c6.4
      G  | d6.6 b5.2 g5.8
      C  | e6.4 r.2 c6.2 g5.4 e6.4
      D  | f#6.6 d6.2 a5.8
      Bb | d6.4 f6.4 bb5.6 c6.2
      C  | e6.4 g6.4 c6.8
      A  | c#6.2 e6.2 a5.2 c#6.2 e6.4 a5.4
      A  | e6.2 r.2 e6.2 r.2 c#6.2 r.2 e5.4`),
  },
  form: [
    ['a', { only: 4, silent: true, bass: 'pulse' }], ['a'], ['a', { harmony: true }], ['b', { voice: 'synth', drums: HALF, arpeggio: 'tick' }],
    ['a', { harmony: true }], ['c', { voice: 'brass' }], ['b', { harmony: true }],
  ],
});

/** 雪明かりの峠: bells over a steady climb. */
const snow = compose({
  level: 1, tempo: 138, voice: 'bell', bass: 'pulse', arpeggio: 'fast', pad: true, drums: ROCK,
  parts: {
    a: bars(`
      Em7  | b5.4 g5.2 e5.2 b5.4 d6.4
      Cmaj7| b5.6 g5.2 e5.8
      G    | d6.4 b5.2 g5.2 d6.4 g6.4
      D    | f#6.6 d6.2 a5.8
      Em7  | e6.4 b5.2 g5.2 e6.4 d6.4
      Cmaj7| c6.4 b5.4 g5.8
      Am7  | a5.4 c6.4 e6.4 c6.4
      Bm7  | d6.4 b5.4 f#5.8`),
    b: bars(`
      C  | g5.3 c6.3 e6.2 d6.4 c6.4
      D  | d6.3 a5.3 f#5.2 a5.8
      Bm | d6.3 b5.3 f#5.2 b5.4 d6.4
      Em | e6.6 d6.2 b5.8
      C  | e6.3 g6.3 e6.2 d6.4 c6.4
      G  | b5.3 d6.3 g5.2 b5.8
      Am | c6.4 e6.4 a5.4 c6.4
      B  | d#6.6 b5.2 f#5.8`),
    c: bars(`
      G    | d6.12 b5.4
      D    | a5.12 r.4
      Em7  | g5.6 a5.2 b5.4 d6.4
      Cmaj7| e6.12 r.4
      G    | d6.6 e6.2 g6.4 d6.4
      D    | f#6.8 a5.8
      Cmaj7| e6.4 d6.4 b5.4 g5.4
      Bm7  | f#5.8 b5.8`),
  },
  form: [
    ['a', { only: 4, silent: true, drums: PULSE }], ['a', { arpeggio: 'tick' }], ['a', { harmony: true, bass: 'drive' }],
    ['b', { voice: 'lead', bass: 'drive' }], ['c', { voice: 'soft', drums: HALF, arpeggio: 'slow', calm: true }],
    ['a', { harmony: true, bass: 'drive' }], ['b', { voice: 'synth', harmony: true, bass: 'drive' }],
  ],
});

/** 夕焼けの荒野: a duel at dusk, with a flat second step. */
const desert = compose({
  level: 1, tempo: 148, voice: 'koto', bass: 'gallop', arpeggio: 'tick', pad: true, drums: TOMS,
  parts: {
    a: bars(`
      A  | a5.3 c#6.3 e6.2 d6.2 c#6.2 a5.4
      Bb | d6.3 f6.3 d6.2 bb5.2 c6.2 d6.4
      A  | c#6.6 bb5.2 a5.8
      Gm | g5.3 bb5.3 d6.2 c6.4 bb5.4
      A  | a5.3 e5.3 a5.2 c#6.2 d6.2 e6.4
      Bb | f6.6 e6.2 d6.4 bb5.4
      Gm | d6.3 bb5.3 g5.2 bb5.4 d6.4
      A  | c#6.4 e6.4 a5.8`),
    b: bars(`
      Dm | d6.6 e6.2 f6.4 d6.4
      Dm | a5.8 f5.4 a5.4
      Gm | bb5.6 c6.2 d6.4 bb5.4
      Dm | a5.12 r.4
      Bb | d6.6 c6.2 bb5.4 d6.4
      F  | c6.8 a5.4 f5.4
      Gm | g5.4 bb5.4 d6.4 g6.4
      A  | e6.6 d6.2 c#6.8`),
    c: bars(`
      Dm | f6.2 e6.2 d6.4 r.4 a5.4
      Bb | f6.2 e6.2 d6.4 r.4 bb5.4
      Gm | bb5.2 a5.2 g5.4 r.4 d6.4
      A  | c#6.2 d6.2 e6.4 r.4 a5.4
      Dm | d6.3 f6.3 a5.2 d6.4 f6.4
      C  | e6.3 g6.3 c6.2 e6.4 g5.4
      Bb | d6.3 f6.3 bb5.2 d6.4 f6.4
      A  | e6.2 r.2 c#6.2 r.2 e6.2 r.2 a5.4`),
  },
  form: [
    ['a', { only: 4, silent: true }], ['a'], ['a', { voice: 'brass', drums: ROCK }], ['b', { voice: 'brass', harmony: true, drums: ROCK }],
    ['c'], ['a', { voice: 'brass', harmony: true, drums: ROCK }], ['b', { voice: 'synth', drums: HALF }], ['c', { voice: 'lead', drums: ROCK }],
  ],
});

/** 水晶の洞窟: deep and slow, with drops of light. */
const cavern = compose({
  level: 1.2, tempo: 126, voice: 'bell', bass: 'pulse', arpeggio: 'tick', pad: true, drums: RIM,
  parts: {
    a: bars(`
      Fm  | c6.2 r.2 ab5.2 r.2 f5.4 g5.4
      Fm  | ab5.4 r.2 c6.2 f5.8
      Db  | f5.2 r.2 ab5.2 r.2 db6.4 c6.4
      Eb  | bb5.4 r.2 g5.2 eb5.8
      Fm  | c6.2 r.2 ab5.2 r.2 c6.4 eb6.4
      Ab  | c6.4 r.2 ab5.2 eb5.8
      Bbm | db6.4 f6.4 bb5.4 db6.4
      C   | c6.6 g5.2 e5.8`),
    b: bars(`
      Db  | ab5.6 f5.2 ab5.4 db6.4
      Eb  | eb6.6 bb5.2 g5.8
      Cm  | g5.6 eb5.2 g5.4 c6.4
      Fm  | c6.12 r.4
      Db  | db6.6 c6.2 db6.4 f6.4
      Ab  | eb6.8 c6.4 ab5.4
      Bbm | bb5.4 db6.4 f6.6 eb6.2
      C   | e6.8 g5.4 c6.4`),
    c: bars(`
      Fm | f5.2 g5.2 ab5.2 c6.2 f6.4 c6.4
      Db | f6.6 eb6.2 db6.4 ab5.4
      Eb | eb5.2 g5.2 bb5.2 eb6.2 g6.4 eb6.4
      Ab | eb6.6 db6.2 c6.8
      Bbm| bb5.2 c6.2 db6.2 f6.2 f6.4 db6.4
      Fm | c6.6 ab5.2 f5.8
      Gb | bb5.4 db6.4 gb6.4 db6.4
      C  | c6.4 e6.4 g6.4 e6.4`),
  },
  form: [
    ['a', { only: 4, silent: true, calm: true }], ['a', { calm: true }], ['b', { voice: 'synth', drums: HALF }],
    ['a', { drums: ROCK, bass: 'gallop', arpeggio: 'fast' }], ['c', { voice: 'synth', harmony: true, drums: ROCK, bass: 'gallop', arpeggio: 'fast' }],
    ['b', { voice: 'brass', harmony: true, drums: ROCK, arpeggio: 'fast' }],
  ],
});

/** 花あかりの川辺: plucked strings on the five steps of the old Japanese scale. */
const blossom = compose({
  level: 1, tempo: 144, voice: 'koto', bass: 'drive', arpeggio: 'tick', pad: true, drums: TOMS,
  parts: {
    a: bars(`
      Am | e5.2 a5.2 b5.4 c6.2 b5.2 a5.4
      F  | c6.6 a5.2 f5.4 a5.4
      C  | e6.4 c6.2 b5.2 c6.4 g5.4
      Em | b5.6 g5.2 e5.8
      Am | e5.2 a5.2 c6.4 e6.2 c6.2 a5.4
      F  | f6.6 e6.2 c6.4 a5.4
      Dm | d6.2 f6.2 a5.4 d6.4 f5.4
      E  | e5.2 g#5.2 b5.4 e6.4 r.4`),
    b: bars(`
      F  | a5.4 c6.4 f6.6 e6.2
      G  | d6.4 b5.4 g5.8
      Em | b5.4 e6.4 g6.6 e6.2
      Am | c6.4 b5.2 c6.2 a5.8
      F  | a5.2 c6.2 f5.4 a5.4 c6.4
      G  | b5.2 d6.2 g5.4 b5.4 d6.4
      Am | e6.6 d6.2 c6.4 a5.4
      Am | a5.12 r.4`),
    c: bars(`
      Dm | d6.3 a5.3 f5.2 a5.4 d6.4
      Am | c6.3 a5.3 e5.2 a5.8
      Bb | d6.3 bb5.3 f5.2 bb5.4 d6.4
      Am | e6.6 c6.2 a5.8
      Dm | f6.3 d6.3 a5.2 d6.4 f6.4
      C  | e6.3 c6.3 g5.2 c6.4 e6.4
      F  | f6.4 c6.4 a5.4 f5.4
      E  | g#5.4 b5.4 e6.6 r.2`),
  },
  form: [
    ['a', { only: 4, silent: true, bass: 'hold', calm: true }], ['a', { drums: RIM }], ['a', { harmony: true }], ['b', { voice: 'flute', drums: ROCK }],
    ['a', { harmony: true, drums: ROCK }], ['c', { drums: ROCK }], ['b', { voice: 'lead', harmony: true, drums: ROCK, arpeggio: 'fast' }],
  ],
});

/** 月夜の屋上: neon, and a beat on every step of the stairs. */
const rooftop = compose({
  level: 1, tempo: 132, voice: 'synth', bass: 'octave', arpeggio: 'fast', pad: true, drums: CLUB,
  parts: {
    a: bars(`
      Gm7   | d6.6 bb5.2 r.2 g5.2 bb5.4
      Ebmaj7| d6.6 bb5.2 r.2 g5.2 eb6.4
      Bb    | f6.4 d6.2 bb5.2 r.2 f5.2 bb5.4
      F     | c6.6 a5.2 r.2 c6.2 a5.4
      Gm7   | d6.6 bb5.2 r.2 g5.2 d6.4
      Ebmaj7| g6.6 eb6.2 r.2 bb5.2 d6.4
      Cm7   | eb6.4 c6.2 g5.2 r.2 c6.2 eb6.4
      D     | f#6.6 d6.2 a5.8`),
    b: bars(`
      Eb  | g5.3 bb5.3 eb6.2 d6.4 bb5.4
      F   | a5.3 c6.3 f6.2 eb6.4 c6.4
      Dm7 | d6.3 f6.3 a5.2 c6.4 a5.4
      Gm  | bb5.6 a5.2 g5.8
      Eb  | g5.3 bb5.3 eb6.2 g6.4 eb6.4
      F   | f6.3 c6.3 a5.2 c6.4 f6.4
      Gm  | d6.10 r.2 bb5.2 d6.2
      Gm  | g6.12 r.4`),
    c: bars(`
      Cm7 | g5.4 bb5.4 eb6.6 d6.2
      Gm7 | d6.4 bb5.4 g5.8
      Ab  | c6.4 eb6.4 ab5.6 bb5.2
      Eb  | bb5.8 g5.8
      Cm7 | eb6.4 g6.4 c6.6 d6.2
      Gm7 | bb5.4 d6.4 f6.6 d6.2
      Ab  | eb6.4 c6.4 ab5.4 c6.4
      D   | d6.4 f#6.4 a5.4 d6.4`),
  },
  form: [
    ['a', { only: 4, silent: true, drums: PULSE }], ['a'], ['a', { harmony: true }], ['b', { voice: 'lead' }],
    ['c', { voice: 'bell', drums: HALF, bass: 'pulse', arpeggio: 'tick' }], ['a', { harmony: true }], ['b', { harmony: true }],
  ],
});

/** 勝ち抜きチャレンジ: a march that never quite arrives. */
const challenge = compose({
  level: 1, tempo: 156, voice: 'brass', bass: 'gallop', arpeggio: 'fast', pad: true, drums: MARCH,
  parts: {
    a: bars(`
      Cm | c5.2 eb5.2 g5.4 c6.4 g5.4
      Ab | ab5.6 c6.2 eb6.4 c6.4
      Bb | d6.4 bb5.2 f5.2 bb5.4 d6.4
      Cm | eb6.6 d6.2 c6.8
      Cm | c5.2 eb5.2 g5.4 eb6.4 c6.4
      Ab | eb6.6 c6.2 ab5.4 eb6.4
      Fm | f6.4 c6.2 ab5.2 c6.4 f6.4
      G  | d6.6 b5.2 g5.8`),
    b: bars(`
      Eb | g5.6 bb5.2 eb6.4 g6.4
      Bb | f6.6 d6.2 bb5.8
      Cm | eb6.6 d6.2 c6.4 g5.4
      Ab | c6.10 r.2 c6.4
      Eb | bb5.6 eb6.2 g6.4 eb6.4
      Bb | d6.6 f6.2 bb5.8
      Fm | ab5.4 c6.4 f6.4 ab5.4
      G  | g5.4 b5.4 d6.4 f6.4`),
    c: bars(`
      Ab | eb6.3 c6.3 ab5.2 eb6.3 c6.3 ab5.2
      Bb | f6.3 d6.3 bb5.2 f6.3 d6.3 bb5.2
      Gm | d6.3 bb5.3 g5.2 d6.3 bb5.3 g5.2
      Cm | eb6.3 g6.3 c6.2 eb6.8
      Ab | c6.3 eb6.3 ab5.2 c6.4 eb6.4
      Fm | c6.3 f6.3 ab5.2 c6.4 f6.4
      G  | d6.2 r.2 d6.2 r.2 b5.2 r.2 g5.4
      G  | b5.4 d6.4 g6.8`),
  },
  form: [
    ['a', { only: 4, silent: true }], ['a'], ['b', { voice: 'synth', drums: ROCK }], ['a', { harmony: true }],
    ['c', { voice: 'lead', drums: ROCK }], ['b', { harmony: true, drums: ROCK }], ['c', { voice: 'synth', harmony: true, drums: RUSH }],
  ],
});

/** The third game of 二本先取: nothing after this one. */
const decider = compose({
  level: 1, tempo: 168, voice: 'lead', bass: 'rush', arpeggio: 'fast', pad: true, drums: RUSH,
  parts: {
    a: bars(`
      Em | e5.2 r.2 e5.2 g5.2 b5.4 e6.4
      Em | d6.4 b5.4 g5.6 r.2
      C  | e5.2 r.2 e5.2 g5.2 c6.4 e6.4
      D  | d6.4 a5.4 f#5.6 r.2
      Em | g5.2 r.2 g5.2 b5.2 e6.4 g6.4
      G  | d6.4 b5.4 g5.4 d6.4
      Am | c6.4 e6.4 a5.4 c6.4
      B  | d#6.6 b5.2 f#5.8`),
    b: bars(`
      C  | e6.8 g6.8
      D  | f#6.6 e6.2 d6.8
      Bm | d6.8 f#6.8
      Em | e6.6 d6.2 b5.8
      C  | c6.4 e6.4 g6.6 e6.2
      Am | e6.6 c6.2 a5.8
      F  | f6.4 c6.4 a5.4 c6.4
      B  | b5.4 d#6.4 f#6.8`),
    c: bars(`
      Em | b5.2 e6.2 b5.2 g5.2 e6.4 b5.4
      F  | c6.2 f6.2 c6.2 a5.2 f6.4 c6.4
      Em | b5.2 e6.2 b5.2 g5.2 g6.4 e6.4
      D  | a5.2 d6.2 a5.2 f#5.2 f#6.4 d6.4
      C  | g5.2 c6.2 g5.2 e5.2 e6.4 c6.4
      D  | a5.2 d6.2 a5.2 f#5.2 d6.4 f#6.4
      B  | b5.2 r.2 f#5.2 r.2 b5.2 r.2 d#6.4
      B  | f#6.4 d#6.4 b5.8`),
  },
  form: [
    ['b', { only: 4, voice: 'bell', drums: PULSE, bass: 'hold', arpeggio: 'tick', calm: true }], ['a', { drums: ROCK, bass: 'drive' }], ['a', { harmony: true }],
    ['b', { voice: 'brass', harmony: true }], ['c'], ['b', { voice: 'synth', drums: HALF, bass: 'gallop' }], ['a', { harmony: true }], ['c', { voice: 'synth', harmony: true }],
  ],
});

export const BATTLE_TUNES = { coastal, snow, desert, cavern, blossom, rooftop, challenge, decider };
