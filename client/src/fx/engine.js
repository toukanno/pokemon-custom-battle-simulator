import { pace } from '../utils/pace.js';
import * as brushes from './brushes.js';
import { TAU, arc, clamp, easeOut, lerp, pick, rand } from './maths.js';

/**
 * What every effect is made with: two canvases, one behind the Pokémon and one
 * in front of them, a camera that moves the whole stage, and a clock that can be
 * held for the moment of an impact. Particles fly on their own; layers draw
 * themselves from how far they have come (0 to 1).
 */

const MAX_PARTICLES = 640;
const SPOTS = ['player', 'opponent', 'player0', 'player1', 'opponent0', 'opponent1'];
// A frame this slow means that the device can't keep up.
const SLOW_FRAME = 26;
// Kept for the whole visit, so that a slow phone doesn't have to find out again in every match.
const quality = { density: 1, ratio: 2 };

const rested = () => ({ x: 0, y: 0, zoom: 1, roll: 0 });

export default class Engine {
  constructor({ front, back, camera }) {
    this.camera = camera;
    this.landscape = camera.parentElement;
    this.canvases = [front, back];
    this.front = front.getContext('2d');
    this.back = back.getContext('2d');
    this.lastFlash = -1000;
    this.frame = null;
    this.tick = this.tick.bind(this);
    this.reset();
  }

  reset() {
    this.particles = [];
    this.layers = [];
    this.queue = [];
    this.speed = 1; // of the effects; 0 while an impact is held
    this.held = 0;
    this.slow = null;
    this.trauma = 0;
    this.push = { x: 0, y: 0, zoom: 0 };
    this.view = rested();
    this.goal = { ...rested(), rate: 9, left: 0 };
    this.lens = { ...rested(), tilt: 0 };
    this.slowFrames = 0;
  }

  // ---- Running ----

  /** Fits the canvases to the stage and notes where every Pokémon stands. */
  measure() {
    const { offsetWidth: width, offsetHeight: height } = this.camera;
    const ratio = Math.min(window.devicePixelRatio || 1, quality.ratio);
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.unit = clamp(width / 640, 0.68, 1.5);
    for (const canvas of this.canvases) {
      const [across, down] = [Math.round(width * ratio), Math.round(height * ratio)];
      if (canvas.width !== across || canvas.height !== down) Object.assign(canvas, { width: across, height: down });
    }
    // The camera may be on its way, so the places are read without what it adds.
    const { transform } = this.camera.style;
    this.camera.style.transform = 'none';
    const box = this.camera.getBoundingClientRect();
    this.spots = Object.fromEntries(SPOTS.map((spot) => {
      const [, side, place = 0] = /^(\D+)(\d)?$/.exec(spot);
      const model = this.camera.querySelector(`.arena-combatant.${side}.place-${place} .arena-model`);
      const at = model?.getBoundingClientRect();
      const facing = side === 'player' ? 1 : -1;
      if (!at?.width) return [spot, { side, place, facing, x: width * (side === 'player' ? 0.25 : 0.71), y: height * 0.5, size: width * 0.25, floor: height * 0.6, left: 0, top: 0 }];
      const [left, top, size] = [at.left - box.left, at.top - box.top, at.width];
      return [spot, { side, place, facing, model, left, top, size, x: left + size / 2, y: top + size * 0.58, floor: top + size * 0.95 }];
    }));
    this.camera.style.transform = transform;
  }

  start() {
    if (this.frame !== null) return;
    this.started = performance.now();
    this.previous = null;
    this.frame = requestAnimationFrame(this.tick);
  }

