import { bars, compose } from './score.js';

// The tunes of the battles: one for each place, and those for special matches.
// All were written for this app. Each opens once with an introduction, then
// builds up to a refrain, falls back, and comes back higher.

const LIFT = { quiet: 0.5, rise: 2, build: 2, fill: 'stop' };

/** 海風アリーナ: open sky, and a wind from behind. */
const coastal = compose({
  level: 1, tempo: 170, voice: 'lead', bass: 'drive', guitar: ['X..x..X...x..X..', 'X..x..X...X.x.x.'], arpeggio: ['pluck', 'fast'], pad: 'warm', drums: 'drive',
  parts: {
    intro: bars(`
      G  | r.16
      A  | r.16
      Bm | r.8 f#5.2 a5.2 b5.4
      A  | c#6.6 b5.2 a5.2 b5.2 c#6.4`),
    a: bars(`
      Bm | f#5.4 b5.2 c#6.2 d6.3 c#6.3 b5.2
      G  | d6.6 b5.2 g5.4 a5.2 b5.2
      D  | a5.3 f#5.3 a5.2 d6.6 e6.2
      A  | c#6.6 b5.2 a5.6 r.2
      Bm | f#5.4 b5.2 c#6.2 d6.3 e6.3 f#6.2
      G  | g6.6 d6.2 b5.4 d6.4
      Em | e6.3 d6.3 b5.2 g5.3 b5.3 e6.2
      A  | c#6.2 e6.2 a5.4 e6.8`),
    b: bars(`
      G  | b5.10 a5.2 b5.4
      A  | c#6.10 b5.2 c#6.4
      F#m| a5.4 c#6.4 f#6.6 e6.2
      Bm | d6.6 c#6.2 b5.8
      Em | g5.4 b5.4 e6.8
      F#m| a5.4 c#6.4 f#6.8
      G  | b5.2 d6.2 g6.4 b5.2 d6.2 g6.4
      A  | a6.4 g6.2 e6.2 c#6.2 e6.2 a6.4`),
    c: bars(`
      G  | d6.3 g6.3 f#6.2 d6.2 b5.2 d6.4
      A  | e6.3 a6.3 g6.2 e6.2 c#6.2 e6.4
      F#m| f#6.6 e6.2 c#6.4 a5.4
      Bm | d6.3 c#6.3 b5.2 f#6.6 r.2
      G  | d6.3 g6.3 f#6.2 g6.4 b5.4
      A  | a6.6 g6.2 e6.4 c#6.4
      D  | f#6.3 e6.3 d6.2 a5.4 d6.4
      A  | e6.2 f#6.2 e6.2 c#6.2 a5.8`),
    d: bars(`
      Bm | b5.2 f#5.2 b5.2 d6.2 c#6.2 b5.2 a5.2 b5.2
      G  | b5.2 g5.2 b5.2 d6.2 g6.2 f#6.2 d6.2 b5.2
      A  | c#6.2 a5.2 c#6.2 e6.2 a6.2 g6.2 e6.2 c#6.2
      Bm | d6.3 c#6.3 b5.2 f#6.8`),
  },
  form: [
    ['intro', { boom: true, sweep: [350, 16000], drums: 'pulse', guitar: 'X...............', rise: 2, fill: 'roll' }],
    ['a', { boom: true, again: true, quiet: 0.8 }], ['a', { harmony: true, quiet: 0.88, stab: ['brass', '......x.......X.'] }],
    ['b', { voice: 'strings', drums: 'half', guitar: 'X...............', bass: 'eighths', arpeggio: ['bell', 'climb'], ...LIFT }],
    ['c', { voice: 'solo', harmony: true, drums: 'chorus', bass: 'eighths', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], boom: true, fill: 'roll' }],
    ['d', { voice: 'solo', drums: 'fast', guitar: 'x.mmx.mmx.mmx.mm', bass: 'riff' }],
    ['b', { only: 4, quiet: 0.45, voice: 'bell', drums: 'heart', guitar: null, bass: 'hold', pad: 'choir', arpeggio: ['bell', 'tick'], calm: true }],
    ['c', { voice: 'synth', harmony: true, up: 2, drums: 'fast', bass: 'eighths', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], stab: ['brass', 'X.....x...X.....'], boom: true, fill: 'stop', rise: 1 }],
  ],
});

