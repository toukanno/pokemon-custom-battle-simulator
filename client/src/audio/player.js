import Band from './band.js';
import { soundsFor } from './effects.js';
import { Samples } from './samples.js';
import { TRACKS, notesAt } from './tracks.js';
import { AUTO_TUNE, isTune } from './tunes.js';

/**
 * Plays the music and the effects with the Web Audio API. There are no sound
 * files: the instruments are in band.js and samples.js. Browsers only allow sound
 * after a press, so nothing is made until `wake` is called from one.
 */

const AHEAD = 0.3; // seconds that are planned in advance, so a busy page doesn't stutter
const FADE = 0.5;
const SETTINGS = 'champions-sound';
const DEFAULTS = { muted: false, music: 0.7, effects: 0.6, tune: AUTO_TUNE };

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
    // Without this an iPhone whose ring switch is off plays nothing.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    this.output = context.createGain();
    this.output.gain.value = 0.8;
    // What goes out to the speaker is also measured, for the meter of the sound panel.
    this.meter = context.createAnalyser();
    this.meter.fftSize = 1024;
    this.output.connect(limiter).connect(this.meter).connect(context.destination);
    this.musicLevel = context.createGain();
    this.effectLevel = context.createGain();
    this.musicLevel.connect(this.output);
    this.effectLevel.connect(this.output);

    this.samples = new Samples(context);
    this.noise = this.samples.noise;
    this.applyLevels();
  }

  /** What stands in the way of sound, if anything does. */
  get state() {
    if (!(window.AudioContext ?? window.webkitAudioContext)) return 'unsupported';
    if (this.settings.muted) return 'muted';
    if (this.context?.state !== 'running') return 'waiting';
    return this.settings.music === 0 && this.settings.effects === 0 ? 'zero' : 'running';
  }

  /** How loud it is right now, from 0 to 1, taken from the way out. */
  get loudness() {
    if (this.state !== 'running') return 0;
    const samples = new Uint8Array(this.meter.fftSize);
    this.meter.getByteTimeDomainData(samples);
    const power = samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length;
    // From -48 dB, which is about nothing, up to -6 dB.
    return Math.max(0, Math.min(1, (10 * Math.log10(power + 1e-9) + 48) / 42));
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
        song.band.output.gain.setTargetAtTime(0, now, FADE / 4);
        setTimeout(() => song.band.stop(), FADE * 2000);
      }
      if (this.wanted) {
        const track = TRACKS[this.wanted];
        const band = new Band(context, this.samples, track);
        band.output.connect(this.musicLevel);
        this.song = { name: this.wanted, track, step: 0, at: now + (song ? FADE / 2 : 0.2), band };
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
      for (const note of notesAt(song.track, song.step)) song.band.play(note, song.at, length);
      song.step += 1;
      song.at += length;
    }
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
