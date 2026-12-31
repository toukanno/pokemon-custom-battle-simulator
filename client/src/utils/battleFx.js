import Engine from '../fx/engine.js';
import { emberOf, flareOf, glowOf, jobsFor, puffOf, shardOf } from '../fx/brushes.js';
import { IMPACT, strike } from '../fx/impact.js';
import { TAU, arc, clamp, easeOut, lerp, pick, rand } from '../fx/maths.js';
import { aura, cutIn, enter, faint, gather, loom, mega, tera } from '../fx/moments.js';
import { AILMENTS, PALETTES, colorsOf, paletteOf } from '../fx/palette.js';
import { TRAVEL, crack } from '../fx/travel.js';
import { CUT_IN, REVEAL } from './cues.js';
import { pace } from './pace.js';

/**
 * Draws what a cue of cues.js describes. A move only winds up and flies; what
 * it does to its target comes with the hit, so that the blow, the number, the
 * HP and the shaking of the stage are one and the same moment.
 */

// What a special move needs to get to the other side.
const FLIGHT = 360;
const STOMPS = new Set(['ground', 'rock']);

const ready = new Set();
const faces = new Map();
/** Loads a picture that is only ever drawn, never shown on the page. */
function loadFace(urls) {
  const [url, ...rest] = urls;
  if (!url || faces.has(url)) return;
  const image = new Image();
  faces.set(url, image);
  image.crossOrigin = 'anonymous';
  image.onerror = () => loadFace(rest);
  image.src = url;
}
const faceOf = (urls = []) => urls.map((url) => faces.get(url)).find((image) => image?.complete && image.naturalWidth) ?? null;

export default class BattleFx extends Engine {
  /** Gets the pictures for cut-ins and the light of some types ready, bit by bit, before they are needed. */
  prepare(members, elements = []) {
    members.forEach(loadFace);
    const fresh = [...new Set(elements)].filter((element) => PALETTES[element] && !ready.has(element));
    fresh.forEach((element) => ready.add(element));
    const jobs = fresh.flatMap((element) => jobsFor(PALETTES[element]));
    const next = () => {
      jobs.shift()?.();
      if (jobs.length) setTimeout(next, 24);
    };
    if (jobs.length) setTimeout(next, 24);
  }

  play(cue) {
    if (!cue?.kind || !this[cue.kind]) return;
    this.measure();
    if (!this.width) return;
    const placeOf = (side, position) => this.spots[position === undefined ? side : `${side}${position}`];
    const spot = placeOf(cue.side, cue.position);
    if (['physical', 'special', 'status'].includes(cue.kind)) {
      this.attack(cue, spot, (cue.targets ?? [{ side: cue.target }]).map(({ side, position }) => placeOf(side, position)));
    } else this[cue.kind](cue, spot);
    this.start();
  }

  // ---- Moves ----

  attack(cue, spot, targets) {
    const p = paletteOf(cue.element);
    const lead = cue.big ? CUT_IN : 0;
    if (lead) cutIn(this, { face: faceOf(cue.face), name: cue.name, p, facing: spot.facing, time: lead + 40 });
    // A move that hits several is aimed at each of them.
    this.later(lead, () => targets.forEach((target, i) => this[cue.kind]({ ...cue, contact: cue.contact - lead, first: i === 0 }, spot, target, p)));
    if (cue.kind === 'status') return;
    // The lunge of the style sheet ends where the target stands.
    const goal = targets[0];
    const [across, up] = [goal.x - spot.x, goal.floor - spot.floor];
    spot.model?.style.setProperty('--dash-x', `${across - spot.facing * (goal.size * 0.3 + spot.size * 0.16)}px`);
    spot.model?.style.setProperty('--dash-y', `${up}px`);
    if (cue.lands && !cue.chained) this.later(cue.contact, () => targets.forEach((target) => this.impact(target, cue.element, { strength: 1.1, blow: cue.kind === 'physical' })));
  }