/** 雪明かりの峠: ice in the air, and a fast heart under it. */
const snow = compose({
  level: 1, tempo: 174, voice: 'bell', bass: 'break', bassVoice: 'synth', arpeggio: ['bell', 'wave'], pad: 'warm', drums: 'breaks',
  parts: {
    a: bars(`
      Em7  | b5.6 g5.2 e5.4 f#5.4
      Cmaj7| g5.10 r.2 g5.2 a5.2
      G    | b5.6 d6.2 g5.4 b5.4
      D    | a5.10 r.2 f#5.2 a5.2
      Em7  | b5.6 e6.2 d6.4 b5.4
      Cmaj7| c6.6 b5.2 g5.8
      Am7  | a5.4 c6.4 e6.6 d6.2
      Bm7  | b5.6 a5.2 f#5.8`),
    b: bars(`
      Am7  | c6.12 b5.4
      Bm7  | d6.12 a5.4
      Cmaj7| e6.8 b5.8
      D    | f#6.6 e6.2 d6.8
      Am7  | c6.4 e6.4 a5.8
      Bm7  | b5.4 d6.4 f#6.8
      Cmaj7| g6.6 f#6.2 e6.4 b5.4
      B    | d#6.4 f#6.4 b5.8`),
    c: bars(`
      Cmaj7| e6.4 g6.4 r.2 g6.2 f#6.2 e6.2
      D    | d6.4 f#6.4 r.2 f#6.2 e6.2 d6.2
      Bm7  | b5.4 d6.4 f#6.6 a6.2
      Em   | g6.6 f#6.2 e6.8
      C    | e6.4 g6.4 r.2 c6.2 d6.2 e6.2
      D    | f#6.6 d6.2 a5.4 d6.4
      G    | b5.3 d6.3 g6.2 f#6.4 d6.4
      B    | d#6.6 f#6.2 b5.8`),
  },
  form: [
    ['a', { only: 4, boom: true, silent: true, drums: 'water', bass: 'hold', sweep: [600, 16000], pad: 'choir', ...LIFT }],
    ['a', { boom: true, again: true, quiet: 0.8 }], ['a', { voice: 'lead', harmony: true, quiet: 0.88, stab: ['synth', 'x.....x.........'], rise: 1 }],
    ['c', { voice: 'synth', harmony: true, boom: true, guitar: 'X.........X.....', fill: 'roll' }],
    ['b', { voice: 'flute', drums: 'water', bass: 'hold', pad: 'choir', arpeggio: ['bell', 'slow'], sweep: [900, 14000], ...LIFT }],
    ['c', { voice: 'solo', harmony: true, boom: true, guitar: ['X..x..X...X..x..', 'X..x..X...x.x.x.'], bass: 'eighths', bassVoice: 'pick', drums: 'fast' }],
    ['c', { voice: 'synth', harmony: true, up: 2, boom: true, guitar: 'X.........X.....', stab: ['synth', 'x.....x...x.....'], fill: 'stop', rise: 2 }],
  ],
});

