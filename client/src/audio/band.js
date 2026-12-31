import { frequency } from './tracks.js';

/**
 * Plays the notes of one track: the instruments, and the desk that they run
 * into. A song gets a band of its own, so that it can fade out by itself.
 */

// An instrument is one or more `sides` of the stereo picture, each with its
// oscillators as [wave, cents, level]. `tone` is a filter that opens with every
// note: where it starts, how far it opens, where it settles, and in what time.
const VOICES = {
  lead: { bus: 'lead', level: 0.2, attack: 0.006, tone: [1800, 6800, 3400, 0.16], vibrato: 16, sides: [[0, ['sawtooth', 5, 1], ['square', -4, 0.55], ['sawtooth', -1200, 0.4]]] },
  solo: { bus: 'solo', level: 0.38, attack: 0.008, scoop: -90, vibrato: 26, sides: [[0, ['sawtooth', 0, 1], ['square', 3, 0.3]]] },
  synth: { bus: 'lead', level: 0.18, attack: 0.008, tone: [2200, 8200, 4600, 0.2], vibrato: 9, sides: [[-1, ['sawtooth', -14, 1], ['sawtooth', 5, 0.9]], [1, ['sawtooth', 14, 1], ['sawtooth', -5, 0.9]], [0, ['sawtooth', 0, 0.9], ['square', -1200, 0.4]]] },
  brass: { bus: 'lead', level: 0.26, attack: 0.018, tone: [500, 4200, 2300, 0.11], vibrato: 9, scoop: -35, sides: [[-1, ['sawtooth', -8, 1], ['sawtooth', -1200, 0.45]], [1, ['sawtooth', 8, 1], ['sawtooth', -1195, 0.45]]] },
  strings: { bus: 'lead', level: 0.22, attack: 0.045, tone: [1400, 4200, 3300, 0.2], vibrato: 17, release: 0.06, sides: [[-1, ['sawtooth', -9, 1], ['sawtooth', 4, 0.7]], [1, ['sawtooth', 9, 1], ['sawtooth', -1204, 0.6]]] },
  bell: { bus: 'lead', level: 0.2, attack: 0.002, ring: 0.95, sides: [[0, ['sine', 0, 1], ['sine', 1902, 0.42], ['sine', 3480, 0.12]], [-1, ['triangle', 6, 0.3]], [1, ['triangle', -6, 0.3]]] },
  flute: { bus: 'lead', level: 0.2, attack: 0.035, scoop: -130, vibrato: 30, breath: 0.4, sides: [[0, ['sine', 0, 1], ['triangle', 2, 0.42], ['sine', 1200, 0.16]]] },
  organ: { bus: 'lead', level: 0.15, attack: 0.006, vibrato: 14, sides: [[0, ['sine', 0, 1], ['sine', -1200, 0.6]], [-1, ['sine', 702, 0.5], ['sine', 1206, 0.7]], [1, ['sine', 1902, 0.45], ['sine', 2394, 0.4]]] },
  chant: { bus: 'choir', level: 0.78, attack: 0.05, release: 0.08, vibrato: 20, scoop: -60, sides: [[-1, ['sawtooth', -10, 1], ['sawtooth', -1200, 0.8]], [1, ['sawtooth', 10, 1], ['sawtooth', -1204, 0.8]]] },
  koto: { bus: 'lead', level: 0.92, string: 'koto' },
  soft: { bus: 'lead', level: 0.3, attack: 0.03, vibrato: 8, sides: [[0, ['triangle', 0, 1], ['sine', 1200, 0.12]]] },
  pluck: { bus: 'lead', level: 0.32, attack: 0.003, ring: 0.32, tone: [5200, 5200, 700, 0.09], sides: [[0, ['triangle', 0, 1], ['sawtooth', 4, 0.4]]] },
};
const ARPEGGIOS = {
  pluck: { level: 0.12, attack: 0.002, ring: 0.2, tone: [5600, 5600, 700, 0.055], sides: [[0, ['sawtooth', 4, 1], ['square', -5, 0.5]]] },
  bell: { level: 0.12, attack: 0.002, ring: 0.5, sides: [[0, ['sine', 0, 1], ['sine', 1902, 0.3]]] },
  bow: { level: 0.12, attack: 0.007, ring: 0.16, tone: [3600, 3600, 1500, 0.05], sides: [[0, ['sawtooth', -7, 1], ['sawtooth', 7, 0.9]]] },
  koto: { level: 0.312, string: 'koto' },
};
const STABS = {
  brass: { level: 0.085, attack: 0.008, tone: [700, 4600, 1900, 0.09], sides: [[-1, ['sawtooth', -9, 1]], [1, ['sawtooth', 9, 1]]] },
  organ: { level: 0.08, attack: 0.003, release: 0.012, sides: [[-1, ['sine', 0, 1], ['sine', 1200, 0.7]], [1, ['sine', 0, 0.8], ['sine', 1902, 0.5], ['square', 1200, 0.12]]] },
  synth: { level: 0.099, attack: 0.004, tone: [6500, 6500, 1500, 0.08], sides: [[-1, ['sawtooth', -13, 1], ['sawtooth', 4, 0.8]], [1, ['sawtooth', 13, 1], ['sawtooth', -4, 0.8]]] },
};
const PADS = {
  warm: { bus: 'pad', level: 0.063, attack: 0.09, release: 0.12, sides: [[-1, ['sawtooth', -8, 1]], [1, ['sawtooth', 8, 1]]] },
  strings: { bus: 'pad', level: 0.0714, attack: 0.05, release: 0.1, sides: [[-1, ['sawtooth', -10, 1], ['sawtooth', 1204, 0.35]], [1, ['sawtooth', 10, 1], ['sawtooth', 1196, 0.35]]] },
  choir: { bus: 'choir', level: 0.21, attack: 0.1, release: 0.16, vibrato: 13, sides: [[-1, ['sawtooth', -11, 1]], [1, ['sawtooth', 11, 1]]] },
};
const BASSES = {
  pick: { string: 'open', level: 0.62, sub: 0.19 },
  synth: { level: 0.3, sub: 0.19, tone: [2600, 2600, 420, 0.07], wave: 'sawtooth' },
  growl: { level: 0.3, sub: 0.26, tone: [300, 2600, 340, 0.14], wave: 'square', wobble: true },
};
const DRUM_LEVELS = { kick: 0.95, snare: 0.62, clap: 0.4, hat: 0.42, open: 0.4, ride: 0.32, crash: 0.42, shaker: 0.3, rim: 0.4, tom: 0.6, taiko: 0.85, boom: 0.8 };
const DRUM_SIDES = { hat: 1, open: 1, shaker: -1, ride: -1, rim: -1 };
const WET = { snare: 0.24, clap: 0.3, tom: 0.25, taiko: 0.34, crash: 0.2, rim: 0.4, boom: 0.3, open: 0.05 };

