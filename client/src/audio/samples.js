// The raw material of the music: drums, plucked strings and the echo of a hall.
// Each is worked out once as a list of numbers and then only played back, which
// costs a phone much less than building it from oscillators for every beat.

const TAU = Math.PI * 2;
const dies = (i, rate, seconds) => Math.exp((-6.9 * i) / (rate * seconds)); // 60 dB quieter after `seconds`
const drive = (value, amount) => Math.tanh(value * amount) / Math.tanh(amount);

/** Noise that is the same every time, so that a tune always sounds alike. */
function noiseMaker(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return state / 2147483648;
  };
}

function make(rate, seconds, at) {
  const samples = new Float32Array(Math.ceil(rate * seconds));
  for (let i = 0; i < samples.length; i += 1) samples[i] = at(i);
  // The last moments fade out, so that no sound ends in a click.
  const tail = Math.min(samples.length, Math.round(rate * 0.01));
  for (let i = 0; i < tail; i += 1) samples[samples.length - 1 - i] *= i / tail;
  return samples;
}

function loudest(samples, peak = 1) {
  let top = 0;
  for (const value of samples) top = Math.max(top, Math.abs(value));
  if (top > 0) for (let i = 0; i < samples.length; i += 1) samples[i] *= peak / top;
  return samples;
}

/** Lets through what lies above (or, with `low`, below) a frequency. */
function filter(rate, hertz, low = false) {
  const share = 1 - Math.exp((-TAU * hertz) / rate);
  let kept = 0;
  return (value) => {
    kept += share * (value - kept);
    return low ? kept : value - kept;
  };
}

/** A tone that slides from one pitch down to another. */
function slide(rate, from, to, seconds) {
  let phase = 0;
  return (i) => {
    phase += (TAU * (to + (from - to) * Math.exp(-i / (rate * seconds)))) / rate;
    return Math.sin(phase);
  };
}

const METAL = [2.0, 3.02, 4.16, 5.43, 6.79, 8.21];

/** The clang of a cymbal: tones that don't belong together, and noise. */
function cymbal(rate, { seconds, dying, base, above, noisy, seed }) {
  const noise = noiseMaker(seed);
  const [first, second] = [filter(rate, above), filter(rate, above)];
  return loudest(make(rate, seconds, (i) => {
    const clang = METAL.reduce((sum, ratio) => sum + Math.sign(Math.sin((TAU * base * ratio * i) / rate)), 0) / METAL.length;
    const strike = 1 + 1.5 * dies(i, rate, 0.05);
    return second(first(clang * (1 - noisy) + noise() * noisy)) * dies(i, rate, dying) * strike;
  }));
}

function drum(rate, { from, to, bend, dying, seconds = dying, noisy = 0, skin = 900, amount = 1.6, seed = 7 }) {
  const tone = slide(rate, from, to, bend);
  const noise = noiseMaker(seed);
  const dull = filter(rate, skin, true);
  return loudest(make(rate, seconds, (i) => drive(tone(i) * dies(i, rate, dying) + dull(noise()) * noisy * dies(i, rate, 0.06), amount)));
}

const DRUMS = {
  kick(rate) {
    const tone = slide(rate, 330, 47, 0.017);
    const noise = noiseMaker(3);
    const click = filter(rate, 2500);
    return loudest(make(rate, 0.32, (i) => drive(tone(i) * dies(i, rate, 0.36) + click(noise()) * 0.5 * dies(i, rate, 0.018), 2.2)));
  },
  snare(rate) {
    const [low, high] = [slide(rate, 300, 186, 0.012), slide(rate, 480, 334, 0.01)];
    const noise = noiseMaker(11);
    const [rattle, bright] = [filter(rate, 1400), filter(rate, 9000, true)];
    return loudest(make(rate, 0.34, (i) => drive(
      low(i) * 0.75 * dies(i, rate, 0.16) + high(i) * 0.35 * dies(i, rate, 0.1) + bright(rattle(noise())) * (0.95 * dies(i, rate, 0.27) + 0.6 * dies(i, rate, 0.03)), 1.9,
    )));
  },
  clap(rate) {
    const noise = noiseMaker(19);
    const [above, below] = [filter(rate, 900), filter(rate, 5200, true)];
    const hands = [0, 0.011, 0.023].map((at) => at * rate);
    return loudest(make(rate, 0.3, (i) => below(above(noise())) * (hands.reduce((sum, at) => sum + (i >= at ? dies(i - at, rate, 0.03) : 0), 0) + (i > hands[2] ? 0.6 * dies(i - hands[2], rate, 0.24) : 0))));
  },
  hat: (rate) => cymbal(rate, { seconds: 0.09, dying: 0.075, base: 1420, above: 7600, noisy: 0.45, seed: 23 }),
  open: (rate) => cymbal(rate, { seconds: 0.42, dying: 0.5, base: 1420, above: 6600, noisy: 0.45, seed: 29 }),
  ride: (rate) => cymbal(rate, { seconds: 0.8, dying: 1.1, base: 1130, above: 5200, noisy: 0.2, seed: 31 }),
  crash: (rate) => cymbal(rate, { seconds: 2, dying: 2.2, base: 910, above: 3300, noisy: 0.7, seed: 37 }),
  shaker(rate) {
    const noise = noiseMaker(41);
    const above = filter(rate, 6000);
    return loudest(make(rate, 0.09, (i) => above(noise()) * Math.min(1, i / (rate * 0.018)) * dies(i, rate, 0.12)));
  },
  rim: (rate) => loudest(make(rate, 0.09, (i) => drive((Math.sin((TAU * 1720 * i) / rate) + 0.7 * Math.sin((TAU * 830 * i) / rate)) * dies(i, rate, 0.055), 1.4))),
  tom: (rate) => drum(rate, { from: 240, to: 108, bend: 0.05, dying: 0.42, noisy: 1.4, skin: 1800 }),
  taiko: (rate) => drum(rate, { from: 150, to: 62, bend: 0.045, dying: 0.95, noisy: 2.4, skin: 700, amount: 2 }),
  boom: (rate) => drum(rate, { from: 110, to: 31, bend: 0.22, dying: 2.1, seconds: 1.7, noisy: 3, skin: 420, amount: 2.2 }),
};