/** 夕焼けの荒野: a duel at dusk, with a flat second step. */
const desert = compose({
  level: 1, tempo: 152, voice: 'koto', bass: 'riff', guitar: ['0mm1mm0m4.1.0.mm', '0mm1mm0m5.4.1.0.'], arpeggio: ['koto', 'tick'], pad: 'warm', drums: 'hunt',
  parts: {
    riff: bars(`
      A  | r.16
      A  | r.16
      A  | r.16
      A  | r.10 e5.2 a5.2 bb5.2`),
    a: bars(`
      A  | a5.3 a5.1 bb5.2 c#6.4 d6.1 c#6.1 bb5.2 a5.2
      Bb | d6.3 f6.3 e6.2 d6.4 bb5.4
      A  | a5.3 a5.1 bb5.2 c#6.4 e6.1 d6.1 c#6.2 e6.2
      Gm | d6.6 bb5.2 g5.4 bb5.4
      A  | e6.3 e6.1 f6.2 e6.4 d6.1 c#6.1 d6.2 e6.2
      Bb | f6.3 d6.3 bb5.2 d6.4 f6.4
      Gm | g6.3 f6.3 d6.2 bb5.3 d6.3 g5.2
      A  | c#6.2 d6.1 c#6.1 bb5.2 a5.2 e6.8`),
    b: bars(`
      Dm | d6.12 e6.1 d6.1 c6.2
      Dm | a5.12 r.4
      Bb | f6.8 d6.4 bb5.4
      A  | c#6.10 d6.2 e6.4
      Gm | bb5.6 d6.2 g6.8
      Dm | f6.6 e6.2 d6.8
      Bb | d6.4 f6.4 bb5.4 d6.4
      A  | e6.12 r.4`),
    c: bars(`
      Dm | a5.4 d6.2 e6.2 f6.6 e6.2
      C  | g6.6 e6.2 c6.8
      Bb | d6.4 f6.2 g6.2 f6.6 d6.2
      A  | e6.3 f6.1 e6.2 d6.2 c#6.8
      Dm | a5.4 d6.2 e6.2 f6.3 g6.3 a6.2
      F  | a6.6 f6.2 c6.4 f6.4
      Gm | g6.3 f6.3 d6.2 bb5.4 d6.4
      A  | c#6.3 d6.1 e6.4 a5.8`),
  },
  form: [
    ['riff', { boom: true, drums: 'taiko', rise: 2, fill: 'stop' }],
    ['a', { boom: true, again: true, quiet: 0.8, guitar: ['X.mmmmX.mmX.mmmm', 'X.mmmmX.X.X.mmmm'] }],
    ['a', { harmony: true, quiet: 0.88, guitar: ['X.mmmmX.mmX.mmmm', 'X.mmmmX.X.X.mmmm'], stab: ['brass', 'x.....x...x.....'] }],
    ['c', { voice: 'solo', harmony: true, drums: 'gallop', bass: 'gallop', guitar: 'X.mmX.mmX.mmX.mm', arpeggio: ['koto', 'fast'], boom: true }],
    ['riff', { drums: 'hunt', stab: ['brass', ['X...............', 'X.......X.X.....']] }],
    ['b', { voice: 'flute', drums: 'taiko', bass: 'hold', guitar: null, pad: 'choir', ...LIFT }],
    ['c', { voice: 'brass', harmony: true, drums: 'double', bass: 'gallop', guitar: 'X.mmX.mmX.mmX.mm', arpeggio: ['koto', 'fast'], boom: true, fill: 'stop' }],
  ],
});

/** 水晶の洞窟: drops of light over something large that moves below. */
const cavern = compose({
  level: 1, tempo: 142, voice: 'bell', bass: 'growl', bassVoice: 'growl', arpeggio: ['bell', 'drops'], pad: 'choir', drums: 'drop',
  parts: {
    a: bars(`
      Fm  | c6.3 ab5.3 f5.2 r.2 c6.2 eb6.4
      Db  | db6.6 c6.2 ab5.8
      Eb  | bb5.3 g5.3 eb5.2 r.2 bb5.2 db6.4
      C   | c6.6 bb5.2 g5.8
      Fm  | c6.3 ab5.3 f5.2 r.2 f6.2 eb6.4
      Db  | f6.6 eb6.2 db6.4 ab5.4
      Bbm | db6.4 f6.4 r.2 eb6.2 db6.4
      C   | e6.6 g5.2 c6.8`),
    b: bars(`
      Db  | ab5.10 f5.2 ab5.4
      Eb  | g5.10 eb5.2 g5.4
      Cm  | eb6.6 d6.2 c6.8
      Fm  | ab5.6 g5.2 f5.8
      Db  | f6.6 eb6.2 db6.8
      Eb  | eb6.6 f6.2 g6.8
      C   | e6.2 c6.2 g5.2 c6.2 e6.2 g6.2 c6.4
      C   | g6.4 e6.4 c6.4 e6.4`),
    c: bars(`
      Fm  | f6.2 r.2 f6.1 eb6.1 c6.2 r.2 eb6.2 f6.4
      Fm  | ab6.4 f6.2 c6.2 r.2 eb6.2 f6.4
      Db  | f6.2 r.2 f6.1 eb6.1 db6.2 r.2 ab5.2 db6.4
      Eb  | eb6.4 g6.2 eb6.2 r.2 bb5.2 eb6.4
      Fm  | f6.2 r.2 f6.1 g6.1 ab6.2 r.2 g6.2 f6.4
      Ab  | eb6.6 c6.2 ab5.4 c6.4
      Bbm | db6.3 f6.3 bb5.2 db6.4 f6.4
      C   | e6.2 r.2 e6.2 g6.2 c6.8`),
  },
  form: [
    ['a', { only: 4, quiet: 0.5, boom: true, drums: 'water', bass: 'hold', calm: true }],
    ['a', { boom: true, again: true, quiet: 0.8, drums: 'half', arpeggio: ['bell', 'climb'] }],
    ['b', { quiet: 0.5, voice: 'strings', drums: 'heart', bass: 'hold', arpeggio: ['pluck', 'three'], sweep: [500, 14000], rise: 4, build: 4, fill: 'stop' }],
    ['c', { voice: 'synth', boom: true, guitar: ['X.....x..X..x...', 'X.....x..X..X...'], stab: ['synth', '....x.......x...'] }],
    ['c', { voice: 'solo', harmony: true, guitar: ['X.....x..X..x...', 'X.....x..X..X...'], arpeggio: ['pluck', 'fast'], fill: 'roll' }],
    ['a', { quiet: 0.5, voice: 'bell', drums: 'water', bass: 'hold', calm: true, rise: 2 }],
    ['c', { voice: 'synth', harmony: true, boom: true, drums: 'rock', bass: 'eighths', bassVoice: 'pick', guitar: ['X.mmX.mmX.mmX.mm', 'X.mmX.mmX.X.X.mm'], arpeggio: ['pluck', 'fast'], fill: 'stop' }],
  ],
});