  special({ element, lands, big, contact, first }, from, target, p) {
    const fly = Math.min(FLIGHT, contact * 0.55);
    const wind = contact - fly;
    const scale = big ? 1.45 : 1;
    const to = { x: target.x, y: target.y, floor: target.floor };
    const mouth = { x: lerp(from.x, to.x, 0.15), y: lerp(from.y, to.y, 0.15), floor: from.floor };
    // A miss goes past.
    if (!lands) { to.x += (to.x - from.x) * 0.4; to.y -= this.height * 0.34; }
    if (first) {
      this.night(contact + 380, { color: p.dark, alpha: big ? 0.86 : 0.72, inside: 0.18, outside: 0.3 });
      this.look(from, { zoom: big ? 1.16 : 1.09, time: wind, rate: 6 });
      gather(this, mouth.x, mouth.y, p, wind, { reach: 130 * scale, count: 24 * scale, size: 30 * scale });
      aura(this, from, p, wind, { count: 18 * scale });
      this.glow(from.x, from.floor, p.main, { radius: 170 * scale, flat: 0.35, time: contact, swell: true, behind: true });
    }
    this.later(wind, () => {
      if (first) {
        this.look(target, { zoom: big ? 1.14 : 1.07, time: fly + 260, rate: 9 });
        this.shake(big ? 0.5 : 0.28, { x: -from.facing * 7 });
        this.flare(mouth.x, mouth.y, p.light, { size: 220 * scale, time: 240 });
        this.ring(mouth.x, mouth.y, p.light, { to: 90 * scale, time: 260 });
      }
      (TRAVEL[element] ?? TRAVEL.normal)(this, mouth, to, p, { fly, scale });
      // The ground catches the light of what flies over it.
      this.layer(fly + 80, (ctx, t) => {
        ctx.globalAlpha = 0.5 * Math.min(1, t * 5, (1 - t) * 4);
        this.stamp(ctx, glowOf(p.main), lerp(from.x, target.x, t), lerp(from.floor, target.floor, t), 330 * scale * this.unit, 70 * scale * this.unit);
      }, { behind: true, light: true });
    });
  }

  physical({ element, lands, big, contact, first }, from, target, p) {
    const scale = big ? 1.4 : 1;
    const leap = contact * 0.62;
    const stomp = STOMPS.has(element);
    if (first) {
      this.night(contact + 380, { color: p.dark, alpha: big ? 0.84 : 0.66, inside: 0.18, outside: 0.3 });
      this.look(from, { zoom: big ? 1.15 : 1.08, time: leap, rate: 6 });
      aura(this, from, p, leap, { count: 34 * scale, size: 34 * scale });
    }
    if (stomp) {
      // It jumps, and where it comes down the ground breaks open towards the target.
      this.later(leap, () => {
        if (first) {
          this.shake(0.7 * scale, { y: 9 });
          this.ring(from.x, from.floor, p.light, { to: 190 * scale, flat: 0.28, time: 420, behind: true });
          this.puffs(from.x, from.floor, [p.light, p.main, p.deep], 16, { speed: 420, size: 50, flat: 0.2, light: false, alpha: 0.7, life: 0.6 });
          this.look(target, { zoom: 1.08, time: 520, rate: 8 });
        }
        crack(this, { ...from }, { ...target }, p, { fly: contact - leap, scale });
      });
      return;
    }
    if (!first) return;
    this.later(leap, () => {
      this.look(target, { zoom: big ? 1.17 : 1.1, time: contact - leap + 240, rate: 11 });
      this.puffs(from.x, from.floor, ['#ffffff', p.main], 9, { speed: 260, size: 30, flat: 0.25, alpha: 0.32, life: 0.4, towards: from.facing > 0 ? Math.PI : 0, cone: 0.7 });
      this.ring(from.x, from.y, p.light, { to: 110 * scale, time: 280 });
      const [across, up] = [target.x - from.x, target.floor - from.floor];
      this.ghosts(from, p.main, (share) => ({ x: across * share * 0.85, y: up * share * 0.85, scale: lerp(1, target.size / from.size, share * 0.5) }), { count: 7, over: contact - leap, time: 240, alpha: 0.6 });
      const goal = lands ? target : { x: target.x, y: target.y - this.height * 0.3 };
      const towards = Math.atan2(goal.y - from.y, goal.x - from.x);
      for (let i = this.count(20 * scale); i > 0; i -= 1) {
        const off = rand(-0.5, 0.5) * from.size * 0.8;
        const speed = (Math.hypot(across, up) / ((contact - leap) / 1000)) * rand(0.8, 1.2);
        this.emit({ picture: emberOf(p.light), x: from.x, y: from.y + off, vx: Math.cos(towards) * speed, vy: Math.sin(towards) * speed, wide: 1.4, size: rand(10, 26) * this.unit, along: true, age: -rand(0, 0.07), life: ((contact - leap) / 1000) * 1.05 });
      }
    });
  }