const STRINGS = {
  // How long the string rings, how bright the pick is, and how fast the high part of the tone goes.
  open: { seconds: 2.2, rings: 5, bright: 5200, dull: 0.32 },
  muted: { seconds: 0.24, rings: 0.3, bright: 2100, dull: 0.5 },
  koto: { seconds: 1.3, rings: 2.4, bright: 9000, dull: 0.16 },
};

/** A plucked string: a burst of noise that goes round and round and gets duller. */
function string(rate, note, { seconds, rings, bright, dull }) {
  const hertz = 440 * 2 ** ((note - 69) / 12);
  const round = Math.max(2, Math.floor(rate / hertz - dull));
  const loss = 10 ** (-3 / (hertz * rings));
  const noise = noiseMaker(note * 97 + 5);
  const pick = filter(rate, bright, true);
  const burst = Array.from({ length: round }, () => pick(noise()));
  const middle = burst.reduce((sum, value) => sum + value, 0) / round;
  const place = Math.max(1, Math.round(round * 0.14)); // Where along the string it is picked.
  const samples = new Float32Array(Math.ceil(rate * seconds));
  for (let i = 0; i < samples.length; i += 1) {
    if (i < round) samples[i] = burst[i] - middle - (burst[(i - place + round) % round] - middle) * 0.9;
    else samples[i] = loss * ((1 - dull) * samples[i - round] + dull * (i > round ? samples[i - round - 1] : 0));
  }
  const tail = Math.round(rate * 0.02);
  for (let i = 0; i < tail; i += 1) samples[samples.length - 1 - i] *= i / tail;
  // The loop is a whole number of samples long, so the rest of the pitch is made up in playing.
  return { samples: loudest(samples), tuning: hertz / (rate / (round + dull)) };
}

/** The echo of a hall, different on either side. */
function hall(rate, seconds) {
  return [53, 59].map((seed) => {
    const noise = noiseMaker(seed);
    const [low, high] = [filter(rate, 5200, true), filter(rate, 260)];
    return make(rate, seconds, (i) => (i < rate * 0.012 ? 0 : high(low(noise())) * dies(i, rate, seconds * 1.05)));
  });
}

const STEP = 3; // semitones between the strings that are worked out; those between are played a little faster or slower

/** Makes each sound when it is first asked for, and keeps it. */
export class Samples {
  constructor(context) {
    this.context = context;
    this.kept = new Map();
  }

  keep(name, build) {
    if (!this.kept.has(name)) this.kept.set(name, build());
    return this.kept.get(name);
  }

  buffer(...channels) {
    const buffer = this.context.createBuffer(channels.length, channels[0].length, this.context.sampleRate);
    channels.forEach((samples, index) => buffer.getChannelData(index).set(samples));
    return buffer;
  }

  drum(name) {
    return this.keep(name, () => this.buffer(DRUMS[name](this.context.sampleRate)));
  }

  /** A crash backwards, which pulls towards the beat that it ends on. */
  get reverse() {
    return this.keep('reverse', () => this.buffer(this.drum('crash').getChannelData(0).slice().reverse()));
  }

  get noise() {
    return this.keep('noise', () => {
      const noise = noiseMaker(71);
      return this.buffer(Float32Array.from({ length: this.context.sampleRate }, noise));
    });
  }

  get hall() {
    return this.keep('hall', () => this.buffer(...hall(this.context.sampleRate, 1.7)));
  }

  /** A string and the speed at which it gives the note. */
  string(kind, note) {
    const near = Math.round(note / STEP) * STEP;
    const { buffer, tuning } = this.keep(`${kind}${near}`, () => {
      const { samples, tuning: rest } = string(this.context.sampleRate, near, STRINGS[kind]);
      return { buffer: this.buffer(samples), tuning: rest };
    });
    return { buffer, speed: tuning * 2 ** ((note - near) / 12) };
  }
}

export const DRUM_NAMES = Object.keys(DRUMS);