/** 花あかりの川辺: plucked strings and a flute on the old Japanese scale, over loud guitars. */
const blossom = compose({
  level: 1, tempo: 160, voice: 'koto', bass: 'drive', guitar: ['X..x..X.....x.x.', 'X..x..X...X.x...'], arpeggio: ['koto', 'tick'], pad: 'warm', drums: 'rock',
  parts: {
    a: bars(`
      Am | a5.2 b5.2 c6.4 e6.3 c6.3 b5.2
      F  | a5.6 f5.2 r.2 a5.2 c6.4
      G  | b5.2 c6.2 d6.4 g6.3 d6.3 b5.2
      Em | b5.6 g5.2 e5.8
      Am | a5.2 b5.2 c6.4 e6.3 f6.3 e6.2
      F  | c6.6 a5.2 f5.4 a5.4
      Dm | d6.3 f6.3 a6.2 f6.4 d6.4
      E  | e6.4 g#5.2 b5.2 e6.8`),
    b: bars(`
      Dm | a5.10 bb5.1 a5.1 f5.4
      Am | e6.10 d6.2 c6.4
      Bb | d6.6 f6.2 bb5.8
      Am | c6.6 b5.2 a5.8
      Dm | f6.10 e6.2 d6.4
      F  | c6.6 a5.2 f6.8
      Bb | d6.4 f6.4 bb5.4 d6.4
      E  | e6.4 b5.4 g#5.4 b5.4`),
    c: bars(`
      F  | c6.3 f6.3 e6.2 c6.4 a5.4
      G  | d6.3 g6.3 f6.2 d6.4 b5.4
      Em | e6.4 b5.2 d6.2 e6.4 g6.4
      Am | e6.6 d6.2 c6.2 b5.2 a5.4
      F  | c6.3 f6.3 g6.2 a6.6 f6.2
      G  | g6.4 d6.2 b5.2 d6.4 g6.4
      Am | e6.3 c6.3 a5.2 c6.4 e6.4
      E  | b5.4 e6.4 g#6.6 r.2`),
    d: bars(`
      Am | a5.1 b5.1 c6.2 b5.1 c6.1 e6.2 f6.2 e6.2 c6.2 b5.2
      Am | a5.1 b5.1 c6.2 b5.1 c6.1 e6.2 a6.4 e6.4
      F  | f6.1 e6.1 c6.2 b5.1 c6.1 a5.2 f5.2 a5.2 c6.2 f6.2
      E  | e6.2 b5.2 g#5.2 b5.2 e6.8`),
  },
  form: [
    ['a', { only: 4, quiet: 0.7, boom: true, drums: 'taiko', guitar: null, bass: 'hold', pad: 'choir', rise: 2, fill: 'roll' }],
    ['a', { boom: true, again: true, quiet: 0.8 }], ['a', { voice: 'flute', harmony: true, quiet: 0.88, arpeggio: ['koto', 'fast'], drums: 'hunt' }],
    ['b', { voice: 'flute', drums: 'half', guitar: 'X...............', bass: 'hold', ...LIFT }],
    ['c', { voice: 'solo', harmony: true, drums: 'chorus', bass: 'eighths', arpeggio: ['koto', 'fast'], boom: true }],
    ['d', { drums: 'taiko', bass: 'riff', guitar: 'x..x..x.x..x..x.' }], ['d', { harmony: true, drums: 'fast', bass: 'riff', guitar: 'X.mmX.mmX.mmX.mm', fill: 'stop', rise: 1 }],
    ['c', { voice: 'synth', harmony: true, up: 2, drums: 'fast', bass: 'eighths', arpeggio: ['koto', 'fast'], boom: true, fill: 'roll' }],
  ],
});