  status({ element, contact, first, side, target: aimed }, from, target, p) {
    const own = from === target || side === aimed;
    if (first) {
      this.night(contact + 260, { color: p.dark, alpha: 0.55 });
      this.look(from, { zoom: 1.07, time: contact * 0.8, rate: 6 });
      gather(this, from.x, from.y, p, contact * 0.5, { reach: 120, count: 16, size: 24 });
    }
    const wind = own ? contact * 0.45 : contact * 0.3;
    if (!own) this.later(wind, () => TRAVEL.psychic(this, from, target, { ...p }, { fly: contact * 0.45, scale: 0.6 }));
    this.later(own ? wind : contact * 0.78, () => {
      for (let i = 0; i < 3; i += 1) this.ring(target.x, target.floor, colorsOf(element)[i % 3], { to: 140 + i * 26, flat: 0.28, delay: i * 90, time: 460, behind: true });
      this.glow(target.x, target.y, p.main, { radius: 150, time: 420, swell: true });
      this.embers(target.x, target.floor, [p.core, p.light, p.main], 34, { up: 330, spread: target.size * 0.42 / this.unit, over: 260, speed: 50, size: 13 });
    });
  }

  // ---- What moves lead to ----

  /** What a type does to its target, and the mark that a blow leaves. */
  impact(spot, element, { strength, blow }) {
    const p = paletteOf(element);
    const size = clamp(strength, 0.6, 2.2);
    const s = 0.62 + size * 0.42;
    this.glow(spot.x, spot.y, '#ffffff', { radius: 95 * s, time: 150, alpha: 1 });
    this.glow(spot.x, spot.y, p.main, { radius: 210 * s, time: 420, alpha: 0.85 });
    (IMPACT[element] ?? IMPACT.normal)(this, spot, p, s);
    if (blow) strike(this, spot, element, p, s);
  }

  hit({ element, blow, strength, critical, effectiveness, ko, last, combo, time }, spot) {
    const p = paletteOf(element);
    const dull = effectiveness < 1 && !critical;
    const great = effectiveness >= 2;
    const away = -spot.facing;
    // The heavier the blow, the longer everything stands still.
    const hold = ko ? (last ? 230 : 160) : dull ? 30 : combo ? 40 : 45 + strength * 42;
    this.hold(hold, ko ? { time: last ? 520 : 300, speed: last ? 0.16 : 0.3 } : null);
    this.night(time + 160, { color: ko ? '#03040a' : p.dark, alpha: ko ? 0.92 : great || critical ? 0.8 : dull ? 0.35 : 0.6, inside: 0.01, outside: 0.45, at: ko ? spot : null });
    this.impact(spot, element, { strength: dull ? strength * 0.7 : strength, blow });
    this.look(spot, { zoom: ko ? (last ? 1.42 : 1.28) : 1.04 + strength * 0.045, time: hold + time * 0.42, rate: 16, roll: (critical || ko ? 2 : 0.7) * away });
    this.shake(clamp(0.28 + strength * 0.26), { x: away * (5 + strength * 7), y: -strength * 2, zoom: 0.02 + strength * 0.022 });
    this.jolt(spot, strength);
    if (dull) return;
    this.sparks(spot.x, spot.y, ['#ffffff', p.light], 18 * strength, { speed: 900 * (0.7 + strength * 0.3), size: 58, life: 0.36, towards: Math.atan2(-0.35, away), cone: 1.1 });
    if (great || critical || ko) {
      this.flash(critical ? '#fff3c4' : p.core, 0.3);
      this.rush(spot.x, spot.y, critical ? '#ffe9a0' : '#ffffff', { time: hold + 260, alpha: ko ? 0.6 : 0.4 });
      this.flare(spot.x, spot.y, critical ? '#ffd23c' : p.light, { size: 460 + strength * 80, time: 420 });
      this.ring(spot.x, spot.y, '#ffffff', { to: 300, time: 460, delay: 60 });
      this.ring(spot.x, spot.floor, p.light, { to: 330, flat: 0.28, time: 560, behind: true });
    }
    if (critical) {
      // A cut across the whole stage.
      const gold = { core: '#ffffff', light: '#fff0a8', main: '#ffc21f', deep: '#ff7a00' };
      this.slash(spot.x, spot.y, gold, { angle: -0.42 * away, length: (this.width / this.unit) * 1.5, width: 34, bend: 0.03, time: 460 });
      this.slash(spot.x, spot.y, gold, { angle: 0.95 * away, length: 460, width: 20, bend: 0.05, time: 380, delay: 60 });
    }
  }

  /** The name and HP of whoever is hit jump as well. */
  jolt({ side, place }, strength) {
    const hud = this.landscape.querySelector(`.arena-huds.${side}`)?.children[place];
    const reach = Math.min(9, 3 + strength * 2.6);
    hud?.animate?.([0, 1, -0.8, 0.5, -0.3, 0].map((share, i) => ({ transform: `translate(${share * reach}px, ${(i % 2 ? 0.5 : -0.4) * share * reach}px)` })), { duration: 260 / pace.current, easing: 'linear' });
  }

