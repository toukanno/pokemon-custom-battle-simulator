import { bubbleOf, emberOf, flareOf, glowOf, leafOf, puffOf, rockOf, shardOf, streakOf, waveOf } from './brushes.js';
import { TAU, arc, clamp, easeIn, easeOut, lerp, pick, rand } from './maths.js';

/**
 * How a special move gets from one Pokémon to the other. Each takes the
 * engine, both points, the colours of its type and { fly, scale }: it arrives
 * after `fly` milliseconds, when the hit is shown.
 */

const three = (make) => [0, 1, 2].map(make);

/** Pictures thrown from one point to the other, one after the other. */
function stream(fx, from, to, { pictures, count, fly, over = 260, start = 8, end = 34, size, grow = 1, lift = 0, rest = 0.05, ...look }) {
  const total = fx.count(count);
  for (let i = 0; i < total; i += 1) {
    const seconds = (fly * rand(0.85, 1.1)) / 1000;
    const x = from.x + rand(-1, 1) * start * fx.unit;
    const y = from.y + rand(-1, 1) * start * fx.unit;
    // Thrown so that gravity brings it down on the target.
    const gravity = (8 * lift * rand(0.4, 1.2) * fx.unit) / (seconds * seconds);
    const chosen = pictures[i % pictures.length];
    fx.emit({
      ...(Array.isArray(chosen) ? { pictures: chosen } : { picture: chosen }), x, y, gravity,
      vx: (to.x + rand(-1, 1) * end * fx.unit - x) / seconds, vy: (to.y + rand(-1, 1) * end * fx.unit - y) / seconds - (gravity * seconds) / 2,
      age: -((i / total) * over) / 1000, life: seconds * (1 + rest), size: size * rand(0.65, 1.3) * fx.unit, grow, angle: rand(0, TAU), spin: rand(-6, 6), outside: 0.25, ...look,
    });
  }
}

/** A ball of energy with a tail. `night` gives it a black heart. */
function orb(fx, from, to, { core, light, main, deep, dark }, { fly, size, delay = 0, bend = 0, night = false, tail = 3 }) {
  const [glow, ember] = [glowOf(main), emberOf(light)];
  const puffs = three((i) => [puffOf(light, i), puffOf(main, i), puffOf(deep, i)]);
  const place = (t) => ({ x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) + arc(t) * bend * fx.unit });
  fx.layer(fly, (ctx, t, step) => {
    const at = place(easeIn(t) * 0.5 + t * 0.5);
    const now = size * fx.unit * (1 + Math.sin(t * 50) * 0.06) * Math.min(1, t * 6);
    ctx.globalAlpha = 0.9;
    fx.stamp(ctx, glow, at.x, at.y, now * 3.4);
    ctx.globalAlpha = 1;
    if (night) {
      ctx.globalCompositeOperation = 'source-over';
      fx.stamp(ctx, puffOf(dark, 0), at.x, at.y, now * 2.3);
      fx.stamp(ctx, puffOf(dark, 1), at.x, at.y, now * 1.9, now * 1.9, t * 9);
      ctx.globalCompositeOperation = 'lighter';
      fx.stamp(ctx, waveOf(main), at.x, at.y, now * 1.9, now * 1.9, -t * 6);
      fx.stamp(ctx, ember, at.x, at.y, now * 0.5);
    } else {
      fx.stamp(ctx, ember, at.x, at.y, now * 2);
      fx.stamp(ctx, flareOf(core), at.x, at.y, now * 2.2, now * 2.2, t * 5);
    }
    for (let i = 0; i < tail && Math.random() < step * 60; i += 1) {
      fx.emit({ pictures: pick(puffs), x: at.x + rand(-0.3, 0.3) * now, y: at.y + rand(-0.3, 0.3) * now, vx: rand(-40, 40), vy: rand(-60, 20), life: rand(0.2, 0.42), size: now * rand(0.7, 1.3), grow: 0.4, angle: rand(0, TAU), spin: rand(-3, 3), alpha: 0.8, light: false });
    }
  }, { delay, light: true });
}