const bend = (amount, lean = 0) => Float32Array.from({ length: 1025 }, (_, i) => {
  const x = i / 512 - 1;
  return (Math.tanh(amount * (x + lean)) - Math.tanh(amount * lean)) / Math.tanh(amount);
});

// Straight up to 0.5, and from there on in a bend that ends at 0.8.
const ROUNDED = Float32Array.from({ length: 2049 }, (_, i) => {
  const x = i / 1024 - 1;
  const over = Math.abs(x) - 0.5;
  return over <= 0 ? x : Math.sign(x) * (0.5 + 0.3 * Math.tanh(over / 0.3));
});

export default class Band {
  constructor(context, samples, track) {
    this.context = context;
    this.samples = samples;
    this.beat = 60 / track.tempo;
    this.sources = 0;
    this.output = this.gain(1.35);

    // The whole band goes through one compressor, which holds it together.
    const glue = context.createDynamicsCompressor();
    glue.threshold.value = -9;
    glue.knee.value = 8;
    glue.ratio.value = 2.5;
    glue.attack.value = 0.012;
    glue.release.value = 0.16;
    this.master = this.gain(track.level);
    // The tips of the loudest beats get rounded, so that nothing crackles at full volume.
    const round = context.createWaveShaper();
    round.curve = ROUNDED;
    this.master.connect(glue).connect(this.gain(0.6)).connect(round).connect(this.output);

    // For a sweep, everything but the drums gets muffled and opens up again.
    this.sweep = this.filter('lowpass', 20000);
    this.sweep.connect(this.master);
    // What gives way to the kick for a moment.
    this.duck = this.gain(1);
    this.duck.connect(this.sweep);

    this.hall = this.gain(1);
    const reverb = context.createConvolver();
    reverb.buffer = samples.hall;
    this.hall.connect(reverb).connect(this.gain(0.9, this.master));
    this.echo = this.gain(1);
    this.buildEcho();

    this.drums = this.gain(1, this.master);
    this.drumSides = { [-1]: this.pan(-0.32, this.drums), 0: this.drums, 1: this.pan(0.32, this.drums) };
    this.buses = {
      lead: this.bus(1, this.sweep, 0.55, { hall: 0.2, echo: 0.2 }),
      solo: this.bus(1, this.amplifier(7, 0.17, 0, this.sweep, { hall: 0.22, echo: 0.24 }), 0),
      harmony: this.bus(0.62, this.sweep, 0.75, { hall: 0.24, echo: 0.12 }),
      harmonySolo: this.bus(0.62, this.amplifier(7, 0.17, 0.4, this.sweep, { hall: 0.2, echo: 0.1 }), 0),
      arpeggio: this.bus(1, this.duck, 0.7, { hall: 0.16, echo: 0.2 }),
      stab: this.bus(1, this.duck, 0.75, { hall: 0.26 }),
      pad: this.bus(1, this.filter('lowpass', 2400, this.duck), 0.85, { hall: 0.2 }),
      choir: this.bus(1, this.throat(), 0.8),
    };
    // The same riff on the left and on the right, never quite together.
    this.guitars = [-1, 1].map((side) => this.amplifier(side < 0 ? 15 : 13, 0.125, side * 0.86, this.duck, { hall: 0.07 }));
    const bass = context.createWaveShaper();
    bass.curve = bend(2.6, 0.12);
    bass.connect(this.filter('highpass', 32)).connect(this.filter('lowpass', 3600)).connect(this.gain(0.3, this.duck));
    this.bassBus = bass;

    this.vibrato = context.createOscillator();
    this.vibrato.frequency.value = 5.7;
    this.vibrato.start();
  }

