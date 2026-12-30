import { pace } from './pace.js';
/**
 * Draws the moves on a canvas over the arena. Every effect is made of simple
 * shapes in code; there are no images. A few kinds of layer do all the work:
 * `particles`, which fly on their own, and `layers`, which draw themselves from
 * how far they have come (0 to 1).
 */

const TAU = Math.PI * 2;
const MAX_PARTICLES = 420;
const rand = (from, to) => from + Math.random() * (to - from);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t * t;
const arc = (t) => Math.sin(Math.PI * Math.max(0, Math.min(1, t)));

// Colours from the bright core outwards, and the shape that a type throws.
const ELEMENTS = {
  normal: { colors: ['#ffffff', '#f4ead0', '#d8c79a'], shape: 'star' },
  fire: { colors: ['#fff3b0', '#ffb52e', '#ff5a1f', '#c8210c'], shape: 'flame', glow: true },
  water: { colors: ['#f0fbff', '#8fd8ff', '#3f97f5', '#1f5fd0'], shape: 'drop' },
  electric: { colors: ['#ffffff', '#fff27a', '#ffd21f'], shape: 'spark', glow: true },
  grass: { colors: ['#eaffc2', '#9be15d', '#4fae3a', '#2c7a2f'], shape: 'leaf' },
  ice: { colors: ['#ffffff', '#d3f7ff', '#8fe0f2', '#55b8dc'], shape: 'shard', glow: true },
  fighting: { colors: ['#fff0d8', '#ff9a4d', '#e2452b', '#9c1d18'], shape: 'star', glow: true },
  poison: { colors: ['#f3c6ff', '#c25fd6', '#8b2fa3', '#55206b'], shape: 'bubble' },
  ground: { colors: ['#f6e2ae', '#d9ad5b', '#a97838', '#6f4b22'], shape: 'rock' },
  flying: { colors: ['#ffffff', '#dfe9ff', '#a9bdf5'], shape: 'feather' },
  psychic: { colors: ['#ffe3f4', '#ff8fc8', '#f0489a', '#9a3fd1'], shape: 'orb', glow: true },
  bug: { colors: ['#f6ffb8', '#cfe34a', '#9db81f', '#6f8712'], shape: 'orb', glow: true },
  rock: { colors: ['#ead9a8', '#c2a65c', '#8d7440', '#5c4a2a'], shape: 'rock' },
  ghost: { colors: ['#e2ccff', '#9a72d8', '#5f3f9e', '#2d1b57'], shape: 'orb', glow: true },
  dragon: { colors: ['#cbbcff', '#9f7bff', '#5f38f0', '#22c3e6'], shape: 'flame', glow: true },
  dark: { colors: ['#f1d8ff', '#8a5aa8', '#4b2f5e', '#1c1226'], shape: 'orb' },
  steel: { colors: ['#ffffff', '#dfe4f2', '#a9b2c9', '#6e7891'], shape: 'shard', glow: true },
  fairy: { colors: ['#ffffff', '#ffd9f0', '#ff9dd6', '#ffe58a'], shape: 'twinkle', glow: true },
};
const AILMENTS = { brn: 'fire', par: 'electric', slp: 'psychic', frz: 'ice', psn: 'poison', tox: 'poison' };
const RAINBOW = ['#ff8fb8', '#ffd27a', '#fff6a8', '#9ff0c0', '#8fd0ff', '#c9a2ff'];