export const TRAVEL = {
  fire(fx, from, to, p, { fly, scale }) {
    fx.beam(from, to, { ...p, core: p.light }, { time: fly + 160, width: 34 * scale, grow: 0.5 });
    const pictures = three((i) => [puffOf(p.core, i), puffOf(p.light, i), puffOf(p.main, i), puffOf(p.main, i), puffOf(p.deep, i), puffOf(p.deep, i)]);
    stream(fx, from, to, { pictures, count: 74, fly, over: fly * 0.9, start: 6, end: 40 * scale, size: 40 * scale, grow: 2.6, alpha: 0.95, light: false });
    // Some of it adds up, for the heat inside.
    stream(fx, from, to, { pictures: three((i) => [puffOf(p.light, i), puffOf(p.main, i), puffOf(p.deep, i)]), count: 34, fly, over: fly * 0.9, start: 10, end: 46 * scale, size: 26 * scale, grow: 2.4, alpha: 0.55 });
    stream(fx, from, to, { pictures: [emberOf(p.light), emberOf(p.main)], count: 26, fly, over: fly, start: 16, end: 70, size: 11, lift: 12 });
  },
  water(fx, from, to, p, { fly, scale }) {
    fx.beam(from, to, p, { time: fly + 260, width: 74 * scale, wave: 4, grow: 0.45 });
    stream(fx, from, to, { pictures: [streakOf(p.light), streakOf(p.main)], count: 46, fly: fly * 0.9, over: fly, start: 18, end: 52, size: 42 * scale, wide: 0.8, along: true, lift: 10 });
    stream(fx, from, to, { pictures: three((i) => puffOf(p.light, i)), count: 18, fly, over: fly, start: 14, end: 40, size: 40, grow: 2, alpha: 0.4 });
  },
  electric(fx, from, to, p, { fly, scale }) {
    for (let i = 0; i < 3 + scale * 2; i += 1) fx.bolt(from, { x: to.x + rand(-26, 26) * fx.unit, y: to.y + rand(-30, 30) * fx.unit }, p, { delay: (i * fly) / 6, time: 250, width: 4.6 * scale });
    fx.sparks(from.x, from.y, [p.light, p.main], 20, { speed: 420, size: 24, life: 0.4 });
  },
  grass(fx, from, to, p, { fly, scale }) {
    fx.beam(from, to, p, { time: fly + 160, width: 30 * scale, wave: 9, grow: 0.5 });
    const leaves = [leafOf(p.light, p.main), leafOf(p.main, p.deep), leafOf('#e9ffb0', p.light)];
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const full = Math.hypot(to.x - from.x, to.y - from.y);
    // Leaves wind around the light on their way.
    const all = Array.from({ length: fx.count(44) }, () => ({ late: rand(0, 0.4), turn: rand(0, TAU), wide: rand(16, 46) * scale, size: rand(20, 36), picture: pick(leaves) }));
    fx.layer(fly + 130, (ctx, t) => {
      ctx.translate(from.x, from.y);
      ctx.rotate(angle);
      for (const { late, turn, wide, size, picture } of all) {
        const at = clamp((t - late) / 0.6);
        if (at <= 0 || at >= 1) continue;
        const around = turn + at * 9;
        ctx.globalAlpha = Math.min(1, at * 6, (1 - at) * 8) * (Math.cos(around) > 0 ? 1 : 0.55);
        fx.stamp(ctx, picture, full * at, Math.sin(around) * wide * fx.unit * Math.min(1, at * 3), size * fx.unit, size * 0.5 * fx.unit * (0.35 + Math.abs(Math.cos(around)) * 0.8), around * 0.35);
      }
    });
  },
  ice(fx, from, to, p, { fly, scale }) {
    fx.beam(from, to, p, { time: fly + 220, width: 42 * scale, grow: 0.5 });
    stream(fx, from, to, { pictures: [shardOf(p.light, p.deep), shardOf(p.main, p.deep)], count: 26, fly, over: fly * 0.8, start: 16, end: 46, size: 12 * scale, light: false });
    stream(fx, from, to, { pictures: [flareOf(p.main), emberOf(p.light)], count: 34, fly, over: fly, start: 20, end: 60, size: 22 });
    stream(fx, from, to, { pictures: three((i) => puffOf(p.main, i)), count: 16, fly, over: fly, start: 12, end: 40, size: 40, grow: 2.2, alpha: 0.35 });
  },
  fighting(fx, from, to, p, { fly, scale }) {
    orb(fx, from, to, p, { fly, size: 44 * scale, tail: 5 });
    for (let i = 0; i < 3; i += 1) wavefront(fx, from, to, p, { fly: fly * 0.7, delay: i * fly * 0.13, size: 70 * scale });
  },
  poison(fx, from, to, p, { fly, scale }) {
    const sludge = three((i) => puffOf(p.deep, i));
    stream(fx, from, to, { pictures: [...sludge, ...three((i) => puffOf(p.dark, i))], count: 46, fly, over: fly * 0.6, start: 12, end: 34 * scale, size: 46 * scale, light: false, lift: 16 });
    stream(fx, from, to, { pictures: three((i) => puffOf(p.main, i)), count: 24, fly, over: fly * 0.6, start: 12, end: 34, size: 44 * scale, lift: 16, alpha: 0.6 });
    stream(fx, from, to, { pictures: [bubbleOf(p.light), bubbleOf(p.main)], count: 22, fly, over: fly * 0.6, start: 20, end: 60, size: 16, lift: 20, spin: 0, angle: 0 });
  },
  ground(fx, from, to, p, { fly, scale }) {
    crack(fx, from, to, p, { fly, scale });
  },
  flying(fx, from, to, p, { fly, scale }) {
    for (let i = 0; i < 6; i += 1) blade(fx, from, to, p, { fly: fly * 0.62, delay: (i * fly * 0.38) / 5, scale: scale * rand(0.75, 1.25), shift: rand(-34, 34) });
    stream(fx, from, to, { pictures: [streakOf('#ffffff'), streakOf(p.main)], count: 30, fly: fly * 0.7, over: fly * 0.8, start: 46, end: 60, size: 60, wide: 0.55, along: true, alpha: 0.7 });
  },
  psychic(fx, from, to, p, { fly, scale }) {
    fx.beam(from, to, p, { time: fly + 160, width: 26 * scale, wave: 12, grow: 0.5 });
    fx.beam(from, to, { ...p, main: p.deep }, { time: fly + 160, width: 26 * scale, wave: 12, grow: 0.5, turn: Math.PI });
    for (let i = 0; i < 5; i += 1) wavefront(fx, from, to, p, { fly: fly * 0.66, delay: (i * fly * 0.34) / 4, size: (60 + i * 12) * scale });
  },
  bug(fx, from, to, p, { fly, scale }) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const full = Math.hypot(to.x - from.x, to.y - from.y);
    const swarm = Array.from({ length: fx.count(46) }, () => ({ late: rand(0, 0.35), bow: rand(-1, 1) * 105 * scale, size: rand(9, 20) * scale, color: pick([p.light, p.main, p.core]), beat: rand(30, 50) }));
    fx.layer(fly, (ctx, t) => {
      ctx.translate(from.x, from.y);
      ctx.rotate(angle);
      for (const { late, bow, size, color, beat } of swarm) {
        // Each takes its own curve, with a short tail.
        for (let tail = 0; tail < 4; tail += 1) {
          const at = clamp((t - late) / 0.65) - tail * 0.03;
          if (at <= 0 || at >= 1) continue;
          ctx.globalAlpha = (1 - tail * 0.24) * Math.min(1, at * 6);
          fx.stamp(ctx, emberOf(color), full * at, (arc(at) * bow + Math.sin(at * beat) * 5) * fx.unit, size * fx.unit * (1 - tail * 0.16));
        }
      }
    }, { light: true });
  },
  rock(fx, from, to, p, { fly, scale }) {
    const rocks = three((i) => rockOf(p.light, p.main, p.deep, i));
    for (let i = 0; i < 7; i += 1) {
      const [size, spin, high] = [rand(34, 64) * scale, rand(-7, 7), rand(50, 130)];
      const [startX, endX, endY] = [rand(-60, 50), rand(-46, 46), rand(-50, 50)];
      const late = i * 0.045;
      fx.layer(fly, (ctx, t) => {
        // They hang in the air for a moment before they are hurled.
        const rise = easeOut(clamp(t / 0.42));
        const thrown = easeIn(clamp((t - 0.42 - late) / (0.58 - late)));
        const x = lerp(from.x + startX * fx.unit, to.x + endX * fx.unit, thrown);
        const y = lerp(from.y + (90 - rise * high * 1.5) * fx.unit, to.y + endY * fx.unit, thrown);
        fx.stamp(ctx, rocks[i % 3], x, y, size * fx.unit * rise, size * fx.unit * rise, spin * t);
      });
    }
    fx.puffs(from.x, from.y + 60 * fx.unit, [p.light, p.main, p.deep], 10, { size: 40, light: false, alpha: 0.6, flat: 0.4 });
  },
  ghost(fx, from, to, p, { fly, scale }) {
    orb(fx, from, to, p, { fly, size: 58 * scale, night: true, tail: 5 });
    for (const bend of [-74, 74]) orb(fx, from, to, p, { fly: fly * 0.94, size: 16 * scale, bend, tail: 2 });
  },
  dragon(fx, from, to, p, { fly, scale }) {
    fx.beam(from, to, p, { time: fly + 220, width: 58 * scale, grow: 0.45 });
    fx.beam(from, to, { ...p, main: p.light }, { time: fly + 220, width: 24 * scale, wave: 30 * scale, grow: 0.45 });
    fx.beam(from, to, { ...p, main: p.deep }, { time: fly + 220, width: 24 * scale, wave: 30 * scale, grow: 0.45, turn: Math.PI });
    stream(fx, from, to, { pictures: three((i) => [puffOf(p.light, i), puffOf(p.main, i), puffOf(p.deep, i)]), count: 30, fly, over: fly, start: 14, end: 44, size: 36 * scale, grow: 1.8, alpha: 0.6, light: false });
  },
  dark(fx, from, to, p, { fly, scale }) {
    for (let i = 0; i < 4; i += 1) wavefront(fx, from, to, p, { fly: fly * 0.7, delay: i * fly * 0.1, size: (84 + i * 14) * scale, night: true });
    stream(fx, from, to, { pictures: [...three((i) => puffOf(p.dark, i)), puffOf(p.deep, 0)], count: 54, fly, over: fly * 0.7, start: 20, end: 40, size: 58 * scale, grow: 1.6, light: false, alpha: 0.95 });
    stream(fx, from, to, { pictures: [streakOf(p.light), streakOf(p.main)], count: 24, fly: fly * 0.85, over: fly * 0.8, start: 30, end: 54, size: 40, wide: 0.6, along: true });
  },
  steel(fx, from, to, p, { fly, scale }) {
    fx.beam(from, to, p, { time: fly + 180, width: 40 * scale, grow: 0.35 });
    fx.beam(from, to, { ...p, core: '#ffffff', light: '#ffffff' }, { time: fly + 180, width: 14 * scale, grow: 0.3 });
    stream(fx, from, to, { pictures: [shardOf('#f4f8ff', p.deep), shardOf(p.main, p.deep)], count: 22, fly: fly * 0.9, over: fly * 0.8, start: 26, end: 46, size: 11 * scale, light: false });
    fx.flare(from.x, from.y, p.light, { size: 200 * scale, time: fly });
  },
  fairy(fx, from, to, p, { fly, scale }) {
    orb(fx, from, to, p, { fly, size: 46 * scale, tail: 3 });
    stream(fx, from, to, { pictures: [flareOf(p.main), flareOf(p.deep), flareOf('#ffffff')], count: 40, fly, over: fly * 0.8, start: 34, end: 60, size: 30, spin: 2 });
    fx.beam(from, to, p, { time: fly + 100, width: 16, wave: 22, grow: 0.6 });
  },
  normal(fx, from, to, p, { fly, scale }) {
    for (let i = 0; i < 6; i += 1) wavefront(fx, from, to, p, { fly: fly * 0.66, delay: (i * fly * 0.34) / 5, size: (58 + i * 14) * scale });
    stream(fx, from, to, { pictures: [streakOf('#ffffff'), streakOf(p.main)], count: 30, fly: fly * 0.8, over: fly * 0.8, start: 30, end: 50, size: 46, wide: 0.6, along: true });
  },
  stellar(fx, from, to, p, { fly, scale }) {
    p.many.forEach((color, i) => fx.beam(from, to, { core: '#ffffff', light: color, main: color, deep: color }, { time: fly + 200, width: 22 * scale, wave: 24, grow: 0.45, turn: (i / 6) * TAU }));
    stream(fx, from, to, { pictures: p.many.map(flareOf), count: 36, fly, over: fly, start: 24, end: 60, size: 28 });
  },
};