  gain(value, output) {
    const node = this.context.createGain();
    node.gain.value = value;
    if (output) node.connect(output);
    return node;
  }

  filter(type, hertz, output) {
    const node = this.context.createBiquadFilter();
    node.type = type;
    node.frequency.value = hertz;
    if (output) node.connect(output);
    return node;
  }

  pan(side, output) {
    // Old versions of Safari can't place a sound; there it stays in the middle.
    const node = this.context.createStereoPanner?.() ?? this.gain(1);
    if (node.pan) node.pan.value = side;
    node.connect(output);
    return node;
  }

  /** Where instruments go in: left, middle and right. */
  bus(level, output, width, { hall = 0, echo = 0 } = {}) {
    const node = this.gain(level, output);
    if (hall) node.connect(this.gain(hall, this.hall));
    if (echo) node.connect(this.gain(echo, this.echo));
    return width ? { [-1]: this.pan(-width, node), 0: node, 1: this.pan(width, node) } : { [-1]: node, 0: node, 1: node };
  }

  /** An echo that jumps from side to side in time with the tune. */
  buildEcho() {
    const [left, right] = [0, 1].map(() => {
      const delay = this.context.createDelay(1);
      delay.delayTime.value = Math.min(0.95, this.beat * 0.75);
      return delay;
    });
    this.echo.connect(this.filter('highpass', 400)).connect(left);
    left.connect(this.gain(0.6)).connect(right);
    right.connect(this.filter('lowpass', 3600)).connect(this.gain(0.5)).connect(left);
    left.connect(this.pan(-0.8, this.master));
    right.connect(this.pan(0.8, this.master));
  }