export default class BattleFx {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.particles = [];
    this.layers = [];
    this.timers = new Set();
    this.lastFlash = 0;
    this.frame = null;
    this.tick = this.tick.bind(this);
  }

  // ---- Running ----

  /** Fits the canvas to the arena and notes where both Pokémon stand. */
  measure() {
    const box = this.canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.width = box.width;
    this.height = box.height;
    this.unit = Math.max(0.72, Math.min(1.5, box.width / 640));
    if (this.canvas.width !== Math.round(box.width * ratio) || this.canvas.height !== Math.round(box.height * ratio)) {
      this.canvas.width = Math.round(box.width * ratio);
      this.canvas.height = Math.round(box.height * ratio);
    }
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    // One for each side, and in a double battle one for each place of it.
    this.spots = Object.fromEntries(['player', 'opponent', 'player0', 'player1', 'opponent0', 'opponent1'].map((spot) => {
      const [, side, place = 0] = /^(\D+)(\d)?$/.exec(spot);
      const model = this.canvas.parentElement.querySelector(`.arena-combatant.${side}.place-${place} .arena-model`)?.getBoundingClientRect();
      if (!model) return [spot, { x: box.width * (side === 'player' ? 0.25 : 0.71), y: box.height * 0.5, size: box.width * 0.25, floor: box.height * 0.6 }];
      return [spot, { x: model.left - box.left + model.width / 2, y: model.top - box.top + model.height * 0.56, size: model.width, floor: model.bottom - box.top - model.height * 0.06 }];
    }));
  }

  start() {
    if (this.frame !== null) return;
    this.previous = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  tick(now) {
    const { context: ctx } = this;
    // Slow frames still take their real time, so the effects keep up with the
    // turn. After a pause, such as a hidden tab, carry on instead of jumping.
    const gap = now - this.previous;
    const step = ((gap > 1000 ? 16 : gap) / 1000) * pace.current;
    this.previous = now;
    ctx.clearRect(0, 0, this.width, this.height);

    this.layers = this.layers.filter((layer) => {
      layer.age += step * 1000;
      if (layer.age < layer.delay) return true;
      const progress = Math.min(1, (layer.age - layer.delay) / layer.time);
      ctx.save();
      layer.draw(ctx, progress, step);
      ctx.restore();
      return progress < 1;
    });
    this.particles = this.particles.filter((particle) => {
      particle.age += step;
      if (particle.age >= particle.life) return false;
      if (particle.age < 0) return true;
      const kept = Math.max(0, 1 - particle.drag * step);
      particle.vx *= kept;
      particle.vy = particle.vy * kept + particle.gravity * step;
      particle.x += particle.vx * step;
      particle.y += particle.vy * step;
      particle.angle += particle.spin * step;
      this.drawParticle(particle);
      return true;
    });

    if (this.layers.length || this.particles.length) this.frame = requestAnimationFrame(this.tick);
    else this.frame = null;
  }

  clear() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.particles = [];
    this.layers = [];
    this.context.clearRect(0, 0, this.width ?? 0, this.height ?? 0);
  }

  later(ms, task) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      task();
      this.start();
    }, ms / pace.current);
    this.timers.add(timer);
  }

  layer(time, draw, delay = 0) {
    this.layers.push({ age: 0, time, delay, draw });
  }

  // ---- Shapes ----

  emit(particle) {
    if (this.particles.length >= MAX_PARTICLES) return;
    this.particles.push({ vx: 0, vy: 0, drag: 0, gravity: 0, spin: 0, angle: rand(0, TAU), age: 0, life: 0.5, size: 8, color: '#fff', shape: 'orb', glow: false, ...particle });
  }

  drawParticle({ x, y, size, color, shape, angle, age, life, glow }) {
    const { context: ctx } = this;
    const left = 1 - age / life;
    ctx.save();
    ctx.globalAlpha = Math.min(1, left * 2);
    ctx.translate(x, y);
    if (shape === 'flame') {
      this.drawFlame(size, color, angle, left);
      ctx.restore();
      return;
    }
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    const r = size * (0.5 + left * 0.5);
    // Added to a bright arena, light only turns white; a halo keeps its colour.
    const soft = glow && shape === 'orb';
    if (soft) {
      const { globalAlpha } = ctx;
      ctx.globalAlpha = globalAlpha * 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.9, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = globalAlpha;
    }
    ctx.beginPath();
    if (shape === 'leaf' || shape === 'feather') {
      ctx.ellipse(0, 0, r * 1.5, r * (shape === 'leaf' ? 0.6 : 0.32), 0, 0, TAU);
    } else if (shape === 'shard') {
      ctx.moveTo(0, -r * 1.7); ctx.lineTo(r * 0.55, 0); ctx.lineTo(0, r * 1.7); ctx.lineTo(-r * 0.55, 0);
    } else if (shape === 'rock') {
      for (let i = 0; i < 6; i += 1) ctx.lineTo(Math.cos((i / 6) * TAU) * r * (i % 2 ? 1 : 0.78), Math.sin((i / 6) * TAU) * r * (i % 3 ? 1 : 0.7));
    } else if (shape === 'star' || shape === 'twinkle') {
      const points = shape === 'star' ? 5 : 4;
      const inner = shape === 'star' ? 0.45 : 0.2;
      for (let i = 0; i < points * 2; i += 1) {
        const reach = r * (i % 2 ? inner : shape === 'star' ? 1.2 : 1.7);
        ctx.lineTo(Math.cos((i / points) * Math.PI) * reach, Math.sin((i / points) * Math.PI) * reach);
      }
    } else if (shape === 'spark') {
      ctx.lineWidth = Math.max(1.5, r * 0.35);
      ctx.moveTo(-r * 1.6, 0); ctx.lineTo(-r * 0.3, r * 0.5); ctx.lineTo(r * 0.3, -r * 0.5); ctx.lineTo(r * 1.6, 0);
      ctx.stroke();
      ctx.restore();
      return;
    } else if (shape === 'bubble') {
      ctx.lineWidth = Math.max(1.5, r * 0.25);
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha *= 0.45;
    } else if (shape === 'drop') {
      ctx.ellipse(0, 0, r * 0.75, r, 0, 0, TAU);
    } else {
      ctx.arc(0, 0, r, 0, TAU);
    }
    ctx.closePath();
    ctx.fill();
    if (soft) {
      ctx.fillStyle = '#ffffff4d';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /** A tongue of fire. It licks from side to side and has a brighter heart. */
  drawFlame(size, color, turn, left) {
    const { context: ctx } = this;
    const r = size * (0.45 + left * 0.75);
    const lean = Math.sin(turn + left * 9) * r * 0.55;
    const { globalAlpha } = ctx;
    for (const [tint, share, alpha] of [[color, 1.45, 0.3], [color, 1, 0.95], ['#fff7c9', 0.5, 0.6]]) {
      const w = r * share;
      ctx.globalAlpha = globalAlpha * alpha;
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(lean * share, -w * 1.9);
      ctx.quadraticCurveTo(w * 0.35, -w * 0.9, w * 0.95, r * 0.25);
      ctx.quadraticCurveTo(w * 0.85, w * 0.95 + r * 0.2, 0, w + r * 0.2);
      ctx.quadraticCurveTo(-w * 0.85, w * 0.95 + r * 0.2, -w * 0.95, r * 0.25);
      ctx.quadraticCurveTo(-w * 0.35, -w * 0.7, lean * share, -w * 1.9);
      ctx.fill();
    }
  }

  /** Particles thrown out of a point in every direction. */
  burst(x, y, element, count, { speed = 260, size = 9, life = 0.6, gravity, up = 0 } = {}) {
    const { colors, shape, glow } = ELEMENTS[element];
    const heavy = ['rock', 'drop'].includes(shape);
    for (let i = 0; i < count * this.density(); i += 1) {
      const angle = rand(0, TAU);
      const velocity = rand(0.25, 1) * speed * this.unit;
      this.emit({
        x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - up * this.unit, drag: 2.2, gravity: gravity ?? (heavy ? 620 * this.unit : shape === 'flame' ? -160 : 60),
        spin: rand(-7, 7), life: life * rand(0.6, 1.15), size: size * rand(0.5, 1.3) * this.unit, color: pick(colors), shape, glow,
      });
    }
  }

  // Small screens get fewer particles; they are also closer together there.
  density() {
    return this.width < 520 ? 0.65 : 1;
  }

  ring(x, y, color, { from = 0.1, to = 1.2, width = 7, time = 420, delay = 0, flat = 1, base = 120 } = {}) {
    this.layer(time, (ctx, t) => {
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, width * this.unit * (1 - t * 0.7));
      ctx.beginPath();
      const radius = lerp(from, to, easeOut(t)) * base * this.unit;
      ctx.ellipse(x, y, radius, radius * flat, 0, 0, TAU);
      ctx.stroke();
    }, delay);
  }

  glow(x, y, color, { radius = 120, time = 380, delay = 0, alpha = 0.8, swell = false } = {}) {
    this.layer(time, (ctx, t) => {
      const size = Math.max(1, radius * this.unit * (swell ? easeOut(t) : 0.7 + 0.5 * t));
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, `${color}00`);
      ctx.globalAlpha = alpha * (swell ? arc(t) : 1 - t);
      ctx.fillStyle = gradient;
      ctx.fillRect(x - size, y - size, size * 2, size * 2);
    }, delay);
  }

  /** Dims the scene, so that what is bright stands out. */
  dim(time, alpha = 0.45, color = '#08101c') {
    if (this.dimmed) return;
    this.layer(time, (ctx, t) => {
      ctx.globalAlpha = alpha * Math.min(1, t * 6, (1 - t) * 4);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, this.width, this.height);
    });
  }

  /** One soft flash. Two never follow within half a second, so it can't flicker. */
  flash(color = '#ffffff', alpha = 0.3) {
    const now = performance.now();
    if (now - this.lastFlash < 500) return;
    this.lastFlash = now;
    this.layer(260, (ctx, t) => {
      ctx.globalAlpha = alpha * (1 - t);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, this.width, this.height);
    });
  }

  /** Rays from a point, like a drawn impact. */
  rays(x, y, color, { count = 12, length = 150, time = 300, width = 9 } = {}) {
    const lines = Array.from({ length: count }, (_, i) => ({ angle: ((i + rand(-0.3, 0.3)) / count) * TAU, reach: rand(0.6, 1.1) }));
    this.layer(time, (ctx, t) => {
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = color;
      ctx.translate(x, y);
      for (const { angle, reach } of lines) {
        const near = lerp(12, length * 0.75, easeOut(t)) * reach * this.unit;
        const far = lerp(40, length, easeOut(t)) * reach * this.unit;
        const half = (width * this.unit * (1 - t)) / 2;
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(near, -half); ctx.lineTo(far, 0); ctx.lineTo(near, half);
        ctx.fill();
        ctx.restore();
      }
    });
  }

  /** A curved cut across a point. */
  slash(x, y, color, { angle = -0.7, length = 190, delay = 0, time = 260, width = 20 } = {}) {
    this.layer(time, (ctx, t) => {
      const reach = length * this.unit;
      const head = lerp(-reach / 2, reach / 2, easeOut(Math.min(1, t * 1.7)));
      const tail = lerp(-reach / 2, reach / 2, easeIn(Math.max(0, t * 1.4 - 0.4)));
      ctx.translate(x, y);
      ctx.rotate(angle);
      for (const [tint, share] of [[color, 1], ['#ffffff', 0.45]]) {
        const half = width * this.unit * share * (1 - t * 0.5);
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.moveTo(tail, 0);
        ctx.quadraticCurveTo((head + tail) / 2, -half * 1.6, head, 0);
        ctx.quadraticCurveTo((head + tail) / 2, half * 0.4, tail, 0);
        ctx.fill();
      }
    }, delay);
  }

  /** Lightning between two points, drawn anew a few times on its way. */
  bolt(from, to, colors, { time = 420, width = 5, spread = 34, delay = 0 } = {}) {
    let path = null;
    let drawn = -1;
    this.layer(time, (ctx, t) => {
      const shape = Math.floor(t * 5);
      if (shape !== drawn) {
        drawn = shape;
        path = Array.from({ length: 11 }, (_, i) => {
          const share = i / 10;
          const off = i % 10 === 0 ? 0 : rand(-spread, spread) * this.unit;
          return [lerp(from.x, to.x, share) + off * 0.5, lerp(from.y, to.y, share) + off];
        });
      }
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const shown = Math.max(2, Math.ceil(path.length * Math.min(1, t * 4)));
      for (const [color, share] of [[colors[2] ?? colors[1], 2.6], [colors[1], 1.4], [colors[0], 0.6]]) {
        ctx.globalAlpha = 0.85 * Math.min(1, (1 - t) * 2.5);
        ctx.strokeStyle = color;
        ctx.lineWidth = width * this.unit * share;
        ctx.beginPath();
        for (const [px, py] of path.slice(0, shown)) ctx.lineTo(px, py);
        ctx.stroke();
      }
    }, delay);
  }

  /** A beam that grows from one point to the other and thins out. */
  beam(from, to, colors, { time = 620, width = 34, delay = 0 } = {}) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const full = Math.hypot(to.x - from.x, to.y - from.y);
    this.layer(time, (ctx, t, step) => {
      const length = full * easeOut(Math.min(1, t * 2.6));
      const thickness = width * this.unit * Math.min(1, t * 6) * Math.min(1, (1 - t) * 3.5);
      ctx.translate(from.x, from.y);
      ctx.rotate(angle);
      ctx.lineCap = 'round';
      for (const [color, share, alpha] of [[colors[2] ?? colors[1], 1.7, 0.35], [colors[1], 1, 0.75], [colors[0], 0.45, 1]]) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(0.5, thickness * share * (1 + Math.sin(t * 60) * 0.08));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(length, 0);
        ctx.stroke();
      }
      // Sparks peel off along the way.
      if (Math.random() < step * 60 * 0.7) {
        const along = rand(0, length);
        this.emit({ x: from.x + Math.cos(angle) * along, y: from.y + Math.sin(angle) * along, vx: rand(-60, 60), vy: rand(-90, 30), life: 0.4, size: rand(3, 8) * this.unit, color: pick(colors), glow: true });
      }
    }, delay);
  }

  /** A stream of particles from one point to the other. */
  stream(from, to, element, { count = 44, travel = 380, spreadStart = 8, spreadEnd = 40, size = 11, delay = 0, lift = 0, over = 300, shape } = {}) {
    const look = ELEMENTS[element];
    const total = Math.round(count * this.density());
    for (let i = 0; i < total; i += 1) {
      const seconds = (travel * rand(0.85, 1.15)) / 1000;
      const start = { x: from.x + rand(-1, 1) * spreadStart * this.unit, y: from.y + rand(-1, 1) * spreadStart * this.unit };
      const end = { x: to.x + rand(-1, 1) * spreadEnd * this.unit, y: to.y + rand(-1, 1) * spreadEnd * this.unit };
      // Thrown so that gravity brings it down on the target.
      const gravity = (8 * lift * this.unit) / (seconds * seconds);
      this.emit({
        ...start, vx: (end.x - start.x) / seconds, vy: (end.y - start.y) / seconds - (gravity * seconds) / 2, gravity,
        spin: rand(-9, 9), age: -(delay + (i / total) * over) / 1000, life: seconds, size: size * rand(0.6, 1.3) * this.unit,
        color: pick(look.colors), shape: shape ?? look.shape, glow: look.glow,
      });
    }
  }

  // ---- Moves ----

  /** Plays what a cue of cues.js describes. */
  play(cue) {
    if (!cue?.kind) return;
    this.measure();
    if (!this.width) return;
    const spotOf = (side, position) => (position === undefined ? side : `${side}${position}`);
    const side = spotOf(cue.side, cue.position);
    // A move that hits several is drawn on each of them.
    (cue.targets ?? [{ side: cue.target }]).forEach((target, i) => {
      this.dimmed = i > 0;
      this[cue.kind]?.({ ...cue, side, target: spotOf(target.side, target.position) });
    });
    this.dimmed = false;
    this.start();
  }

  shake(strength) {
    const reach = 5 * strength * this.unit;
    this.canvas.parentElement.animate?.(
      [0, 1, -0.9, 0.7, -0.5, 0.25, 0].map((share, i) => ({ transform: `translate(${share * reach}px, ${(i % 2 ? -0.5 : 0.4) * share * reach}px)` })),
      { duration: 180 + strength * 90, easing: 'linear' },
    );
  }

  gather(spot, element, time) {
    const { colors } = ELEMENTS[element];
    this.glow(spot.x, spot.y, colors[1], { radius: 105, time, alpha: 0.65, swell: true });
    for (let i = 0; i < 16 * this.density(); i += 1) {
      const angle = rand(0, TAU);
      const reach = rand(60, 120) * this.unit;
      const seconds = time / 1000;
      this.emit({ x: spot.x + Math.cos(angle) * reach, y: spot.y + Math.sin(angle) * reach, vx: (-Math.cos(angle) * reach) / seconds, vy: (-Math.sin(angle) * reach) / seconds, life: seconds, size: rand(3, 7) * this.unit, color: pick(colors), glow: true });
    }
  }

  special({ side, target, element, lands, big, time }) {
    const from = this.spots[side];
    const to = { ...this.spots[target] };
    const { colors } = ELEMENTS[element];
    const mouth = { x: lerp(from.x, to.x, 0.14), y: lerp(from.y, to.y, 0.14) };
    // A miss goes past.
    if (!lands) { to.x += (to.x - from.x) * 0.4; to.y -= this.height * 0.3; }
    const wind = big ? 340 : 230;
    const scale = big ? 1.4 : 1;
    this.dim(time, big ? 0.6 : 0.38);
    this.gather(mouth, element, wind);
    this.later(wind, () => {
      if (element === 'fire') {
        this.stream(mouth, to, 'fire', { count: 130 * scale, travel: 330, spreadEnd: 46 * scale, size: 15 * scale, over: 430 });
      } else if (element === 'water') {
        this.beam(mouth, to, ['#f0fbff', '#4fb2fa', '#1a5fd6'], { width: 34 * scale });
        this.stream(mouth, to, 'water', { count: 50 * scale, travel: 330, spreadStart: 16, spreadEnd: 50, size: 10 * scale, over: 420, lift: 14 });
      } else if (element === 'electric') {
        for (let i = 0; i < (big ? 6 : 4); i += 1) this.bolt(mouth, { x: to.x + rand(-24, 24), y: to.y + rand(-24, 24) }, colors, { delay: i * 75, width: 6 * scale, spread: 44, time: 380 });
      } else if (element === 'ice') {
        this.beam(mouth, to, colors, { width: 22 * scale });
        this.stream(mouth, to, 'ice', { count: 54 * scale, travel: 380, spreadStart: 14, spreadEnd: 60, size: 11 * scale, over: 380 });
      } else if (['psychic', 'ghost', 'dark', 'fairy', 'fighting'].includes(element)) {
        for (let i = 0; i < (big ? 5 : 3); i += 1) this.travel(mouth, to, element, { delay: i * 90, size: (44 - i * 4) * scale });
        this.stream(mouth, to, element, { count: 24 * scale, travel: 460, spreadStart: 30, spreadEnd: 60, size: 9 * scale, over: 300 });
      } else if (['dragon', 'steel', 'normal'].includes(element)) {
        this.beam(mouth, to, colors, { width: 40 * scale });
        this.stream(mouth, to, element, { count: 36 * scale, travel: 380, spreadStart: 30, spreadEnd: 60, size: 10 * scale, over: 380 });
      } else if (element === 'flying') {
        for (let i = 0; i < 6; i += 1) this.blade(mouth, to, i * 60, scale);
      } else {
        const heavy = element === 'ground' || element === 'rock';
        this.stream(mouth, to, element, { count: (heavy ? 34 : 64) * scale, travel: 420, spreadStart: 18, spreadEnd: 58, size: (heavy ? 15 : 12) * scale, over: 360, lift: heavy ? 40 : 14 });
      }
    });
    if (lands) this.later(wind + 340, () => this.finale(to, element, scale));
  }

  /** What a special move does around its target. */
  finale(spot, element, scale) {
    const { colors } = ELEMENTS[element];
    const reach = 95 * scale * this.unit;
    if (element === 'fire') {
      this.pillar(spot, 'fire', { count: 80 * scale, size: 17 * scale, reach });
      this.ring(spot.x, spot.floor, colors[2], { to: 1.4 * scale, flat: 0.32, width: 12 });
    } else if (element === 'water') {
      this.burst(spot.x, spot.floor, 'water', 60 * scale, { speed: 260, size: 11, up: 360, life: 0.8 });
      for (let i = 0; i < 3; i += 1) this.ring(spot.x, spot.floor, colors[i], { to: 1.4 * scale, flat: 0.32, delay: i * 80, width: 10 });
    } else if (element === 'electric') {
      for (let i = 0; i < 3; i += 1) this.bolt({ x: spot.x + rand(-60, 60) * this.unit, y: -10 }, { x: spot.x + rand(-20, 20), y: spot.floor }, colors, { delay: i * 80, width: 9 * scale, spread: 30, time: 300 });
      this.ring(spot.x, spot.floor, colors[2], { to: 1.4 * scale, flat: 0.32, width: 10 });
    } else if (element === 'ice') {
      this.crystals(spot, scale);
    } else if (element === 'ground' || element === 'rock') {
      if (element === 'rock') this.boulders(spot, scale);
      this.erupt(spot, element, scale);
      this.shake(1.2 * scale);
    } else if (['grass', 'flying', 'bug', 'fairy'].includes(element)) {
      this.whirl(spot, element, { count: 60 * scale, reach, size: 11 * scale });
    } else if (['psychic', 'dark', 'normal', 'steel'].includes(element)) {
      for (let i = 0; i < 4; i += 1) this.ring(spot.x, spot.y, colors[1 + (i % (colors.length - 1))], { to: 1.35 * scale, delay: i * 75, width: 11, time: 440 });
      this.burst(spot.x, spot.y, element, 26 * scale, { speed: 380, size: 11 });
    } else {
      this.pillar(spot, element, { count: 48 * scale, size: 14 * scale, reach });
      this.ring(spot.x, spot.y, colors[1], { to: 1.3 * scale, width: 11 });
    }
  }

  /** Particles that shoot up around a Pokémon. */
  pillar(spot, element, { count, size, reach }) {
    const { colors, shape, glow } = ELEMENTS[element];
    for (let i = 0; i < count * this.density(); i += 1) {
      this.emit({ x: spot.x + rand(-1, 1) * reach * 0.75, y: spot.floor, vx: rand(-20, 20), vy: -rand(180, 480) * this.unit, drag: 0.6, age: -rand(0, 0.18), life: rand(0.35, 0.6), size: size * rand(0.6, 1.2) * this.unit, color: pick(colors), shape, glow, spin: rand(-6, 6) });
    }
  }

  /** Particles that circle a Pokémon, from its feet up. */
  whirl(spot, element, { count, reach, size }) {
    const { colors, shape, glow } = ELEMENTS[element];
    const parts = Array.from({ length: Math.round(count * this.density()) }, () => ({ turn: rand(0, TAU), level: Math.random(), color: pick(colors), scale: rand(0.6, 1.3), speed: rand(9, 14) }));
    this.layer(560, (ctx, t) => {
      for (const { turn, level, color, scale, speed } of parts) {
        const angle = turn + t * speed;
        const width = reach * (0.45 + 0.7 * level) * Math.min(1, t * 4);
        const height = spot.floor - level * reach * 1.9 * easeOut(Math.min(1, t * 1.6));
        this.drawParticle({ x: spot.x + Math.cos(angle) * width, y: height + Math.sin(angle) * width * 0.28, size: size * scale * this.unit, color, shape, glow, angle, age: t, life: 1 });
      }
    });
  }

  /** Ice that grows around the target and breaks. */
  crystals(spot, scale) {
    const { colors } = ELEMENTS.ice;
    const spikes = Array.from({ length: 11 }, (_, i) => ({ angle: -Math.PI * (0.06 + (i / 10) * 0.88), length: rand(80, 150) * scale * this.unit, half: rand(9, 17) * scale * this.unit, color: colors[1 + (i % 3)] }));
    this.layer(430, (ctx, t) => {
      ctx.translate(spot.x, spot.floor);
      ctx.globalAlpha = Math.min(0.92, (1 - t) * 5);
      for (const { angle, length, half, color } of spikes) {
        const grown = length * easeOut(Math.min(1, t * 3));
        ctx.save();
        ctx.rotate(angle);
        for (const [tint, share] of [[color, 1], ['#ffffffcc', 0.4]]) {
          ctx.fillStyle = tint;
          ctx.beginPath();
          ctx.moveTo(0, -half * share); ctx.lineTo(grown * 0.8, -half * 0.6 * share); ctx.lineTo(grown, 0); ctx.lineTo(grown * 0.8, half * 0.6 * share); ctx.lineTo(0, half * share);
          ctx.fill();
        }
        ctx.restore();
      }
    });
    this.later(380, () => this.burst(spot.x, spot.y, 'ice', 34 * scale, { speed: 420, size: 11 }));
  }

  /** Rocks that drop on the target. */
  boulders(spot, scale) {
    const { colors } = ELEMENTS.rock;
    for (let i = 0; i < 6; i += 1) {
      const x = spot.x + rand(-70, 70) * this.unit;
      const size = rand(20, 34) * scale * this.unit;
      const spin = rand(-3, 3);
      this.layer(300, (ctx, t) => {
        this.drawParticle({ x, y: lerp(-size, spot.floor - size * 0.5, easeIn(t)), size: size * 1.4, color: colors[1 + (i % 2)], shape: 'rock', angle: spin * t, age: 0, life: 1 });
      }, i * 55);
    }
  }

  /** A ball that flies over and leaves a trail. */
  travel(from, to, element, { delay = 0, size = 28 }) {
    const { colors } = ELEMENTS[element];
    const bend = rand(-60, 60) * this.unit;
    this.layer(430, (ctx, t) => {
      const x = lerp(from.x, to.x, t);
      const y = lerp(from.y, to.y, t) + arc(t) * bend;
      const radius = size * this.unit;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(0.45, colors[1]);
      gradient.addColorStop(1, `${colors[2] ?? colors[1]}00`);
      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      this.emit({ x, y, vx: rand(-30, 30), vy: rand(-30, 30), life: 0.3, size: radius * 0.35, color: pick(colors), glow: ELEMENTS[element].glow });
    }, delay);
  }

  /** A crescent of wind. */
  blade(from, to, delay, scale) {
    const shift = rand(-34, 34) * this.unit;
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    this.layer(380, (ctx, t) => {
      ctx.translate(lerp(from.x, to.x, t), lerp(from.y, to.y, t) + shift);
      ctx.rotate(angle);
      ctx.globalAlpha = Math.min(1, t * 5, (1 - t) * 5);
      ctx.strokeStyle = '#f2f7ff';
      ctx.lineCap = 'round';
      const radius = 34 * this.unit * scale;
      for (const [width, reach] of [[9, 0.9], [4, 1.25]]) {
        ctx.lineWidth = width * this.unit;
        ctx.beginPath();
        ctx.arc(-radius * 0.6, 0, radius, -reach, reach);
        ctx.stroke();
      }
    }, delay);
  }

  /** Earth or rock that breaks out under the target. */
  erupt(spot, element, scale = 1) {
    const { colors } = ELEMENTS[element];
    for (let i = 0; i < 5; i += 1) {
      const x = spot.x + (i - 2) * 34 * this.unit * scale;
      const height = rand(70, 130) * this.unit * scale;
      const half = rand(16, 26) * this.unit * scale;
      this.layer(520, (ctx, t) => {
        const grown = height * Math.min(1, easeOut(t * 2.2)) * Math.min(1, (1 - t) * 4);
        ctx.fillStyle = colors[1 + (i % 2)];
        ctx.beginPath();
        ctx.moveTo(x - half, spot.floor); ctx.lineTo(x - half * 0.25, spot.floor - grown); ctx.lineTo(x + half * 0.4, spot.floor - grown * 0.86); ctx.lineTo(x + half, spot.floor);
        ctx.fill();
        ctx.fillStyle = `${colors[3]}99`;
        ctx.beginPath();
        ctx.moveTo(x, spot.floor); ctx.lineTo(x + half * 0.4, spot.floor - grown * 0.86); ctx.lineTo(x + half, spot.floor);
        ctx.fill();
      }, i * 45);
    }
    this.burst(spot.x, spot.floor ?? spot.y, element, 22 * scale, { speed: 300, size: 11, up: 260 });
  }

  physical({ side, target, element, lands, big, time }) {
    const spot = this.spots[target];
    const { colors } = ELEMENTS[element];
    const from = this.spots[side];
    const scale = big ? 1.4 : 1;
    this.dim(time, big ? 0.6 : 0.38);
    this.gather(from, element, 240);
    // Streaks follow the lunge.
    this.later(230, () => {
      const goal = lands ? spot : { x: spot.x, y: spot.y - this.height * 0.3 };
      this.stream(from, goal, element, { count: 34 * scale, travel: 230, spreadStart: 44, spreadEnd: 24, size: 12 * scale, over: 150 });
      this.beam(from, goal, colors, { width: 14 * scale, time: 260 });
    });
    if (!lands) return;
    this.later(430, () => {
      this.glow(spot.x, spot.y, colors[1], { radius: 190 * scale, time: 420 });
      if (['ground', 'rock'].includes(element)) {
        if (element === 'rock') this.boulders(spot, scale);
        this.erupt(spot, element, scale);
      } else if (['dark', 'dragon', 'steel', 'flying', 'ghost', 'bug', 'grass'].includes(element)) {
        const cuts = element === 'dragon' || element === 'bug' ? [-0.9, -0.75, -0.6] : [-0.75, 0.75];
        cuts.forEach((angle, i) => this.slash(spot.x + (cuts.length === 3 ? (i - 1) * 44 * this.unit : 0), spot.y, colors[1], { angle, length: 320 * scale, delay: i * 80, width: 30 * scale, time: 340 }));
        if (big) this.slash(spot.x, spot.y, colors[0], { angle: 0, length: 400, delay: 200, width: 38, time: 340 });
      } else if (element === 'electric') {
        for (let i = 0; i < 4; i += 1) this.bolt({ x: spot.x + rand(-70, 70) * this.unit, y: -10 }, { x: spot.x, y: spot.floor }, colors, { delay: i * 60, width: 8 * scale, time: 300 });
      } else if (element === 'ice') {
        this.crystals(spot, scale);
      } else {
        this.rays(spot.x, spot.y, colors[1], { count: 16, length: 240 * scale, width: 20, time: 380 });
        this.ring(spot.x, spot.y, colors[0], { to: 1.2 * scale, width: 12 });
        this.ring(spot.x, spot.y, colors[1], { to: 1.5 * scale, width: 12, delay: 80 });
        if (element === 'fire') this.pillar(spot, 'fire', { count: 44 * scale, size: 18 * scale, reach: 95 * this.unit });
      }
      this.burst(spot.x, spot.y, element, 34 * scale, { speed: 460 * scale, size: 12 });
      this.shake(big ? 1.8 : 1.1);
    });
  }

  status({ side, target, element, time }) {
    this.dim(time, 0.3);
    const spot = this.spots[target];
    const { colors, shape, glow } = ELEMENTS[element];
    if (target !== side) this.stream(this.spots[side], spot, element, { count: 30, travel: 460, spreadStart: 24, spreadEnd: 50, size: 9, over: 240, lift: 20 });
    const delay = target === side ? 0 : 320;
    for (let i = 0; i < 3; i += 1) this.ring(spot.x, spot.floor, colors[1], { to: 1.15, flat: 0.32, delay: delay + i * 110, time: 480, width: 6 });
    this.glow(spot.x, spot.y, colors[1], { radius: 130, time: 620, delay, alpha: 0.55, swell: true });
    for (let i = 0; i < 26 * this.density(); i += 1) {
      this.emit({ x: spot.x + rand(-0.4, 0.4) * spot.size, y: spot.floor, vx: rand(-12, 12), vy: rand(-230, -110) * this.unit, age: -(delay + rand(0, 260)) / 1000, life: 0.65, size: rand(4, 9) * this.unit, color: pick(colors), shape, glow, spin: rand(-5, 5) });
    }
  }

  // ---- What moves lead to ----

  hit({ side, element, strength, critical, effectiveness, time }) {
    if (strength >= 1.4) this.dim(time, 0.35);
    const { x, y } = this.spots[side];
    const { colors } = ELEMENTS[element];
    this.glow(x, y, colors[1], { radius: 130 * strength, time: 340 });
    this.rays(x, y, critical ? '#ffe45c' : colors[0], { count: critical ? 20 : 13, length: 150 * strength, width: 13 * strength, time: 340 });
    this.ring(x, y, colors[1], { to: 0.9 * strength, width: 8 });
    this.burst(x, y, element, 24 * strength, { speed: 340 * strength, size: 11 });
    this.shake(strength);
    if (critical || effectiveness >= 2) {
      this.flash(critical ? '#fff6cf' : colors[0], 0.28);
      this.ring(x, y, '#ffffff', { to: 1.5 * strength, width: 5, delay: 90, time: 480 });
      this.burst(x, y, 'normal', 12, { speed: 420, size: 8, life: 0.7 });
    }
  }

  hurt({ side }) {
    const { x, y } = this.spots[side];
    this.burst(x, y, 'normal', 8, { speed: 150, size: 6, life: 0.4 });
  }

  faint({ side }) {
    const { x, y, floor, size } = this.spots[side];
    this.dim(950, 0.5);
    this.flash('#ffffff', 0.3);
    this.shake(2.2);
    this.rays(x, y, '#ffffff', { count: 20, length: 260, time: 460, width: 14 });
    for (let i = 0; i < 3; i += 1) this.ring(x, y, ['#ffffff', '#ffd98a', '#ff9d6b'][i], { to: 1.7 + i * 0.4, delay: i * 110, time: 620, width: 10 });
    this.burst(x, y, 'normal', 40, { speed: 460, size: 9, life: 0.9 });
    for (let i = 0; i < 26 * this.density(); i += 1) {
      this.emit({ x: x + rand(-0.4, 0.4) * size, y: floor - rand(0, 0.6) * size, vx: rand(-15, 15), vy: rand(-190, -70) * this.unit, age: -rand(0.25, 0.6), life: 0.8, size: rand(3, 8) * this.unit, color: pick(['#ffffff', '#fff0c4', '#cfe8ff']), glow: true });
    }
  }

  mega({ side }) {
    const { x, y, size } = this.spots[side];
    this.dim(1650, 0.62, '#150a24');
    // Ribbons of light wind in...
    for (let i = 0; i < 6; i += 1) {
      const phase = (i / 6) * TAU;
      this.layer(950, (ctx, t) => {
          ctx.lineCap = 'round';
        ctx.strokeStyle = RAINBOW[i];
        ctx.lineWidth = lerp(9, 3, t) * this.unit;
        ctx.globalAlpha = Math.min(1, t * 4) * 0.9;
        ctx.beginPath();
        for (let j = 0; j < 16; j += 1) {
          const at = Math.max(0, t - j * 0.018);
          const radius = (1 - easeIn(at)) * size * 1.25 + 6;
          const angle = phase + at * 9;
          ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * 0.72);
        }
        ctx.stroke();
      });
    }
    this.glow(x, y, '#ffe9ff', { radius: 210, time: 1000, alpha: 0.95, swell: true });
    // ...and burst out again.
    this.later(900, () => {
      this.flash('#fff0ff', 0.4);
      this.shake(2);
      this.glow(x, y, '#ffffff', { radius: 260, time: 520 });
      this.rays(x, y, '#fff6d8', { count: 24, length: 330, time: 560, width: 15 });
      RAINBOW.forEach((color, i) => this.ring(x, y, color, { to: 1.3 + i * 0.22, delay: i * 45, time: 620, width: 9 }));
      for (let i = 0; i < 60 * this.density(); i += 1) {
        const angle = rand(0, TAU);
        const speed = rand(120, 520) * this.unit;
        this.emit({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 1.8, life: rand(0.5, 0.95), size: rand(5, 11) * this.unit, color: pick(RAINBOW), shape: 'twinkle', glow: true, spin: rand(-4, 4) });
      }
    });
  }

  /** Splinters of crystal close around a Pokémon until they burst, in the colours of its new type. */
  tera({ side, element }) {
    const { x, y, floor, size } = this.spots[side];
    const colors = element === 'stellar' ? RAINBOW : (ELEMENTS[element] ?? ELEMENTS.normal).colors.slice(1);
    this.dim(1650, 0.6, '#0b1526');
    const shards = Array.from({ length: 14 }, (_, i) => ({
      angle: (i / 14) * TAU + rand(-0.12, 0.12), reach: rand(0.55, 0.85), width: rand(0.09, 0.17), height: rand(0.34, 0.6), color: colors[i % colors.length], delay: rand(0, 0.35),
    }));
    this.layer(920, (ctx, t) => {
      for (const { angle, reach, width, height, color, delay } of shards) {
        const at = easeOut(Math.max(0, Math.min(1, (t - delay) / (0.85 - delay))));
        if (at === 0) continue;
        ctx.save();
        ctx.translate(x + Math.cos(angle) * size * lerp(1.5, reach * 0.62, at), y + Math.sin(angle) * size * lerp(1.2, reach * 0.55, at));
        ctx.rotate(angle + Math.PI / 2 + (1 - at) * 2.4);
        const [w, h] = [size * width, size * height * lerp(0.4, 1, at)];
        ctx.globalAlpha = Math.min(1, at * 1.6) * 0.92;
        for (const [half, shade] of [[-1, color], [1, '#ffffff']]) {
          ctx.fillStyle = shade;
          if (half === 1) ctx.globalAlpha *= 0.62;
          ctx.beginPath();
          ctx.moveTo(0, -h / 2);
          ctx.lineTo((half * w) / 2, -h * 0.1);
          ctx.lineTo(0, h / 2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    });
    this.glow(x, y, colors[0], { radius: 200, time: 1000, alpha: 0.85, swell: true });
    this.later(900, () => {
      this.flash('#f2fbff', 0.42);
      this.shake(2);
      this.glow(x, y, '#ffffff', { radius: 250, time: 520 });
      this.rays(x, y, colors[0], { count: 18, length: 320, time: 560, width: 13 });
      for (let i = 0; i < 3; i += 1) this.ring(x, floor, colors[i % colors.length], { to: 1.5 + i * 0.35, flat: 0.32, delay: i * 80, time: 600, width: 9 });
      for (let i = 0; i < 54 * this.density(); i += 1) {
        const angle = rand(0, TAU);
        const speed = rand(160, 560) * this.unit;
        this.emit({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 80 * this.unit, gravity: 520, drag: 1.2, life: rand(0.5, 1), size: rand(5, 12) * this.unit, color: pick([...colors, '#ffffff']), shape: 'shard', spin: rand(-8, 8) });
      }
    });
  }

  switch({ side }) {
    const { x, y, floor } = this.spots[side];
    this.glow(x, y, '#e8ffe0', { radius: 170, time: 420 });
    for (let i = 0; i < 2; i += 1) this.ring(x, floor, '#eaffd8', { to: 1.3, flat: 0.32, delay: i * 120, time: 460 });
    this.burst(x, y, 'fairy', 18, { speed: 260, size: 7 });
  }

  heal({ side }) {
    this.rise(side, ['#eaffc8', '#a8f28a', '#6fe0a8'], 'twinkle', -1);
    this.glow(this.spots[side].x, this.spots[side].y, '#b6ff9a', { radius: 130, time: 520, alpha: 0.6, swell: true });
  }

  raise({ side }) { this.rise(side, ['#ffe0a8', '#ff9f5a', '#ff6a4d'], 'arrow', -1); }

  lower({ side }) { this.rise(side, ['#cfe6ff', '#7fb2f5', '#4d7fd8'], 'arrow', 1); }

  /** Marks that go up or down around a Pokémon. */
  rise(side, colors, shape, direction) {
    const { x, y, size } = this.spots[side];
    for (let i = 0; i < 9; i += 1) {
      const left = x + ((i % 5) / 4 - 0.5) * size * 0.95 + rand(-6, 6);
      const start = y - direction * size * rand(0.25, 0.5);
      const color = pick(colors);
      this.layer(430, (ctx, t) => {
        ctx.translate(left, start + direction * size * 0.75 * easeOut(t));
          ctx.globalAlpha = arc(t);
        ctx.fillStyle = color;
        const r = 10 * this.unit;
        ctx.beginPath();
        if (shape === 'arrow') {
          ctx.moveTo(0, direction * r * 1.6); ctx.lineTo(r, 0); ctx.lineTo(r * 0.4, 0); ctx.lineTo(r * 0.4, -direction * r * 1.6); ctx.lineTo(-r * 0.4, -direction * r * 1.6); ctx.lineTo(-r * 0.4, 0); ctx.lineTo(-r, 0);
        } else {
          for (let j = 0; j < 8; j += 1) ctx.lineTo(Math.cos((j / 4) * Math.PI) * r * (j % 2 ? 0.25 : 1.2), Math.sin((j / 4) * Math.PI) * r * (j % 2 ? 0.25 : 1.2));
        }
        ctx.fill();
      }, i * 32);
    }
  }

  ailment({ side, status }) {
    const { x, y } = this.spots[side];
    const element = AILMENTS[status] ?? 'normal';
    this.burst(x, y, element, 30, { speed: 210, size: 10, life: 0.7 });
    this.glow(x, y, ELEMENTS[element].colors[1], { radius: 140, time: 520, alpha: 0.7 });
    if (status === 'par') for (let i = 0; i < 3; i += 1) this.bolt({ x: x - 60 * this.unit, y: y + rand(-40, 40) }, { x: x + 60 * this.unit, y: y + rand(-40, 40) }, ELEMENTS.electric.colors, { delay: i * 90, width: 3, spread: 18, time: 260 });
  }

  /** A wall of light. */
  guard({ side }) {
    const { x, y, size } = this.spots[side];
    this.layer(520, (ctx, t) => {
      ctx.globalAlpha = arc(t) * 0.75;
      ctx.translate(x, y);
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) ctx.lineTo(Math.cos((i / 6) * TAU + TAU / 12) * size * 0.62, Math.sin((i / 6) * TAU + TAU / 12) * size * 0.62);
      ctx.closePath();
      ctx.fillStyle = '#7fe8ff55';
      ctx.fill();
      ctx.lineWidth = 5 * this.unit;
      ctx.strokeStyle = '#d8fbff';
      ctx.stroke();
    });
    this.ring(x, y, '#bff4ff', { to: 1.2 });
  }

  form({ side }) {
    const { x, y } = this.spots[side];
    this.glow(x, y, '#d8f0ff', { radius: 170, time: 560, swell: true });
    this.ring(x, y, '#ffffff', { to: 1.1 });
    this.burst(x, y, 'fairy', 16, { speed: 220, size: 7 });
  }
}