  tick(now) {
    // Only the time between two frames counts: a busy browser stamps them with a time from before the start.
    const first = this.previous === null;
    const gap = first ? 0 : now - this.previous;
    this.previous = now;
    // The tab was hidden: whatever was going on is long over.
    if (gap > 1000 || (first && now - this.started > 1000)) {
      this.clear();
      return;
    }
    this.watchFrames(gap);
    const real = gap * pace.current;
    this.keepTime(real);
    this.moveCamera(real / 1000);
    const step = real * this.speed;

    for (const canvas of [this.back, this.front]) {
      canvas.setTransform(1, 0, 0, 1, 0, 0);
      canvas.globalAlpha = 1;
      canvas.globalCompositeOperation = 'source-over';
      canvas.clearRect(0, 0, canvas.canvas.width, canvas.canvas.height);
    }

    const due = this.queue.filter((entry) => { entry.left -= step; return entry.left <= 0; });
    if (due.length) {
      this.queue = this.queue.filter(({ left }) => left > 0);
      due.forEach(({ task }) => task());
    }

    this.layers = this.layers.filter((layer) => {
      layer.age += layer.steady ? real : step;
      if (layer.age < 0) return true;
      const progress = Math.min(1, layer.age / layer.time);
      const ctx = layer.behind ? this.back : this.front;
      ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = layer.light ? 'lighter' : 'source-over';
      layer.draw(ctx, progress, step / 1000);
      return progress < 1;
    });
    this.moveParticles(step / 1000);

    const busy = this.layers.length || this.particles.length || this.queue.length || this.held > 0 || this.slow || this.trauma > 0 || !this.atRest();
    if (busy) this.frame = requestAnimationFrame(this.tick);
    else {
      this.frame = null;
      this.camera.style.transform = '';
    }
  }

  /** Draws less when a device can't keep up: fewer particles first, then a coarser picture. */
  watchFrames(gap) {
    this.slowFrames = Math.max(0, this.slowFrames + (gap > SLOW_FRAME ? 1 : -0.5));
    if (this.slowFrames < 24) return;
    this.slowFrames = 0;
    if (quality.density > 0.5) quality.density = 0.5;
    else if (quality.ratio > 1) {
      quality.ratio = 1;
      this.queue.push({ left: 0, task: () => this.measure() });
    } else quality.density = 0.3;
  }