  /** An overdriven amplifier and the loudspeaker in front of it. */
  amplifier(amount, level, side, output, { hall = 0, echo = 0 } = {}) {
    const input = this.gain(1);
    const tube = this.context.createWaveShaper();
    tube.curve = bend(amount, 0.06);
    tube.oversample = '2x';
    const body = this.filter('peaking', 750);
    body.gain.value = -4;
    const bite = this.filter('peaking', 2700);
    bite.gain.value = 5;
    const after = this.gain(level);
    input.connect(this.filter('highpass', 85)).connect(tube).connect(this.filter('highpass', 95)).connect(body).connect(bite).connect(this.filter('lowpass', 5200)).connect(this.filter('lowpass', 6200)).connect(after);
    after.connect(side ? this.pan(side, output) : output);
    if (hall) after.connect(this.gain(hall, this.hall));
    if (echo) after.connect(this.gain(echo, this.echo));
    return input;
  }

  /** The shape of an open mouth, which makes saws sing "ah". */
  throat() {
    const input = this.gain(1);
    const output = this.gain(1, this.duck);
    output.connect(this.gain(0.4, this.hall));
    for (const [hertz, narrow, level] of [[720, 5, 1], [1150, 6, 0.7], [2700, 7, 0.35]]) {
      const formant = this.filter('bandpass', hertz);
      formant.Q.value = narrow;
      input.connect(formant).connect(this.gain(level, output));
    }
    return input;
  }

  /** Starts a source, and lets it go when it is over. */
  run(source, at, until) {
    this.sources += 1;
    source.onended = () => { this.sources -= 1; };
    source.start(at);
    source.stop(until);
  }

  /** Everything that `notesAt` can bring. `step` is how long a sixteenth takes. */
  play({ part, note, length = 1, voice, level = 1, ...rest }, at, step) {
    const time = length * step;
    if (part === 'melody') this.sing(VOICES[voice], note, at, time, level);
    else if (part === 'harmony') this.sing(VOICES[voice], note, at + 0.006, time, level, { solo: this.buses.harmonySolo, choir: this.buses.choir }[VOICES[voice].bus] ?? this.buses.harmony);
    else if (part === 'arpeggio') this.sing(ARPEGGIOS[voice], note, at, time, level, { 0: this.buses.arpeggio[rest.side] });
    else if (part === 'stab') this.sing(STABS[voice], note, at, time, level, this.buses.stab);
    else if (part === 'pad') this.sing(PADS[voice], note, at, time, level);
    else if (part === 'bass') this.bass(BASSES[voice], note, at, time, step, level);
    else if (part === 'guitar') this.guitar(note, at, time, rest.muted, level);
    else if (part === 'sweep') this.open(rest.from, rest.to, at, time);
    else if (part === 'rise') this.rise(at, time);
    else this.drum(part, at, level, rest.speed);
  }

  drum(name, at, level = 1, speed = 1) {
    const source = this.context.createBufferSource();
    source.buffer = this.samples.drum(name);
    source.playbackRate.value = speed;
    const envelope = this.gain(DRUM_LEVELS[name] * level, this.drumSides[DRUM_SIDES[name] ?? 0]);
    if (WET[name]) envelope.connect(this.gain(WET[name], this.hall));
    source.connect(envelope);
    this.run(source, at, at + source.buffer.duration / speed);
    if (name === 'kick' && level > 0.5) {
      this.duck.gain.setTargetAtTime(0.5, at, 0.006);
      this.duck.gain.setTargetAtTime(1, at + 0.045, 0.055);
    }
  }