/** 月夜の屋上: neon, and a beat on every step of the stairs. */
const rooftop = compose({
  level: 1, tempo: 128, voice: 'synth', bass: 'octave', bassVoice: 'synth', arpeggio: ['pluck', 'fast'], pad: 'warm', drums: 'house',
  parts: {
    a: bars(`
      Gm7   | g5.3 bb5.3 d6.4 r.2 c6.2 bb5.2
      Ebmaj7| g5.3 bb5.3 d6.6 eb6.2 d6.2
      Bb    | f5.3 bb5.3 d6.4 r.2 f6.2 d6.2
      F     | c6.6 a5.2 f5.4 a5.4
      Gm7   | g5.3 bb5.3 d6.4 r.2 g6.2 f6.2
      Ebmaj7| eb6.6 d6.2 bb5.4 g5.4
      Cm7   | eb6.3 d6.3 c6.2 g5.4 c6.4
      D     | d6.2 c6.2 a5.4 f#5.8`),
    b: bars(`
      Cm7 | eb6.10 d6.2 c6.4
      Gm7 | d6.6 bb5.2 g5.8
      Ab  | c6.10 bb5.2 ab5.4
      Eb  | bb5.6 g5.2 eb6.8
      Cm7 | eb6.4 g6.4 f6.4 eb6.4
      Gm7 | d6.6 f6.2 bb5.8
      Ab  | c6.4 eb6.4 ab6.8
      D   | f#6.4 a6.4 d6.8`),
    c: bars(`
      Eb  | g6.3 f6.3 eb6.2 bb5.4 eb6.4
      F   | f6.3 eb6.3 c6.2 a5.4 f6.4
      Dm7 | f6.6 d6.2 r.2 a5.2 c6.2 d6.2
      Gm  | d6.6 bb5.2 g5.8
      Eb  | g6.3 f6.3 eb6.2 g6.4 eb6.4
      F   | f6.3 g6.3 a6.2 f6.4 c6.4
      Gm  | bb5.2 d6.2 g6.4 r.2 f6.2 d6.4
      D   | f#6.6 d6.2 a5.8`),
  },
  form: [
    ['a', { boom: true, silent: true, sweep: [250, 15000], rise: 2, build: 2, fill: 'stop' }],
    ['a', { boom: true, again: true, quiet: 0.8 }], ['a', { harmony: true, quiet: 0.88, stab: ['synth', '..x..x....x..x..'], rise: 1 }],
    ['c', { voice: 'lead', harmony: true, boom: true, stab: ['synth', 'x..x..x...x..x..'], guitar: 'X...............' }],
    ['b', { quiet: 0.5, voice: 'bell', drums: 'heart', bass: 'hold', pad: 'strings', arpeggio: ['pluck', 'three'], sweep: [450, 15000], rise: 4, build: 4, fill: 'stop' }],
    ['c', { harmony: true, boom: true, stab: ['synth', 'x..x..x...x..x..'], arpeggio: ['pluck', 'wave'] }],
    ['c', { voice: 'solo', harmony: true, up: 2, boom: true, stab: ['synth', 'x..x..x...x..x..'], guitar: ['X..x..X...X.....', 'X..x..X...x.x.x.'], fill: 'roll' }],
  ],
});