  clear() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.reset();
    this.paceFigures(1);
    this.camera.style.transform = '';
    delete this.landscape.dataset.cinema;
    for (const canvas of [this.back, this.front]) {
      canvas.setTransform(1, 0, 0, 1, 0, 0);
      canvas.clearRect(0, 0, canvas.canvas.width, canvas.canvas.height);
    }
  }

  later(ms, task) {
    this.queue.push({ left: ms, task });
  }

  /** `behind` draws under the Pokémon, `light` adds up with what is there, `steady` goes on while time is held. */
  layer(time, draw, { delay = 0, behind = false, light = false, steady = false } = {}) {
    this.layers.push({ age: -delay, time: Math.max(1, time), draw, behind, light, steady });
  }

  // ---- Time ----

  /** Holds everything for the moment of an impact, and lets it go on slowly if asked to. */
  hold(ms, slow = null) {
    this.held = Math.max(this.held, ms);
    if (slow) this.slow = { ...slow, all: slow.time };
  }

  keepTime(real) {
    let speed = 1;
    if (this.held > 0) {
      this.held -= real;
      speed = 0;
    } else if (this.slow) {
      this.slow.time -= real;
      speed = lerp(1, this.slow.speed, Math.min(1, (this.slow.time / this.slow.all) * 1.6));
      if (this.slow.time <= 0) {
        this.slow = null;
        speed = 1;
      }
    }
    if (speed !== this.speed || speed !== 1) this.paceFigures(speed);
    this.speed = speed;
  }

  /** The Pokémon are moved by the style sheet, so their clocks follow this one. */
  paceFigures(speed) {
    for (const animation of this.camera.getAnimations?.({ subtree: true }) ?? []) {
      if (animation.effect?.target?.closest?.('.arena-model')) animation.playbackRate = speed;
    }
  }

  // ---- Camera ----

  /** Looks at a point for a while and then goes back. */
  look({ x, y }, { zoom = 1.12, time = 600, rate = 9, roll = 0 } = {}) {
    this.goal = { x: x - this.width / 2, y: y - this.height / 2, zoom, roll, rate, left: time };
  }

  /** A jolt: `strength` from 0 to 1, thrown in a direction. */
  shake(strength, { x = 0, y = 0, zoom = 0 } = {}) {
    this.trauma = Math.min(1, Math.max(this.trauma, strength));
    this.push.x += x * this.unit;
    this.push.y += y * this.unit;
    this.push.zoom = Math.max(this.push.zoom, zoom);
  }

  atRest() {
    const { x, y, zoom } = this.view;
    return this.goal.left <= 0 && zoom < 1.002 && Math.abs(x) + Math.abs(y) < 0.5 && Math.abs(this.push.x) + Math.abs(this.push.y) < 0.3;
  }

  moveCamera(seconds) {
    const { view, goal, push } = this;
    goal.left -= seconds * 1000;
    const target = goal.left > 0 ? goal : rested();
    const share = 1 - Math.exp(-(goal.left > 0 ? goal.rate : 7) * seconds);
    for (const key of ['x', 'y', 'zoom', 'roll']) view[key] += (target[key] - view[key]) * share;
    const settle = Math.exp(-13 * seconds);
    for (const key of ['x', 'y', 'zoom']) push[key] *= settle;
    this.trauma = Math.max(0, this.trauma - seconds * 1.9);
    this.clock = (this.clock ?? 0) + seconds;
    const force = this.trauma ** 2 * 15 * this.unit;
    const wave = (speed, turn) => Math.sin(this.clock * speed + turn) * 0.6 + Math.sin(this.clock * speed * 1.71 + turn * 2.3) * 0.4;

    let zoom = view.zoom + push.zoom;
    const roll = view.roll + this.trauma ** 2 * 0.9 * wave(61, 4);
    // Looks at the point as far as the edge of the stage allows it.
    const reach = (zoom - 1) / 2;
    const x = clamp(-view.x * zoom, -reach * this.width, reach * this.width) + push.x + force * wave(83, 0);
    const y = clamp(-view.y * zoom, -reach * this.height, reach * this.height) + push.y + force * wave(71, 1.7);
    // Never shows what lies beyond the edge.
    const tilt = Math.abs(roll) * (Math.PI / 180);
    zoom = Math.max(zoom, 1 + (2 * Math.abs(x)) / this.width + (tilt * this.height) / this.width, 1 + (2 * Math.abs(y)) / this.height + (tilt * this.width) / this.height);
    this.lens = { x, y, zoom, tilt: roll * (Math.PI / 180) };
    this.camera.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${roll.toFixed(3)}deg) scale(${zoom.toFixed(4)})`;
  }

  /** Draws on the glass instead of on the stage: what follows doesn't move with the camera. */
  onGlass(ctx) {
    const { x, y, zoom, tilt } = this.lens;
    ctx.translate(this.width / 2, this.height / 2);
    ctx.rotate(-tilt);
    ctx.scale(1 / zoom, 1 / zoom);
    ctx.translate(-this.width / 2 - x, -this.height / 2 - y);
  }

  /** The names and HP make room for a scene. */
  cinema(time) {
    this.landscape.dataset.cinema = 'on';
    const scene = {};
    this.scene = scene;
    this.layer(time, (ctx, t) => { if (t >= 1 && this.scene === scene) delete this.landscape.dataset.cinema; }, { steady: true });
  }

  // ---- Particles ----

  count(wanted) {
    return Math.max(1, Math.round(wanted * quality.density * (this.width < 520 ? 0.72 : 1)));
  }

  /**
   * One flying picture. `grow` is its size at the end against that at the start,
   * `along` turns it the way it flies, `flip` lets it tumble like a leaf.
   */
  emit(particle) {
    if (this.particles.length >= MAX_PARTICLES) return;
    this.particles.push({ vx: 0, vy: 0, drag: 0, gravity: 0, spin: 0, angle: 0, age: 0, life: 0.5, size: 10, wide: 1, grow: 1, alpha: 1, inside: 0.06, outside: 0.5, light: true, along: false, flip: 0, behind: false, ...particle });
  }

  moveParticles(step) {
    this.particles = this.particles.filter((one) => {
      one.age += step;
      if (one.age >= one.life) return false;
      if (one.age < 0) return true;
      const kept = Math.max(0, 1 - one.drag * step);
      one.vx *= kept;
      one.vy = one.vy * kept + one.gravity * step;
      one.steer?.(one, step);
      one.x += one.vx * step;
      one.y += one.vy * step;
      one.angle += one.spin * step;
      if (one.floor && one.y > one.floor && one.vy > 0) {
        one.y = one.floor;
        one.vy *= -0.35;
        one.vx *= 0.6;
        one.spin *= 0.5;
      }
      return true;
    });
    // What gives light comes last, over what doesn't.
    for (const light of [false, true]) {
      for (const one of this.particles) if (one.light === light && one.age >= 0) this.drawParticle(one);
    }
  }

  drawParticle(one) {
    const t = one.age / one.life;
    const ctx = one.behind ? this.back : this.front;
    const alpha = one.alpha * Math.min(1, t / one.inside, (1 - t) / one.outside);
    if (alpha <= 0.01) return;
    const size = one.size * lerp(1, one.grow, one.grow > 1 ? easeOut(t) : t);
    const picture = one.pictures ? one.pictures[Math.min(one.pictures.length - 1, Math.floor(t * one.pictures.length))] : one.picture;
    const angle = one.along ? Math.atan2(one.vy, one.vx) : one.angle;
    const wide = size * one.wide * (one.along ? clamp(Math.hypot(one.vx, one.vy) / (260 * this.unit), 0.35, 2.2) : 1);
    const high = size * (picture.height / picture.width) * (one.along ? one.wide : one.wide === 1 ? 1 : 1 / one.wide) * (one.flip ? Math.cos(one.age * one.flip + one.size) : 1);
    ctx.globalCompositeOperation = one.light ? 'lighter' : 'source-over';
    ctx.globalAlpha = alpha;
    const [cos, sin] = [Math.cos(angle) * this.ratio, Math.sin(angle) * this.ratio];
    ctx.setTransform(cos, sin, -sin, cos, one.x * this.ratio, one.y * this.ratio);
    // Things fly head first: the bright end of a streak is where the particle is.
    ctx.drawImage(picture, one.along ? -wide * 0.8 : -wide / 2, -high / 2, wide, high);
  }

  // ---- Things that many effects share ----

  /** Copies a picture around a point. */
  stamp(ctx, picture, x, y, width, height = width, angle = 0) {
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.drawImage(picture, -width / 2, -height / 2, width, height);
    if (angle) ctx.rotate(-angle);
    ctx.translate(-x, -y);
  }

  /** Darkens the stage behind the Pokémon, so that light stands out. Brighter around `at`. */
  night(time, { color = '#05070f', alpha = 0.7, at = null, delay = 0, inside = 0.12, outside = 0.3 } = {}) {
    this.layer(time, (ctx, t) => {
      ctx.globalAlpha = alpha * Math.min(1, t / inside, (1 - t) / outside);
      if (at) {
        const gradient = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, this.width * 0.7);
        gradient.addColorStop(0, brushes.rgba(color, 0.55));
        gradient.addColorStop(0.5, brushes.rgba(color, 0.92));
        gradient.addColorStop(1, color);
        ctx.fillStyle = gradient;
      } else ctx.fillStyle = color;
      ctx.fillRect(0, 0, this.width, this.height);
    }, { behind: true, delay });
  }

  /** One soft flash. Two never follow within half a second, so it can't flicker. */
  flash(color = '#ffffff', alpha = 0.3, time = 240) {
    const now = performance.now();
    if (now - this.lastFlash < 500) return;
    this.lastFlash = now;
    this.layer(time, (ctx, t) => {
      ctx.globalAlpha = alpha * (1 - t) ** 1.5;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, this.width, this.height);
    }, { steady: true });
  }

  glow(x, y, color, { radius = 120, time = 380, delay = 0, alpha = 0.8, swell = false, flat = 1, behind = false } = {}) {
    const picture = brushes.glowOf(color);
    this.layer(time, (ctx, t) => {
      ctx.globalAlpha = alpha * (swell ? arc(t) : (1 - t) ** 1.4);
      const size = 2 * radius * this.unit * (swell ? lerp(0.4, 1, easeOut(t)) : lerp(0.75, 1.15, easeOut(t)));
      this.stamp(ctx, picture, x, y, size, size * flat);
    }, { delay, light: true, behind });
  }

  /** A wave that runs outwards. With `flat` it lies on the ground. */
  ring(x, y, color, { from = 10, to = 150, time = 420, delay = 0, flat = 1, alpha = 1, behind = false } = {}) {
    const picture = brushes.waveOf(color);
    this.layer(time, (ctx, t) => {
      ctx.globalAlpha = alpha * (1 - t) ** 1.2;
      const size = 2 * lerp(from, to, easeOut(t)) * this.unit;
      this.stamp(ctx, picture, x, y, size, size * flat);
    }, { delay, light: true, behind });
  }

  flare(x, y, color, { size = 220, time = 260, delay = 0, turn = 0, alpha = 1 } = {}) {
    const [star, line] = [brushes.flareOf(color), brushes.glowOf(color)];
    this.layer(time, (ctx, t) => {
      ctx.globalAlpha = alpha * (1 - t) ** 1.5;
      const now = size * this.unit * lerp(0.7, 1.25, easeOut(t));
      this.stamp(ctx, star, x, y, now, now, turn + t * 0.3);
      this.stamp(ctx, line, x, y, now * 2.4, now * 0.1);
    }, { delay, light: true, steady: true });
  }

  /** Sparks that fly away from a point, everywhere or in a cone around `towards`. */
  sparks(x, y, colors, count, { speed = 520, size = 34, life = 0.45, gravity = 0, towards = null, cone = 0.6, drag = 3.2, up = 0, floor = 0, delay = 0, slim = 0.8, behind = false } = {}) {
    for (let i = this.count(count); i > 0; i -= 1) {
      const angle = towards === null ? rand(0, TAU) : towards + rand(-cone, cone);
      const velocity = rand(0.3, 1.1) * speed * this.unit;
      this.emit({
        picture: brushes.streakOf(pick(colors)), x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - up * this.unit, drag, gravity: gravity * this.unit, floor,
        age: -delay / 1000, life: life * rand(0.6, 1.2), size: size * rand(0.6, 1.3) * this.unit, wide: slim, along: true, inside: 0.02, behind,
      });
    }
  }

  /** Points of light. */
  embers(x, y, colors, count, { speed = 200, size = 11, life = 0.8, gravity = -60, spread = 0, up = 0, drag = 1.8, delay = 0, over = 0, behind = false, rise = 0 } = {}) {
    for (let i = this.count(count); i > 0; i -= 1) {
      const angle = rand(0, TAU);
      const velocity = rand(0.1, 1) * speed * this.unit;
      this.emit({
        picture: brushes.emberOf(pick(colors)), x: x + rand(-1, 1) * spread * this.unit, y: y - rand(0, rise) * this.unit, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - up * rand(0.4, 1.2) * this.unit, drag, gravity: gravity * this.unit,
        age: -(delay + rand(0, over)) / 1000, life: life * rand(0.5, 1.2), size: size * rand(0.4, 1.3) * this.unit, grow: 0.3, behind,
      });
    }
  }

  /**
   * Clouds: fire, dust, smoke. `colors` are passed through from young to old.
   * They cover each other instead of adding up, or fire would only turn white.
   */
  puffs(x, y, colors, count, { speed = 150, size = 60, life = 0.5, grow = 1.9, gravity = -90, drag = 2.6, light = false, alpha = 0.9, spread = 0, towards = null, cone = 0.5, up = 0, flat = 1, delay = 0, over = 0, behind = false } = {}) {
    for (let i = this.count(count); i > 0; i -= 1) {
      const angle = towards === null ? rand(0, TAU) : towards + rand(-cone, cone);
      const velocity = rand(0.2, 1) * speed * this.unit;
      const variant = i % 3;
      this.emit({
        pictures: colors.map((color) => brushes.puffOf(color, variant)), x: x + rand(-1, 1) * spread * this.unit, y: y + rand(-1, 1) * spread * 0.5 * flat * this.unit,
        vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity * flat - up * rand(0.5, 1.1) * this.unit, drag, gravity: gravity * this.unit,
        age: -(delay + rand(0, over)) / 1000, life: life * rand(0.6, 1.2), size: size * rand(0.6, 1.2) * this.unit, grow, alpha, light, angle: rand(0, TAU), spin: rand(-2, 2), behind,
      });
    }
  }

  /** Solid things with a weight: rocks, splinters, leaves, drops. */
  debris(x, y, pictures, count, { speed = 330, size = 18, life = 0.8, gravity = 900, up = 260, drag = 0.6, floor = 0, spread = 0, flip = 0, light = false, wide = 1, along = false, delay = 0, over = 0, spin = 9, alpha = 1, towards = null, cone = 0.6 } = {}) {
    for (let i = this.count(count); i > 0; i -= 1) {
      const angle = towards === null ? rand(0, TAU) : towards + rand(-cone, cone);
      const velocity = rand(0.2, 1) * speed * this.unit;
      this.emit({
        picture: pick(pictures), x: x + rand(-1, 1) * spread * this.unit, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - up * rand(0.3, 1.1) * this.unit, drag, gravity: gravity * this.unit, floor,
        age: -(delay + rand(0, over)) / 1000, life: life * rand(0.6, 1.15), size: size * rand(0.5, 1.3) * this.unit, angle: rand(0, TAU), spin: rand(-spin, spin), flip: flip && rand(0.6, 1.2) * flip, light, wide, along, inside: 0.02, outside: 0.25, alpha,
      });
    }
  }

  /** Energy between two points: it shoots out, runs on and thins away. */
  beam(from, to, { core, light, main, deep }, { time = 420, width = 60, delay = 0, grow = 0.2, wave = 0, turn = 0 } = {}) {
    const current = brushes.currentOf([core, light, main, deep]);
    const [ember, glow] = [brushes.emberOf(light), brushes.glowOf(main)];
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const full = Math.hypot(to.x - from.x, to.y - from.y);
    this.layer(time, (ctx, t) => {
      const length = full * easeOut(clamp(t / grow));
      const thick = width * this.unit * Math.min(1, t * 8) * Math.min(1, (1 - t) * 4.5) * (1 + Math.sin(t * 70) * 0.07);
      ctx.translate(from.x, from.y);
      ctx.rotate(angle);
      ctx.globalAlpha = 0.55;
      ctx.drawImage(glow, -thick * 0.6, -thick * 1.5, length + thick * 1.2, thick * 3);
      ctx.globalAlpha = 1;
      const tile = 230 * this.unit;
      const start = ((t * time * 1.9) / 1000) * 900 * this.unit;
      // In slices, so that it can sway.
      const slice = wave ? 4 * this.unit : tile;
      for (let at = 0; at < length; at += slice) {
        const wide = Math.min(slice, length - at);
        const source = ((((at - start) % tile) + tile) % tile) / tile;
        const sway = wave * this.unit * Math.sin(at / (38 * this.unit) - t * 26 + turn) * Math.min(1, at / (60 * this.unit));
        const part = Math.min(wide / tile, 1 - source);
        ctx.drawImage(current, source * 256, 0, Math.max(1, part * 256), 64, at, sway - thick / 2, part * tile + 0.6, thick);
        if (part < wide / tile) ctx.drawImage(current, 0, 0, Math.max(1, (wide / tile - part) * 256), 64, at + part * tile, sway - thick / 2, wide - part * tile + 0.6, thick);
      }
      // Where it comes from, and its head.
      for (const [x, size] of [[0, 1.7], [length, 2.1]]) ctx.drawImage(ember, x - (thick * size) / 2, -(thick * size) / 2, thick * size, thick * size);
    }, { delay, light: true });
  }

  /** Lightning with branches, struck anew a few times on its way. */
  bolt(from, to, { core, light, main }, { time = 300, width = 5, spread = 0.16, delay = 0, branches = 3, strikes = 4 } = {}) {
    const strike = (a, b, depth, rough) => {
      let points = [a, b];
      for (let i = 0; i < depth; i += 1) {
        points = points.flatMap((point, at) => {
          if (at === 0) return [point];
          const before = points[at - 1];
          const [dx, dy] = [point[0] - before[0], point[1] - before[1]];
          const off = rand(-1, 1) * rough;
          return [[(before[0] + point[0]) / 2 - dy * off, (before[1] + point[1]) / 2 + dx * off], point];
        });
      }
      return points;
    };
    let lines = [];
    let drawn = -1;
    this.layer(time, (ctx, t) => {
      const now = Math.floor(t * strikes);
      if (now !== drawn) {
        drawn = now;
        const trunk = strike([from.x, from.y], [to.x, to.y], 5, spread * 1.6);
        lines = [[trunk, 1]];
        const full = Math.hypot(to.x - from.x, to.y - from.y);
        for (let i = 0; i < branches; i += 1) {
          const root = trunk[Math.floor(rand(4, trunk.length - 6))];
          const angle = Math.atan2(to.y - from.y, to.x - from.x) + rand(-0.9, 0.9);
          const reach = full * rand(0.14, 0.32);
          lines.push([strike(root, [root[0] + Math.cos(angle) * reach, root[1] + Math.sin(angle) * reach], 3, 0.3), 0.5]);
        }
      }
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const left = 1 - ((t * strikes) % 1) * 0.55;
      for (const [color, share, alpha] of [[main, 5.5, 0.16], [main, 2.8, 0.4], [light, 1.5, 0.8], [core, 0.7, 1]]) {
        ctx.strokeStyle = color;
        for (const [line, weight] of lines) {
          ctx.globalAlpha = alpha * left * Math.min(1, (1 - t) * 4);
          ctx.lineWidth = Math.max(0.6, width * this.unit * share * weight);
          ctx.beginPath();
          for (const [x, y] of line) ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
    }, { delay, light: true });
  }

  /** A cut: a crescent that is drawn in an instant and glows on. */
  slash(x, y, { core, light, main, deep }, { angle = -0.7, length = 260, width = 34, bend = 0.2, delay = 0, time = 340 } = {}) {
    this.layer(time, (ctx, t) => {
      const reach = length * this.unit;
      const head = lerp(-0.5, 0.5, easeOut(clamp(t / 0.28)));
      const tail = lerp(-0.5, 0.42, easeOut(clamp((t - 0.22) / 0.78)));
      ctx.translate(x, y);
      ctx.rotate(angle);
      const curve = (at) => -bend * reach * (1 - (at * 2) ** 2);
      const thin = 1 - clamp((t - 0.35) / 0.65) * 0.75;
      for (const [color, share, alpha] of [[deep, 2, 0.35], [main, 1.35, 0.6], [light, 0.85, 0.9], [core, 0.42, 1]]) {
        const half = width * this.unit * share * thin;
        const steps = 14;
        ctx.globalAlpha = alpha * Math.min(1, (1 - t) * 2.2);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i <= steps; i += 1) { const at = lerp(tail, head, i / steps); ctx.lineTo(at * reach, curve(at) - half * 0.5 * Math.sin((i / steps) ** 1.5 * Math.PI)); }
        for (let i = steps; i >= 0; i -= 1) { const at = lerp(tail, head, i / steps); ctx.lineTo(at * reach, curve(at) + half * 0.5 * Math.sin((i / steps) ** 1.5 * Math.PI)); }
        ctx.fill();
      }
    }, { delay, light: true });
  }

  /** Shafts of light that turn around a point. */
  shafts(x, y, colors, { count = 12, length = 420, time = 700, alpha = 0.6, spin = 0.5, width = 0.075, delay = 0, behind = true, swell = false } = {}) {
    const all = Array.from({ length: count }, (_, i) => ({ angle: ((i + rand(-0.25, 0.25)) / count) * TAU, reach: rand(0.55, 1), wide: width * rand(0.5, 1.3), color: colors[i % colors.length] }));
    this.layer(time, (ctx, t) => {
      const reach = length * this.unit * (swell ? easeOut(t) : lerp(0.6, 1, easeOut(t)));
      const strength = alpha * (swell ? Math.min(1, t * 2, (1 - t) * 8) : (1 - t) ** 1.2);
      ctx.translate(x, y);
      for (const color of new Set(colors)) {
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
        gradient.addColorStop(0, brushes.rgba(color, 0.95));
        gradient.addColorStop(0.3, brushes.rgba(color, 0.42));
        gradient.addColorStop(0.65, brushes.rgba(color, 0.1));
        gradient.addColorStop(1, brushes.rgba(color, 0));
        ctx.fillStyle = gradient;
        ctx.globalAlpha = strength;
        ctx.beginPath();
        for (const { angle, reach: own, wide, color: tint } of all) {
          if (tint !== color) continue;
          const turn = angle + t * spin;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(turn - wide) * reach * own, Math.sin(turn - wide) * reach * own);
          ctx.lineTo(Math.cos(turn + wide) * reach * own, Math.sin(turn + wide) * reach * own);
        }
        ctx.fill();
      }
    }, { delay, light: true, behind });
  }

  /** Drawn lines that rush towards a point from the edges. */
  rush(x, y, color = '#ffffff', { time = 420, alpha = 0.55, count = 46, clear = 0.42, behind = false, delay = 0 } = {}) {
    let lines = [];
    let drawn = -1;
    const far = Math.hypot(this.width, this.height);
    this.layer(time, (ctx, t) => {
      const now = Math.floor((t * time) / 70);
      if (now !== drawn) {
        drawn = now;
        lines = Array.from({ length: count }, () => ({ angle: rand(0, TAU), near: rand(clear, clear + 0.3) * this.width * 0.62, wide: rand(0.004, 0.02) }));
      }
      ctx.translate(x, y);
      ctx.globalAlpha = alpha * Math.min(1, t * 8, (1 - t) * 2.5);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const { angle, near, wide } of lines) {
        ctx.moveTo(Math.cos(angle) * near, Math.sin(angle) * near * 0.72);
        ctx.lineTo(Math.cos(angle - wide) * far, Math.sin(angle - wide) * far);
        ctx.lineTo(Math.cos(angle + wide) * far, Math.sin(angle + wide) * far);
      }
      ctx.fill();
    }, { behind, delay, steady: true });
  }

  /** Cracks in the ground that glow and go out. */
  cracks(spot, color, { size = 150, time = 900, count = 7, delay = 0 } = {}) {
    const lines = Array.from({ length: count }, (_, i) => {
      let angle = ((i + rand(-0.3, 0.3)) / count) * TAU;
      let [x, y] = [0, 0];
      return [[0, 0], ...Array.from({ length: 5 }, () => {
        angle += rand(-0.5, 0.5);
        x += Math.cos(angle) * size * 0.22 * this.unit;
        y += Math.sin(angle) * size * 0.075 * this.unit;
        return [x, y];
      })];
    });
    this.layer(time, (ctx, t) => {
      ctx.translate(spot.x, spot.floor);
      ctx.lineJoin = 'round';
      const shown = clamp(t * 7);
      for (const [tint, width, alpha] of [['#000000', 6, 0.7 * Math.min(1, (1 - t) * 2)], [color, 3.4, (1 - t) ** 2]]) {
        ctx.strokeStyle = tint;
        ctx.globalAlpha = alpha;
        for (let i = 1; i < 6; i += 1) {
          ctx.lineWidth = width * this.unit * (1 - i / 7);
          ctx.beginPath();
          for (const line of lines) {
            if (i / 5 > shown) continue;
            ctx.moveTo(...line[i - 1]);
            ctx.lineTo(...line[i]);
          }
          ctx.stroke();
        }
      }
    }, { behind: true, delay });
  }

  // ---- The Pokémon themselves ----

  /** The picture of whoever stands at a place, once it has arrived. */
  pictureAt(spot) {
    const image = spot.model?.querySelector('.arena-figure img');
    return image?.complete && image.naturalWidth ? image : null;
  }

  /** Draws a picture where a Pokémon stands, moved and scaled around its feet. */
  drawAt(ctx, picture, spot, { x = 0, y = 0, scale = 1, tall = scale } = {}) {
    const sink = parseFloat(spot.model?.querySelector('.arena-figure img')?.style.translate.split(' ')[1]) || 0;
    const fit = Math.min(spot.size / picture.width, spot.size / picture.height);
    const [width, height] = [picture.width * fit * scale, picture.height * fit * tall];
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(picture, spot.left + spot.size / 2 - width / 2 + x, spot.top + spot.size - height + y + (sink / 100) * spot.size, width, height);
    ctx.imageSmoothingEnabled = true;
  }

  /** Coloured shadows that a quick Pokémon leaves behind. */
  ghosts(spot, color, path, { count = 6, over = 170, delay = 0, time = 260, alpha = 0.55 } = {}) {
    const image = this.pictureAt(spot);
    if (!image) return;
    const shape = brushes.silhouetteOf(image, color);
    for (let i = 0; i < count; i += 1) {
      const place = path(i / count);
      this.layer(time, (ctx, t) => {
        ctx.globalAlpha = alpha * (1 - t) ** 1.5 * lerp(0.4, 1, i / count);
        this.drawAt(ctx, shape, spot, place);
      }, { delay: delay + (i / count) * over, light: true, behind: true });
    }
  }
}