/** A wave that flies upright, seen from the side. */
function wavefront(fx, from, to, { main, dark }, { fly, delay = 0, size, night = false }) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const picture = waveOf(main);
  fx.layer(fly, (ctx, t) => {
    const [x, y] = [lerp(from.x, to.x, t), lerp(from.y, to.y, t)];
    const high = 2 * size * fx.unit * lerp(0.45, 1.15, t);
    ctx.globalAlpha = Math.min(1, t * 6, (1 - t) * 5);
    if (night) {
      ctx.globalCompositeOperation = 'source-over';
      fx.stamp(ctx, puffOf(dark, 1), x, y, high * 0.55, high * 1.05, angle);
      ctx.globalCompositeOperation = 'lighter';
    }
    fx.stamp(ctx, picture, x, y, high * 0.42, high, angle);
  }, { delay, light: true });
}

/** A crescent of wind. */
function blade(fx, from, to, { light, main }, { fly, delay, scale, shift }) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x) + rand(-0.12, 0.12);
  fx.layer(fly, (ctx, t) => {
    ctx.translate(lerp(from.x, to.x, t), lerp(from.y, to.y, t) + shift * fx.unit * (1 - t * 0.6));
    ctx.rotate(angle);
    const radius = 46 * fx.unit * scale * lerp(0.6, 1.1, t);
    const shown = Math.min(1, t * 6, (1 - t) * 5);
    for (const [color, wide, alpha] of [[main, 26, 0.35], [light, 14, 0.8], ['#ffffff', 5, 1]]) {
      ctx.globalAlpha = alpha * shown;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(-radius * 0.5, 0, radius, -1.25, 1.25);
      ctx.quadraticCurveTo(radius * 0.5 - wide * fx.unit * scale, 0, -radius * 0.5 + Math.cos(1.25) * radius, -Math.sin(1.25) * radius);
      ctx.fill();
    }
  }, { delay, light: true });
}

/** The ground breaks open from one Pokémon to the other. */
export function crack(fx, from, to, p, { fly, scale }) {
  const rocks = three((i) => rockOf(p.light, p.main, p.deep, i));
  const steps = 8;
  for (let i = 0; i < steps; i += 1) {
    const share = (i + 0.6) / steps;
    const at = { x: lerp(from.x, to.x, share), floor: lerp(from.floor ?? from.y, to.floor ?? to.y, share) };
    const delay = fly * (0.15 + share * 0.8);
    fx.cracks(at, p.light, { size: 70 * scale, count: 5, delay, time: 620 });
    fx.puffs(at.x, at.floor, [p.light, p.main, p.deep], 5, { size: 44 * scale, speed: 90, up: 190, light: false, alpha: 0.75, delay, life: 0.5, gravity: 200 });
    fx.debris(at.x, at.floor, rocks, 4, { size: 18 * scale, up: 380, speed: 120, delay, life: 0.6 });
    fx.glow(at.x, at.floor, p.main, { radius: 60, flat: 0.4, delay, time: 260 });
  }
}