  hurt({ status }, spot) {
    const p = paletteOf(AILMENTS[status] ?? 'normal');
    this.sparks(spot.x, spot.y, ['#ffffff', p.light], 14, { speed: 380, size: 26 });
    this.puffs(spot.x, spot.y, [p.light, p.main], 7, { speed: 140, size: 44, alpha: 0.6 });
    this.shake(0.22);
    this.jolt(spot, 0.5);
  }

  /** Whoever is aimed at steps aside. */
  dodge(cue, spot) {
    this.ghosts(spot, '#8fb4ff', (share) => ({ x: Math.sin(share * Math.PI) * -spot.facing * spot.size * 0.42 }), { count: 6, over: 260, time: 240, alpha: 0.6 });
    this.puffs(spot.x, spot.floor, ['#ffffff'], 7, { speed: 240, size: 34, flat: 0.2, light: false, alpha: 0.45, life: 0.5 });
  }

  /** A move that does nothing at all. */
  nothing(cue, spot) {
    this.ring(spot.x, spot.y, '#7f8aa3', { to: 110, time: 360, alpha: 0.6 });
    this.puffs(spot.x, spot.y, ['#aab4c8', '#5a6274'], 10, { speed: 170, size: 46, light: false, alpha: 0.5 });
  }

  faint({ element, last, time }, spot) { faint(this, spot, { p: paletteOf(element), time, last }); }

  mega({ name, time }, spot) { mega(this, spot, { name, reveal: REVEAL, time }); }

  tera({ element, name, time }, spot) { tera(this, spot, { element, name, reveal: REVEAL, time }); }

  switch({ beast, element, name, time }, spot) {
    if (beast) loom(this, spot, { p: paletteOf(element), name, time });
    else enter(this, spot);
  }

  form(cue, spot) {
    const p = paletteOf('psychic');
    this.glow(spot.x, spot.y, '#ffffff', { radius: 190, time: 520, swell: true });
    this.ring(spot.x, spot.y, p.light, { to: 170 });
    this.embers(spot.x, spot.y, ['#ffffff', p.light, p.main], 28, { speed: 340, size: 14 });
    this.shake(0.3);
  }

  heal(cue, spot) {
    const colors = ['#ffffff', '#c9ffe6', '#6df0c0'];
    this.rise(spot, colors, 1);
    this.glow(spot.x, spot.y, '#6df0c0', { radius: 170, time: 560, alpha: 0.7, swell: true });
    this.ring(spot.x, spot.floor, '#8ff5d0', { to: 150, flat: 0.28, time: 520, behind: true });
    for (let i = this.count(14); i > 0; i -= 1) this.emit({ picture: flareOf(pick(colors)), x: spot.x + rand(-0.45, 0.45) * spot.size, y: spot.y + rand(-0.4, 0.4) * spot.size, vy: -rand(30, 90) * this.unit, age: -rand(0, 0.25), life: rand(0.3, 0.6), size: rand(18, 44) * this.unit });
  }

  raise(cue, spot) {
    this.rise(spot, ['#fff1c9', '#ffb347', '#ff5f3c'], 1);
    this.ring(spot.x, spot.floor, '#ff9a4a', { from: 150, to: 40, flat: 0.28, time: 380, behind: true });
    this.glow(spot.x, spot.floor, '#ff7a3c', { radius: 150, flat: 0.5, time: 480, behind: true });
    this.chevrons(spot, '#ffc46b', -1);
  }

  lower(cue, spot) {
    this.rise(spot, ['#d9e9ff', '#6aa8ff', '#3f5fe0'], -1);
    this.glow(spot.x, spot.floor, '#3f5fe0', { radius: 150, flat: 0.5, time: 480, behind: true });
    this.chevrons(spot, '#7fb2ff', 1);
  }

  /** Lines of light that run up or down around a Pokémon. */
  rise(spot, colors, direction) {
    for (let i = this.count(34); i > 0; i -= 1) {
      const left = rand(-0.5, 0.5);
      this.emit({
        picture: emberOf(pick(colors)), x: spot.x + left * spot.size, y: direction > 0 ? spot.floor : spot.top + spot.size * 0.1, vy: -direction * rand(260, 620) * this.unit, drag: 0.8,
        age: -rand(0, 0.24), life: rand(0.25, 0.5), size: rand(12, 30) * this.unit, wide: 1.3, along: true, behind: i % 3 === 0,
      });
    }
  }

