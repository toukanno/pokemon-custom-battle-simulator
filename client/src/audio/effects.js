// The sounds that go with the cues of utils/cues.js. A sound is a list of
// layers: `wave` is an oscillator shape or `noise`; the pitch slides from
// `from` to `to` (for noise, that is the middle of what the filter lets through).

import { CUT_IN } from '../utils/cues.js';

const layer = (wave, from, to, time, gain, at = 0, extra = {}) => ({ wave, from, to, time, gain, at, ...extra });
const chime = (notes, wave, gap, time, gain, at = 0) => notes.map((pitch, i) => layer(wave, pitch, pitch, time, gain, at + i * gap));

const ELEMENTS = {
  normal: [layer('square', 520, 260, 0.22, 0.2), layer('noise', 1800, 600, 0.25, 0.3)],
  fire: [layer('noise', 500, 1600, 0.35, 0.5), layer('noise', 1400, 260, 0.45, 0.55, 0.3), layer('sawtooth', 90, 45, 0.6, 0.25, 0.1)],
  water: [layer('noise', 2600, 700, 0.55, 0.45), ...[0, 0.07, 0.14, 0.21, 0.28].map((at, i) => layer('sine', 500 + i * 130, 900 + i * 160, 0.09, 0.25, at))],
  electric: [0, 0.08, 0.15, 0.24, 0.33, 0.45].map((at, i) => layer('sawtooth', i % 2 ? 1900 : 2600, 120, 0.09, 0.24, at)).concat(layer('noise', 5200, 2400, 0.5, 0.3)),
  grass: [layer('noise', 3400, 1700, 0.5, 0.35), layer('triangle', 420, 840, 0.3, 0.22, 0.05), layer('triangle', 630, 1260, 0.3, 0.18, 0.18)],
  ice: [...chime([2093, 2637, 3136, 3951], 'sine', 0.06, 0.4, 0.2), layer('noise', 6500, 4200, 0.35, 0.25, 0.25)],
  fighting: [layer('square', 190, 60, 0.2, 0.4), layer('noise', 900, 300, 0.18, 0.5), layer('square', 240, 70, 0.22, 0.4, 0.2)],
  poison: [0, 0.09, 0.17, 0.28, 0.36].map((at, i) => layer('sine', 170 + (i % 3) * 60, 420 + (i % 2) * 120, 0.12, 0.34, at)),
  ground: [layer('noise', 260, 90, 0.7, 0.8), layer('sine', 75, 34, 0.7, 0.7)],
  flying: [layer('noise', 700, 3600, 0.28, 0.4), layer('noise', 3600, 900, 0.32, 0.4, 0.24)],
  psychic: [layer('sine', 330, 990, 0.5, 0.28), layer('sine', 338, 1010, 0.5, 0.28), layer('triangle', 1200, 500, 0.35, 0.16, 0.35)],
  bug: [0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.36].map((at, i) => layer('square', i % 2 ? 620 : 540, i % 2 ? 560 : 680, 0.05, 0.16, at)),
  rock: [0, 0.12, 0.22, 0.36].map((at) => layer('noise', 420, 140, 0.22, 0.7, at)).concat(layer('sine', 95, 45, 0.4, 0.5, 0.2)),
  ghost: [layer('sine', 620, 190, 0.7, 0.3), layer('sine', 655, 180, 0.7, 0.3), layer('noise', 500, 1500, 0.6, 0.16)],
  dragon: [layer('sawtooth', 110, 330, 0.35, 0.3), layer('sawtooth', 330, 70, 0.5, 0.32, 0.3), layer('noise', 700, 200, 0.6, 0.4, 0.2)],
  dark: [layer('sawtooth', 220, 80, 0.45, 0.28), layer('noise', 1100, 250, 0.4, 0.4, 0.12)],
  steel: [...chime([1318, 1865, 2489], 'square', 0.0, 0.4, 0.09), layer('noise', 5200, 3000, 0.12, 0.4)],
  fairy: chime([1047, 1319, 1568, 2093, 2637], 'triangle', 0.055, 0.3, 0.2),
};

const MOVE_START = { physical: [layer('noise', 500, 2200, 0.2, 0.25)], special: [layer('sine', 260, 720, 0.24, 0.2)], status: [layer('triangle', 520, 780, 0.22, 0.2)] };
// The strip that shoots across the stage before a very strong move.
const SWEEP = [layer('noise', 400, 5200, 0.16, 0.45), layer('square', 196, 392, 0.12, 0.16), layer('sine', 110, 48, 0.4, 0.7, 0.1), layer('noise', 5000, 900, 0.3, 0.3, 0.1)];
const AILMENTS = { brn: 'fire', par: 'electric', slp: 'psychic', frz: 'ice', psn: 'poison', tox: 'poison' };
const later = (layers, seconds, gain = 1) => layers.map((entry) => ({ ...entry, at: entry.at + seconds, gain: entry.gain * gain }));