  sing(voice, note, at, time, level, bus = this.buses[voice.bus]) {
    if (voice.string) {
      this.pluck(voice.string, note, at, Math.max(time * 1.5, 0.5), voice.level * level, bus[0]);
      return;
    }
    const { attack, ring, release = 0.025, tone, scoop, vibrato, breath, sides } = voice;
    const end = at + (ring ? Math.max(ring, 0) : Math.max(time * 0.95, attack + 0.03));
    const over = end + (ring ? 0.02 : release * 6);
    let shake = null;
    if (vibrato && time > 0.3) {
      shake = this.gain(0);
      shake.gain.setValueAtTime(0, at + 0.14);
      shake.gain.linearRampToValueAtTime(vibrato, at + 0.36);
      this.vibrato.connect(shake);
    }
    for (const [side, ...oscillators] of sides) {
      const envelope = this.gain(0, bus[side]);
      const top = voice.level * level;
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(top, at + attack);
      if (ring) envelope.gain.exponentialRampToValueAtTime(top * 0.01, end);
      else {
        envelope.gain.setTargetAtTime(top * 0.74, at + attack, 0.12);
        envelope.gain.setTargetAtTime(0, end, release);
      }
      let input = envelope;
      if (tone) {
        const [from, peak, rest, settle] = tone;
        input = this.filter('lowpass', from, envelope);
        input.frequency.setValueAtTime(from, at);
        if (peak !== from) input.frequency.exponentialRampToValueAtTime(peak, at + attack + 0.02);
        input.frequency.setTargetAtTime(rest, at + attack + 0.02, settle);
      }
      for (const [wave, cents, share] of oscillators) {
        const oscillator = this.context.createOscillator();
        oscillator.type = wave;
        oscillator.frequency.value = frequency(note);
        oscillator.detune.value = cents;
        if (scoop) {
          oscillator.detune.setValueAtTime(cents + scoop, at);
          oscillator.detune.linearRampToValueAtTime(cents, at + 0.045);
        }
        shake?.connect(oscillator.detune);
        oscillator.connect(share === 1 ? input : this.gain(share, input));
        this.run(oscillator, at, over);
      }
    }
    if (breath) this.breathe(note, at, end, voice.level * level * breath, bus[0]);
    // The shared wobble must not hold on to notes that are over.
    if (shake) this.after(over, () => { this.vibrato.disconnect(shake); });
  }

  /** Runs something once the clock of the sound has passed a moment. */
  after(moment, action) {
    if (this.context.length !== undefined) return; // Nothing piles up when a tune is only written to a file.
    setTimeout(action, Math.max(0, moment - this.context.currentTime) * 1000 + 200);
  }

