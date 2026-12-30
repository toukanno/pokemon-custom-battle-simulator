import { soundsFor } from './effects.js';
import { TRACKS, frequency, notesAt } from './tracks.js';
import { AUTO_TUNE, isTune } from './tunes.js';

/**
 * Plays the music and the effects with the Web Audio API. There are no sound
 * files: everything is oscillators and noise. Browsers only allow sound after
 * a press, so nothing is made until `wake` is called from one.
 */

const AHEAD = 0.18; // seconds that are planned in advance, so a busy page doesn't stutter
const FADE = 0.5;
const SETTINGS = 'champions-sound';
const DEFAULTS = { muted: false, music: 0.7, effects: 0.6, tune: AUTO_TUNE };

const DRUMS = {
  kick: [{ wave: 'sine', from: 150, to: 42, time: 0.16, gain: 0.6 }],
  snare: [{ wave: 'noise', from: 2400, to: 1500, time: 0.13, gain: 0.32 }, { wave: 'triangle', from: 230, to: 150, time: 0.08, gain: 0.2 }],
  tom: [{ wave: 'sine', from: 210, to: 95, time: 0.2, gain: 0.34 }, { wave: 'noise', from: 900, to: 500, time: 0.05, gain: 0.08 }],
  hat: [{ wave: 'noise', from: 8200, to: 7800, time: 0.04, gain: 0.12 }],
  crash: [{ wave: 'noise', from: 6800, to: 4800, time: 0.9, gain: 0.16 }],
};

function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS));
    const level = (value, fallback) => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback);
    return { muted: saved?.muted === true, music: level(saved?.music, DEFAULTS.music), effects: level(saved?.effects, DEFAULTS.effects), tune: isTune(saved?.tune) ? saved.tune : DEFAULTS.tune };
  } catch {
    return DEFAULTS;
  }
}

export default class SoundPlayer {
  constructor() {
    this.settings = readSettings();
    this.context = null;
    this.scene = null;
    this.sample = null;
    this.song = null;
    this.timer = null;
  }