  chevrons(spot, color, direction) {
    for (let i = 0; i < 3; i += 1) {
      this.layer(360, (ctx, t) => {
        const wide = spot.size * 0.26;
        ctx.translate(spot.x, spot.y - direction * spot.size * 0.1 + direction * spot.size * 0.42 * easeOut(t) + direction * -i * 17 * this.unit);
        ctx.globalAlpha = arc(t);
        ctx.lineJoin = 'miter';
        for (const [tint, line] of [[color, 9], ['#ffffff', 3]]) {
          ctx.strokeStyle = tint;
          ctx.lineWidth = line * this.unit;
          ctx.beginPath();
          ctx.moveTo(-wide, -direction * wide * 0.42);
          ctx.lineTo(0, 0);
          ctx.lineTo(wide, -direction * wide * 0.42);
          ctx.stroke();
        }
      }, { delay: i * 60, light: true });
    }
  }

  ailment({ status }, spot) {
    const element = AILMENTS[status] ?? 'normal';
    const p = paletteOf(element);
    const { x, y, floor, size } = spot;
    this.night(560, { color: p.dark, alpha: 0.5 });
    this.glow(x, y, p.main, { radius: 170, time: 560, alpha: 0.7 });
    if (element === 'fire') this.puffs(x, floor, [p.core, p.light, p.main, p.deep], 30, { speed: 40, up: 330, spread: 62, size: 44, over: 260, life: 0.45, grow: 1.2 });
    else if (element === 'electric') {
      for (let i = 0; i < 6; i += 1) this.bolt({ x: x - rand(0.3, 0.55) * size, y: y + rand(-0.4, 0.4) * size }, { x: x + rand(0.3, 0.55) * size, y: y + rand(-0.4, 0.4) * size }, p, { delay: i * 70, width: 3, time: 200, branches: 1 });
    } else if (element === 'ice') {
      this.debris(x, y, [shardOf(p.light, p.deep), shardOf('#ffffff', p.main)], 16, { speed: 260, size: 12, floor });
      this.puffs(x, floor, ['#ffffff', p.light], 14, { speed: 200, size: 54, flat: 0.3, alpha: 0.5 });
    } else if (element === 'poison') IMPACT.poison(this, spot, p, 0.7);
    else {
      for (let i = 0; i < 9; i += 1) {
        const [turn, late] = [(i / 9) * TAU, i * 30];
        this.layer(560, (ctx, t) => {
          ctx.globalAlpha = arc(t);
          this.stamp(ctx, i % 2 ? puffOf(p.light, 0) : flareOf(p.main), x + Math.cos(turn + t * 4) * size * 0.4, y - size * 0.2 + Math.sin(turn + t * 4) * size * 0.14, 40 * this.unit);
        }, { delay: late, light: true });
      }
    }
    this.jolt(spot, 0.4);
  }

  /** A wall of light: cells that light up from where it is struck. */
  guard(cue, spot) {
    const { x, y, size, facing } = spot;
    const cell = size * 0.115;
    const cells = [];
    for (let row = -4; row <= 4; row += 1) {
      for (let column = -4; column <= 4; column += 1) {
        const [left, up] = [(column + (row % 2 ? 0.5 : 0)) * cell * 1.78, row * cell * 1.54];
        const far = Math.hypot(left, up) / (size * 0.62);
        if (far <= 1) cells.push({ left, up, far });
      }
    }
    this.layer(520, (ctx, t) => {
      ctx.translate(x + facing * size * 0.12, y);
      for (const { left, up, far } of cells) {
        const lit = clamp(1 - Math.abs(t * 1.7 - far) * 2.6);
        ctx.globalAlpha = Math.min(1, t * 9, (1 - t) * 3) * (0.25 + lit * 0.75);
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) ctx.lineTo(left + Math.cos((i / 6) * TAU + TAU / 12) * cell * 0.94, up + Math.sin((i / 6) * TAU + TAU / 12) * cell * 0.94);
        ctx.closePath();
        ctx.fillStyle = lit > 0.3 ? '#a8f0ff88' : '#4fb8ff30';
        ctx.fill();
        ctx.lineWidth = 2 * this.unit;
        ctx.strokeStyle = '#c9f6ff';
        ctx.stroke();
      }
    }, { light: true });
    this.ring(x, y, '#8fe3ff', { to: 170, time: 420 });
    this.flare(x + facing * size * 0.3, y, '#8fe3ff', { size: 260, time: 300 });
    this.sparks(x + facing * size * 0.3, y, ['#ffffff', '#8fe3ff'], 20, { speed: 520, size: 34, towards: facing > 0 ? 0 : Math.PI, cone: 1.2 });
    this.shake(0.35, { x: -facing * 5 });
  }
}