  /** The air that goes past the edge of a flute. */
  breathe(note, at, end, level, output) {
    const source = this.context.createBufferSource();
    source.buffer = this.samples.noise;
    source.loop = true;
    const air = this.filter('bandpass', frequency(note) * 1.01);
    air.Q.value = 7;
    const envelope = this.gain(0, output);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level * 2, at + 0.03);
    envelope.gain.setTargetAtTime(level * 0.6, at + 0.03, 0.06);
    envelope.gain.setTargetAtTime(0, end, 0.02);
    source.connect(air).connect(envelope);
    this.run(source, at, end + 0.12);
  }

  pluck(kind, note, at, time, level, output) {
    const { buffer, speed } = this.samples.string(kind, note);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    const envelope = this.gain(level, output);
    envelope.gain.setValueAtTime(level, at);
    const end = Math.min(at + time, at + buffer.duration / speed);
    envelope.gain.setTargetAtTime(0, Math.max(at, end - 0.02), 0.012);
    source.connect(envelope);
    this.run(source, at, end + 0.06);
  }

  /** A fifth and an octave on top of the note, on both sides. */
  guitar(note, at, time, muted, level) {
    const kind = muted ? 'muted' : 'open';
    for (const [index, amplifier] of this.guitars.entries()) {
      const late = at + (index ? 0.011 : 0);
      for (const [interval, share] of [[0, 1], [7, 0.8], [12, 0.6]]) {
        this.pluck(kind, note + interval + (index ? 0.05 : -0.04), late, muted ? 0.22 : time * 0.97, 0.3 * share * level, amplifier);
      }
    }
  }

  bass(voice, note, at, time, step, level) {
    const end = at + time * 0.93;
    const sub = this.context.createOscillator();
    sub.frequency.value = frequency(note);
    const under = this.gain(0, this.duck);
    under.gain.setValueAtTime(0, at);
    under.gain.linearRampToValueAtTime(voice.sub * level, at + 0.008);
    under.gain.setTargetAtTime(0, end, 0.014);
    sub.connect(under);
    this.run(sub, at, end + 0.08);
    if (voice.string) {
      this.pluck(voice.string, note, at, time * 0.97, voice.level * level, this.bassBus);
      return;
    }
    const envelope = this.gain(0, this.bassBus);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(voice.level * level, at + 0.005);
    envelope.gain.setTargetAtTime(0, end, 0.012);
    const [from, peak, rest, settle] = voice.tone;
    const tone = this.filter('lowpass', from, envelope);
    tone.Q.value = voice.wobble ? 7 : 3;
    tone.frequency.setValueAtTime(from, at);
    if (voice.wobble) {
      // The mouth of the bass opens and closes, on every second or third step.
      const turn = (time >= step * 5.5 ? 3 : 2) * step;
      for (let moment = at; moment < end - 0.01; moment += turn) {
        tone.frequency.setTargetAtTime(peak, moment, turn * 0.12);
        tone.frequency.setTargetAtTime(rest, moment + turn * 0.4, turn * 0.16);
      }
    } else tone.frequency.setTargetAtTime(rest, at, settle);
    for (const [cents, octave] of [[-8, 1], [9, 2]]) {
      const oscillator = this.context.createOscillator();
      oscillator.type = voice.wave;
      oscillator.frequency.value = frequency(note) * octave;
      oscillator.detune.value = cents;
      oscillator.connect(octave === 1 ? tone : this.gain(0.45, tone));
      this.run(oscillator, at, end + 0.08);
    }
  }

  open(from, to, at, time) {
    const { frequency: hertz } = this.sweep;
    hertz.setValueAtTime(from, at);
    hertz.exponentialRampToValueAtTime(to, at + time * 0.97);
    hertz.setValueAtTime(20000, at + time);
  }

  /** Noise that climbs towards the next part, and a crash that is pulled in. */
  rise(at, time) {
    const source = this.context.createBufferSource();
    source.buffer = this.samples.noise;
    source.loop = true;
    const climb = this.filter('bandpass', 500);
    climb.Q.value = 1.6;
    climb.frequency.setValueAtTime(450, at);
    climb.frequency.exponentialRampToValueAtTime(8500, at + time);
    const envelope = this.gain(0, this.master);
    envelope.gain.setValueAtTime(0.004, at);
    envelope.gain.exponentialRampToValueAtTime(0.2, at + time * 0.97);
    envelope.gain.linearRampToValueAtTime(0, at + time);
    envelope.connect(this.gain(0.3, this.hall));
    source.connect(climb).connect(envelope);
    this.run(source, at, at + time);
    const pulled = this.context.createBufferSource();
    pulled.buffer = this.samples.reverse;
    const long = Math.min(time, pulled.buffer.duration);
    pulled.connect(this.gain(0.22, this.master));
    this.sources += 1;
    pulled.onended = () => { this.sources -= 1; };
    pulled.start(at + time - long, pulled.buffer.duration - long);
  }

  stop() {
    this.vibrato.stop();
    this.output.disconnect();
  }
}