  /** Call this from a press. */
  wake() {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context || this.settings.muted || document.hidden) return;
    if (!this.context) this.build(new Context());
    // Also after a phone call or another app has taken the sound over.
    if (this.context.state !== 'running') this.context.resume()?.catch?.(() => {});
    this.follow();
  }

  build(context) {
    this.context = context;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    this.output = context.createGain();
    this.output.gain.value = 0.8;
    this.output.connect(limiter).connect(context.destination);
    this.musicLevel = context.createGain();
    this.effectLevel = context.createGain();
    this.musicLevel.connect(this.output);
    this.effectLevel.connect(this.output);

    // A little echo behind the melody.
    this.echo = context.createDelay(1);
    this.echo.delayTime.value = 0.28;
    const feedback = context.createGain();
    feedback.gain.value = 0.28;
    const wet = context.createGain();
    wet.gain.value = 0.3;
    this.echo.connect(feedback).connect(this.echo);
    this.echo.connect(wet).connect(this.musicLevel);

    this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    this.applyLevels();
  }

  applyLevels() {
    if (!this.context) return;
    const { muted, music, effects } = this.settings;
    const now = this.context.currentTime;
    // Squared, because loudness isn't heard in a straight line.
    this.musicLevel.gain.setTargetAtTime(muted ? 0 : music ** 2 * 0.9, now, 0.03);
    this.effectLevel.gain.setTargetAtTime(muted ? 0 : effects ** 2 * 2.6, now, 0.03);
  }

  change(settings) {
    this.settings = { ...this.settings, ...settings };
    try {
      localStorage.setItem(SETTINGS, JSON.stringify(this.settings));
    } catch {
      // Private browsing can refuse storage; the setting then holds for this visit.
    }
    if (this.settings.muted) this.sleep();
    else this.wake();
    this.applyLevels();
  }

  /** Stops the sound, for mute and for a hidden tab. */
  sleep() {
    clearInterval(this.timer);
    this.timer = null;
    if (this.context?.state === 'running') this.context.suspend()?.catch?.(() => {});
  }

  /** Changes to another track. In a battle, the tune that was chosen goes before it. */
  play(name, inBattle = false) {
    this.scene = { name, inBattle };
    this.refresh();
  }

  /** Lets a tune be heard outside a battle, until it is called with `null`. */
  listen(tune) {
    this.sample = tune;
    this.refresh();
  }

  get wanted() {
    const { scene, sample, settings: { tune } } = this;
    if (scene?.inBattle) return tune === AUTO_TUNE ? scene.name : tune;
    return sample ?? scene?.name ?? null;
  }

  refresh() {
    if (this.context && this.timer !== null) this.follow();
  }

  follow() {
    if (this.song?.name !== this.wanted) {
      const { context, song } = this;
      const now = context.currentTime;
      if (song) {
        song.gain.gain.setTargetAtTime(0, now, FADE / 4);
        setTimeout(() => song.gain.disconnect(), FADE * 2000);
      }
      if (this.wanted) {
        const gain = context.createGain();
        gain.gain.value = TRACKS[this.wanted].level;
        gain.connect(this.musicLevel);
        gain.connect(this.echo);
        this.song = { name: this.wanted, track: TRACKS[this.wanted], step: 0, at: now + (song ? FADE / 2 : 0.06), gain };
      } else this.song = null;
    }
    this.timer ??= setInterval(() => this.plan(), 60);
  }

  /** Hands the next moments of the track to the audio clock. */
  plan() {
    const { context, song } = this;
    if (!song || context.state !== 'running') return;
    const length = 60 / song.track.tempo / 4;
    // After a gap there is no point in catching up.
    if (song.at < context.currentTime - 0.1) song.at = context.currentTime + 0.05;
    while (song.at < context.currentTime + AHEAD) {
      for (const note of notesAt(song.track, song.step)) this.playNote(song, note, song.at, length);
      song.step += 1;
      song.at += length;
    }
  }

  playNote({ gain }, { part, note, length, voice }, at, step) {
    const time = (length ?? 1) * step;
    if (part === 'melody') this.sing(gain, voice, note, at, time, 1);
    else if (part === 'harmony') this.sing(gain, voice, note, at, time, 0.45);
    else if (part === 'bass') {
      this.tone(gain, 'triangle', note, at, time * 0.9, 0.42, {});
      this.tone(gain, 'square', note + 12, at, time * 0.8, 0.07, { cutoff: 900 });
    } else if (part === 'arpeggio') {
      const bright = ['lead', 'synth', 'brass'].includes(voice);
      this.tone(gain, bright ? 'square' : 'triangle', note, at, Math.min(0.24, time * 1.4), bright ? 0.045 : 0.1, { pluck: true, cutoff: 2400 });
    } else if (part === 'pad') {
      this.tone(gain, 'sawtooth', note, at, time * 0.98, 0.035, { attack: 0.12, cutoff: 900 });
    } else for (const layer of DRUMS[part]) this.sound(gain, layer, at);
  }

  /** One note of the melody in one of the voices. */
  sing(gain, voice, note, at, time, level) {
    if (voice === 'soft') {
      this.tone(gain, 'triangle', note, at, time, 0.3 * level, { attack: 0.03, cutoff: 2600 });
    } else if (voice === 'pluck') {
      this.tone(gain, 'triangle', note, at, Math.min(time, 0.35), 0.34 * level, { pluck: true, cutoff: 3400 });
    } else if (voice === 'koto') {
      this.tone(gain, 'triangle', note, at, Math.max(time, 0.45), 0.32 * level, { attack: 0.004, pluck: true });
      this.tone(gain, 'sawtooth', note, at, Math.max(time * 0.8, 0.3), 0.1 * level, { attack: 0.004, pluck: true, cutoff: 4200, detune: 5 });
    } else if (voice === 'bell') {
      this.tone(gain, 'sine', note, at, Math.max(time * 1.2, 0.7), 0.3 * level, { attack: 0.004, pluck: true });
      this.tone(gain, 'sine', note + 19, at, 0.35, 0.09 * level, { attack: 0.004, pluck: true });
      this.tone(gain, 'triangle', note, at, time * 0.9, 0.09 * level, { attack: 0.02, cutoff: 2800 });
    } else if (voice === 'flute') {
      this.tone(gain, 'sine', note, at, time * 0.96, 0.26 * level, { attack: 0.05 });
      this.tone(gain, 'triangle', note, at, time * 0.96, 0.12 * level, { attack: 0.04, cutoff: 3000, detune: 6 });
    } else if (voice === 'brass') {
      this.tone(gain, 'sawtooth', note, at, time * 0.92, 0.15 * level, { attack: 0.025, cutoff: 2200 });
      this.tone(gain, 'sawtooth', note, at, time * 0.92, 0.12 * level, { attack: 0.04, cutoff: 1600, detune: -11 });
    } else if (voice === 'synth') {
      this.tone(gain, 'sawtooth', note, at, time * 0.97, 0.12 * level, { attack: 0.012, cutoff: 3200, detune: 10 });
      this.tone(gain, 'sawtooth', note, at, time * 0.97, 0.12 * level, { attack: 0.012, cutoff: 3200, detune: -10 });
      this.tone(gain, 'triangle', note - 12, at, time * 0.9, 0.08 * level, {});
    } else {
      this.tone(gain, 'square', note, at, time * 0.94, 0.14 * level, { cutoff: 3600 });
      this.tone(gain, 'sawtooth', note, at, time * 0.94, 0.08 * level, { cutoff: 3000, detune: 9 });
    }
  }

  tone(output, wave, note, at, time, level, { attack = 0.008, cutoff, detune = 0, pluck = false }) {
    const { context } = this;
    const oscillator = context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.value = frequency(note);
    oscillator.detune.value = detune;
    const envelope = context.createGain();
    const end = at + Math.max(time, attack + 0.03);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level, at + attack);
    if (pluck) envelope.gain.exponentialRampToValueAtTime(level * 0.02, end);
    else {
      envelope.gain.setTargetAtTime(level * 0.7, at + attack, 0.08);
      envelope.gain.setTargetAtTime(0, end, 0.02);
    }
    let last = oscillator;
    if (cutoff) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      last = oscillator.connect(filter);
    }
    last.connect(envelope).connect(output);
    oscillator.start(at);
    oscillator.stop(end + 0.12);
  }

  /** One layer of a sound: a slide in pitch that dies away. */
  sound(output, { wave, from, to, time, gain }, at) {
    const { context } = this;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(gain, at + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0008, at + time);
    let source;
    if (wave === 'noise') {
      source = context.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.8;
      filter.frequency.setValueAtTime(from, at);
      filter.frequency.exponentialRampToValueAtTime(to, at + time);
      source.connect(filter).connect(envelope);
    } else {
      source = context.createOscillator();
      source.type = wave;
      source.frequency.setValueAtTime(from, at);
      source.frequency.exponentialRampToValueAtTime(to, at + time);
      source.connect(envelope);
    }
    envelope.connect(output);
    source.start(at);
    source.stop(at + time + 0.02);
  }

  /** Plays the sound of a cue. */
  cue(cue) {
    if (!cue?.kind || this.settings.muted || this.context?.state !== 'running') return;
    // A bus of its own, so that skipping a turn can cut it off.
    if (!this.bus) {
      this.bus = this.context.createGain();
      this.bus.connect(this.effectLevel);
    }
    const start = this.context.currentTime + 0.01;
    for (const part of soundsFor(cue)) this.sound(this.bus, part, start + part.at);
  }

  hush() {
    if (!this.bus) return;
    const { bus } = this;
    bus.gain.setTargetAtTime(0, this.context.currentTime, 0.02);
    setTimeout(() => bus.disconnect(), 300);
    this.bus = null;
  }
}

/** The whole page shares one. */
export const sound = new SoundPlayer();