/** The layers to play for a cue. */
export function soundsFor(cue) {
  const { kind } = cue;
  if (kind === 'physical' || kind === 'special' || kind === 'status') {
    const { contact = 640, big, lands, chained } = cue;
    const lead = big ? CUT_IN / 1000 : 0;
    // A blow is heard as it lands, energy as it leaves.
    const wait = kind === 'status' ? 0.25 : contact / 1000 - (kind === 'special' ? 0.36 : 0.02);
    const start = [...(big ? SWEEP : []), ...later(MOVE_START[kind], lead)];
    if (kind === 'physical') start.push(layer('noise', 700, 4200, 0.17, 0.3, wait - 0.2));
    if (kind === 'physical' && !lands) return start;
    const strong = big && !chained ? [layer('sine', 80, 32, 0.8, 0.7, contact / 1000)] : [];
    return [...start, ...later(ELEMENTS[cue.element] ?? ELEMENTS.normal, wait, kind === 'status' ? 0.5 : 1), ...strong];
  }
  if (kind === 'hit') {
    const size = Math.min(1.5, cue.strength);
    const thump = [layer('noise', 1100, 180, 0.12 + size * 0.09, 0.6 * size), layer('square', 170, 45, 0.1 + size * 0.08, 0.32 * size)];
    if (cue.effectiveness < 1) return [layer('noise', 600, 200, 0.12, 0.4), layer('square', 130, 70, 0.1, 0.2)];
    // The low end of a heavy blow, and the air after the one that ends it.
    if (cue.strength >= 1.4 || cue.ko) thump.push(layer('sine', 92, 30, 0.35 + size * 0.2, 0.75));
    if (cue.ko) thump.push(layer('noise', 5200, 240, cue.last ? 1.3 : 0.8, 0.4, 0.05), layer('sine', 58, 24, cue.last ? 1.4 : 0.8, 0.8, 0.05));
    if (cue.effectiveness >= 2 || cue.critical) thump.push(layer('noise', 3800, 700, 0.35, 0.5, 0.04), layer('sawtooth', 700, 90, 0.3, 0.26, 0.03));
    return thump;
  }
  if (kind === 'hurt') return [layer('square', 200, 110, 0.14, 0.22), layer('noise', 700, 300, 0.12, 0.25)];
  if (kind === 'banner') return cue.tone === 'critical' ? chime([1568, 2349], 'square', 0.06, 0.18, 0.13) : chime([988, 1480], 'square', 0.07, 0.2, 0.13);
  if (kind === 'dodge') return [layer('noise', 900, 4600, 0.16, 0.3), layer('noise', 4600, 1200, 0.2, 0.22, 0.14)];
  if (kind === 'nothing') return [layer('triangle', 260, 180, 0.2, 0.25), layer('noise', 500, 300, 0.12, 0.2)];
  if (kind === 'switch' && cue.beast) {
    // Steps from below, and then its roar.
    return [...[0, 0.23, 0.46, 0.69].map((at, i) => layer('sine', 74, 30, 0.34, 0.55 + i * 0.12, at)), layer('noise', 120, 620, 0.95, 0.4),
      layer('sawtooth', 150, 62, 0.75, 0.3, 0.95), layer('sawtooth', 157, 58, 0.75, 0.3, 0.95), layer('noise', 1500, 260, 0.8, 0.6, 0.95), layer('sine', 70, 26, 0.9, 0.9, 0.95)];
  }
  if (kind === 'faint') return [...(cue.last ? [layer('noise', 700, 6400, 0.45, 0.3), ...[262, 392, 523].map((pitch) => layer('sawtooth', pitch, pitch, 0.9, 0.12, 0.5)), layer('sine', 82, 30, 0.9, 0.9, 0.5)] : []), layer('square', 620, 70, 0.75, 0.26), layer('noise', 900, 120, 0.7, 0.35, 0.1), layer('sine', 90, 30, 0.6, 0.6, 0.45)];
  if (kind === 'mega') {
    return [layer('sawtooth', 130, 520, 0.9, 0.18), layer('sine', 260, 1560, 0.9, 0.22), layer('noise', 900, 6000, 0.9, 0.2),
      ...[392, 494, 587, 784, 988].map((pitch) => layer('sawtooth', pitch, pitch, 0.8, 0.12, 0.9)), layer('sine', 85, 32, 0.8, 0.8, 0.9), layer('noise', 5200, 1200, 0.6, 0.4, 0.9)];
  }
  if (kind === 'tera') {
    // Crystal closing in, then breaking open into a bright chord.
    return [...[1319, 1568, 1760, 2093, 2349, 2637].map((pitch, i) => layer('sine', pitch, pitch * 1.02, 0.3, 0.2, i * 0.13)), layer('noise', 3000, 9000, 0.85, 0.16), layer('triangle', 110, 220, 0.9, 0.3),
      ...[523, 659, 784, 1175].map((pitch) => layer('triangle', pitch, pitch, 0.9, 0.2, 0.9)), layer('noise', 8000, 2600, 0.4, 0.45, 0.9), layer('sine', 95, 36, 0.7, 0.75, 0.9)];
  }
  if (kind === 'switch' || kind === 'form') return [layer('sine', 380, 1140, 0.16, 0.3), layer('noise', 2600, 5200, 0.2, 0.2, 0.05), layer('sine', 1140, 760, 0.18, 0.2, 0.14)];
  if (kind === 'heal') return chime([659, 784, 988, 1319], 'sine', 0.07, 0.3, 0.24);
  if (kind === 'raise') return chime([440, 554, 659], 'square', 0.07, 0.14, 0.13);
  if (kind === 'lower') return chime([523, 415, 330], 'square', 0.07, 0.14, 0.13);
  if (kind === 'ailment') return later(ELEMENTS[AILMENTS[cue.status]] ?? ELEMENTS.normal, 0, 0.7);
  if (kind === 'guard') return [layer('sine', 880, 1320, 0.35, 0.28), layer('square', 1760, 1760, 0.2, 0.08), layer('noise', 4200, 3000, 0.1, 0.25)];
  if (kind === 'press') return [layer('square', 740, 990, 0.07, 0.12)];
  if (kind === 'hurry') return [layer('square', 1100, 1100, 0.06, 0.14)];
  return [];
}