/** 勝ち抜きチャレンジ: a march that gathers everyone on its way. */
const challenge = compose({
  level: 1, tempo: 160, voice: 'brass', bass: 'gallop', guitar: 'X.mmX.mmX.mmX.mm', arpeggio: ['bow', 'engine'], pad: 'strings', drums: 'march',
  parts: {
    a: bars(`
      Cm | c5.3 g5.3 c6.6 r.1 d6.1 eb6.2
      Ab | eb6.3 d6.3 c6.2 ab5.8
      Bb | bb5.3 f5.3 bb5.6 r.1 c6.1 d6.2
      Gm | d6.3 bb5.3 g5.10
      Cm | c6.3 g5.3 c6.6 r.1 d6.1 eb6.2
      Ab | eb6.3 f6.3 g6.2 eb6.4 c6.4
      Fm | f6.3 eb6.3 c6.2 ab5.4 f6.4
      G  | d6.6 b5.2 g5.8`),
    b: bars(`
      Ab | c6.10 bb5.2 ab5.4
      Eb | g5.10 ab5.2 bb5.4
      Fm | ab5.6 c6.2 f6.8
      Cm | eb6.6 d6.2 c6.8
      Ab | c6.4 eb6.4 ab6.8
      Bb | bb5.4 d6.4 f6.8
      G  | d6.2 g5.2 b5.2 d6.2 f6.2 d6.2 b5.2 d6.2
      G  | g6.4 f6.4 d6.4 b5.4`),
    c: bars(`
      Eb | g5.4 bb5.4 eb6.6 f6.2
      Bb | f6.4 d6.2 bb5.2 d6.8
      Cm | eb6.4 g6.4 g6.2 f6.2 eb6.4
      Ab | c6.6 eb6.2 ab5.8
      Eb | g5.4 bb5.4 eb6.4 g6.4
      Bb | f6.3 g6.3 f6.2 d6.4 bb5.4
      Fm | ab6.6 g6.2 f6.4 c6.4
      G  | g6.4 f6.2 d6.2 b5.4 d6.4`),
  },
  form: [
    ['a', { only: 4, boom: true, silent: true, drums: 'taiko', guitar: null, bass: 'eighths', rise: 2, fill: 'roll' }],
    ['a', { boom: true, again: true, quiet: 0.8 }], ['a', { voice: 'lead', harmony: true, quiet: 0.88, drums: 'gallop', stab: ['brass', 'X.....x.X.......'] }],
    ['c', { voice: 'strings', harmony: true, drums: 'chorus', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], bass: 'eighths', stab: ['brass', '......x.......X.'], boom: true }],
    ['b', { voice: 'strings', drums: 'heart', guitar: null, bass: 'hold', pad: 'choir', ...LIFT }],
    ['a', { voice: 'solo', harmony: true, drums: 'double', stab: ['brass', 'X.....x.X.......'], boom: true }],
    ['c', { voice: 'brass', harmony: true, up: 2, drums: 'fast', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], bass: 'eighths', arpeggio: ['bow', 'fast'], pad: 'choir', boom: true, fill: 'stop' }],
  ],
});

/** The third game of 二本先取: a choir, two feet on the pedals, and nothing after this one. */
const decider = compose({
  level: 1, tempo: 184, voice: 'lead', bass: 'gallop', guitar: ['X.mmmmX.mmmmX.mm', 'X.mmmmX.X.X.X.mm'], arpeggio: ['bow', 'fast'], pad: 'choir', drums: 'gallop',
  parts: {
    a: bars(`
      Em | e6.2 b5.1 e6.1 f#6.2 g6.4 f#6.2 e6.4
      Em | d6.2 b5.1 d6.1 e6.2 b5.10
      C  | e6.2 c6.1 e6.1 f#6.2 g6.4 e6.2 c6.4
      D  | d6.2 a5.1 d6.1 e6.2 f#6.10
      Em | g6.2 e6.1 g6.1 a6.2 b6.4 a6.2 g6.4
      G  | d6.3 g6.3 b5.2 d6.4 g6.4
      Am | a6.3 g6.3 e6.2 c6.4 e6.4
      B  | d#6.4 f#6.4 b5.8`),
    b: bars(`
      Em | b5.12 g5.4
      F  | a5.8 c6.8
      Em | b5.6 e6.2 g6.8
      F  | f6.6 e6.2 c6.8
      Am | c6.4 e6.4 a6.8
      Em | g6.6 f#6.2 e6.8
      F  | c6.2 f6.2 a5.2 c6.2 f6.2 e6.2 c6.2 a5.2
      B  | b5.2 d#6.2 f#6.4 b5.2 d#6.2 f#6.4`),
    c: bars(`
      C  | g6.8 e6.4 c6.4
      D  | f#6.8 d6.4 a5.4
      Bm | d6.6 f#6.2 b5.4 d6.4
      Em | e6.12 f#6.2 g6.2
      C  | g6.6 a6.2 g6.4 e6.4
      D  | f#6.6 g6.2 a6.8
      G  | g6.6 f#6.2 d6.4 b5.4
      B  | d#6.6 e6.2 f#6.8`),
    d: bars(`
      Em | r.16
      Em | r.16
      Em | r.8 e6.2 g6.2 b6.4
      F  | a6.2 f6.2 c6.2 a5.2 c6.8`),
  },
  form: [
    ['c', { only: 4, quiet: 0.45, boom: true, voice: 'bell', drums: 'heart', guitar: null, bass: 'hold', arpeggio: ['bell', 'tick'], calm: true, rise: 4, build: 2 }],
    ['d', { boom: true, drums: 'double', bass: 'riff', guitar: ['0mm3mm0m1.0.mm3.', '0mm3mm0m6.5.3.1.'], fill: 'stop' }],
    ['a', { boom: true, again: true, quiet: 0.8 }], ['a', { voice: 'solo', harmony: true, quiet: 0.88, stab: ['brass', 'X.....x.........'] }],
    ['c', { voice: 'strings', harmony: true, drums: 'chorus', bass: 'eighths', guitar: ['X.......X.......', 'X.......X...x.x.'], boom: true, fill: 'roll' }],
    ['d', { drums: 'double', bass: 'riff', guitar: ['0mm3mm0m1.0.mm3.', '0mm3mm0m6.5.3.1.'], stab: ['brass', ['X.......x.......', 'X.......X.X.X.X.']], voice: 'solo' }],
    ['b', { voice: 'strings', drums: 'half', bass: 'hold', guitar: 'X...............', arpeggio: ['bell', 'climb'], ...LIFT }],
    ['c', { voice: 'solo', harmony: true, up: 2, drums: 'double', bass: 'gallop', guitar: 'X.mmX.mmX.mmX.mm', stab: ['brass', 'X.......X.......'], boom: true, fill: 'stop' }],
  ],
});

/** Any match without a place of its own: a riff, a run-up and a refrain. */
const battle = compose({
  level: 1, tempo: 164, voice: 'lead', bass: 'drive', guitar: ['X..x..X.mmX.mmmm', 'X..x..X.mmX.X.mm'], arpeggio: ['pluck', 'fast'], pad: 'warm', drums: 'drive',
  parts: {
    riff: bars(`
      Dm | r.16
      Dm | r.16
      Dm | r.16
      Dm | r.8 a5.2 c6.2 d6.4`),
    a: bars(`
      Dm | d5.3 a5.3 g5.2 f5.3 e5.3 d5.2
      Dm | a5.6 g5.2 f5.2 g5.2 a5.4
      Bb | bb5.3 a5.3 f5.2 d5.3 f5.3 bb5.2
      C  | c6.6 bb5.2 a5.2 g5.2 e5.4
      Dm | f5.3 d5.3 f5.2 a5.3 g5.3 f5.2
      F  | c6.6 a5.2 f5.2 a5.2 c6.4
      Gm | d6.3 bb5.3 g5.2 bb5.3 d6.3 g6.2
      A  | e6.4 c#6.2 a5.2 c#6.2 e6.6`),
    b: bars(`
      Bb | d6.10 c6.2 d6.4
      C  | e6.10 d6.2 e6.4
      Am | c6.6 a5.2 e6.8
      Dm | f6.6 e6.2 d6.8
      Bb | d6.4 f6.4 bb5.6 a5.2
      C  | g5.4 c6.4 e6.8
      A  | c#6.2 a5.2 e5.2 a5.2 c#6.2 e6.2 a6.4
      A7 | g6.2 e6.2 c#6.2 e6.2 a5.8`),
    c: bars(`
      Bb | f6.6 d6.2 r.2 d6.2 f6.4
      C  | e6.6 c6.2 r.2 c6.2 e6.4
      Dm | d6.3 e6.3 f6.2 a6.6 g6.2
      F  | f6.4 e6.2 c6.2 a5.4 c6.4
      Bb | d6.3 f6.3 d6.2 bb5.4 d6.4
      C  | g6.6 e6.2 c6.4 e6.4
      Dm | f6.3 e6.3 d6.2 a5.4 d6.4
      A  | c#6.4 e6.4 a6.6 r.2`),
  },
  form: [
    ['riff', { boom: true, bass: 'riff', guitar: ['0mm3mm5mmm0m3.2.', '0mm3mm5mmm8.7.5.'], drums: 'pulse', arpeggio: null, sweep: [700, 18000], rise: 2, fill: 'roll' }],
    ['a', { boom: true, again: true, quiet: 0.8 }], ['a', { voice: 'solo', harmony: true, quiet: 0.88, stab: ['brass', 'X..x..X.........'] }],
    ['b', { voice: 'strings', drums: 'half', bass: 'eighths', guitar: 'X...............', arpeggio: ['bell', 'climb'], ...LIFT }],
    ['c', { voice: 'synth', harmony: true, drums: 'chorus', bass: 'eighths', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], boom: true, fill: 'roll' }],
    ['riff', { bass: 'riff', guitar: ['0mm3mm5mmm0m3.2.', '0mm3mm5mmm8.7.5.'], drums: 'double', stab: ['brass', ['X..x..X.........', 'X..x..X...X.X.X.']], arpeggio: null, fill: 'stop' }],
    ['c', { voice: 'solo', harmony: true, up: 2, drums: 'fast', bass: 'eighths', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], stab: ['brass', 'X.....x...X.....'], boom: true, fill: 'stop', rise: 1 }],
  ],
});

/** One side is down to its last Pokémon: no way back, and hardly a breath. */
const lastStand = compose({
  level: 1, tempo: 186, voice: 'lead', bass: 'rush', guitar: ['X.mmX.mmX.mmX.X.', 'X.mmX.mmX.X.X.mm'], arpeggio: ['bow', 'fast'], pad: 'strings', drums: 'fast',
  parts: {
    intro: bars(`
      Bm | r.16
      Bm | r.16
      C  | r.16
      F# | r.8 f#5.2 a#5.2 c#6.4`),
    a: bars(`
      Bm | b5.2 r.1 b5.1 c#6.2 d6.4 c#6.2 b5.4
      Bm | f#5.2 r.1 f#5.1 a5.2 b5.4 a5.2 f#5.4
      G  | d6.2 r.1 d6.1 e6.2 g6.4 e6.2 d6.4
      A  | c#6.2 r.1 c#6.1 d6.2 e6.4 c#6.2 a5.4
      Bm | b5.2 r.1 b5.1 c#6.2 d6.4 e6.2 f#6.4
      D  | a6.6 f#6.2 d6.4 f#6.4
      Em | g6.3 e6.3 b5.2 g6.3 f#6.3 e6.2
      F# | f#6.4 e6.2 c#6.2 a#5.4 c#6.4`),
    b: bars(`
      G  | d6.6 b5.2 d6.4 g6.4
      A  | e6.6 c#6.2 a5.4 e6.4
      F#m| c#6.6 a5.2 c#6.4 f#6.4
      Bm | d6.6 c#6.2 b5.8
      G  | b5.3 d6.3 g6.2 f#6.3 d6.3 b5.2
      A  | c#6.3 e6.3 a6.2 g6.3 e6.3 c#6.2
      F# | f#6.10 e6.2 c#6.4
      F# | a#5.2 c#6.2 e6.2 c#6.2 f#6.8`),
    c: bars(`
      Bm | f#5.12 b5.4
      C  | g5.12 c6.4
      Bm | f#5.4 b5.4 d6.8
      C  | e6.6 d6.2 c6.8
      Em | b5.4 e6.4 g6.8
      Em | f#6.6 e6.2 b5.8
      F# | a#5.2 c#6.2 f#6.4 a#5.2 c#6.2 f#6.4
      F# | e6.2 c#6.2 e6.2 c#6.2 a#5.2 c#6.2 e6.2 f#6.2`),
  },
  form: [
    ['intro', { boom: true, drums: 'heart', guitar: 'X.......X.....X.', stab: ['brass', ['X.......X.....X.', 'X.......X.X.X.X.']], rise: 2, build: 1, fill: 'stop' }],
    ['a', { boom: true, again: true, quiet: 0.8 }], ['a', { voice: 'solo', harmony: true, drums: 'double', stab: ['brass', 'X...............'] }],
    ['b', { voice: 'synth', harmony: true, drums: 'chorus', bass: 'eighths', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], boom: true, fill: 'stop' }],
    ['c', { voice: 'strings', drums: 'half', bass: 'eighths', guitar: 'X.......X.....X.', pad: 'choir', arpeggio: ['bow', 'engine'], ...LIFT }],
    ['b', { voice: 'solo', harmony: true, up: 2, bass: 'eighths', guitar: ['X.....X...X.....', 'X.....X...X.x.x.'], stab: ['brass', 'X.....x...X.....'], boom: true, fill: 'stop', rise: 1 }],
  ],
});

export const BATTLE_TUNES = { coastal, snow, desert, cavern, blossom, rooftop, challenge, decider, battle, lastStand };
