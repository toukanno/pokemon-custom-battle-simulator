import { bubbleOf, emberOf, flareOf, glowOf, leafOf, puffOf, rockOf, shardOf, streakOf, waveOf } from './brushes.js';
import { TAU, arc, clamp, easeIn, easeOut, lerp, pick, rand } from './maths.js';

/**
 * What a type does to whoever is hit, from the very moment of the hit. Each
 * takes the engine, the place, the colours of the type and the strength (about
 * 0.7 to 2.4).
 */

const three = (make) => [0, 1, 2].map(make);
const rocksOf = (p) => three((i) => rockOf(p.light, p.main, p.deep, i));

export const IMPACT = {
  fire(fx, spot, p, s) {
    const { x, y, floor } = spot;
    fx.puffs(x, y, ['#ffffff', p.core, p.light, p.main, p.deep], 20 * s, { speed: 330 * s, size: 62 * s, life: 0.42, grow: 2, gravity: -200 });
    fx.puffs(x, y, [p.light, p.main, p.deep], 14 * s, { speed: 300 * s, size: 40 * s, life: 0.5, grow: 2.2, light: true, alpha: 0.6 });
    fx.puffs(x, floor, [p.core, p.light, p.main, p.deep], 24 * s, { speed: 60, size: 48 * s, life: 0.55, grow: 1.4, spread: 62 * s, up: 420, over: 260, gravity: -120 });
    fx.puffs(x, y - 20 * fx.unit, ['#5b4a48', '#39302f'], 9 * s, { speed: 150, size: 50, life: 0.8, grow: 2.4, alpha: 0.3, up: 190, delay: 200, over: 220 });
    fx.embers(x, floor, [p.light, p.main], 34 * s, { speed: 240, up: 330, spread: 60, over: 300, life: 0.9 });
    fx.glow(x, floor, p.main, { radius: 190 * s, flat: 0.4, time: 800, behind: true });
  },
  water(fx, spot, p, s) {
    const { x, y, floor } = spot;
    fx.sparks(x, y, [p.core, p.light, p.main], 40 * s, { speed: 520 * s, size: 44, gravity: 1100, up: 230, life: 0.75, drag: 1.2, floor });
    fx.debris(x, floor, [emberOf(p.light), emberOf(p.main)], 34 * s, { speed: 260, up: 560, size: 13, life: 0.85, spread: 50, light: true, gravity: 1300 });
    fx.puffs(x, y, [p.core, p.light, p.main], 14 * s, { speed: 230, size: 66 * s, alpha: 0.6, life: 0.5, grow: 2 });
    column(fx, spot, p, s);
    for (let i = 0; i < 3; i += 1) fx.ring(x, floor, p.light, { from: 20, to: (130 + i * 46) * s, flat: 0.3, delay: i * 90, time: 520, behind: true });
  },
  electric(fx, spot, p, s) {
    const { x, floor } = spot;
    const top = -20;
    for (let i = 0; i < 4; i += 1) fx.bolt({ x: x + rand(-90, 90) * fx.unit, y: top }, { x: x + rand(-14, 14) * fx.unit, y: floor }, p, { delay: i * 85, width: (i ? 4.5 : 9) * s, time: 270, branches: 4, spread: 0.12 });
    fx.sparks(x, floor, [p.core, p.light, p.main], 38 * s, { speed: 620, size: 34, life: 0.5, gravity: 500, up: 160, floor });
    for (let i = 0; i < 6; i += 1) {
      const side = i % 2 ? 1 : -1;
      fx.bolt({ x, y: floor }, { x: x + side * rand(80, 170) * fx.unit * s, y: floor + rand(-14, 18) * fx.unit }, p, { delay: i * 45, width: 2.4, time: 240, branches: 1 });
    }
    fx.cracks(spot, p.light, { size: 130 * s, time: 700 });
    fx.glow(x, floor, p.main, { radius: 220 * s, flat: 0.4, time: 560, behind: true });
  },
  grass(fx, spot, p, s) {
    const { x, y, floor } = spot;
    const leaves = [leafOf(p.light, p.main), leafOf(p.main, p.deep), leafOf('#e9ffb0', p.light)];
    fx.debris(x, y, leaves, 34 * s, { speed: 480 * s, up: 60, gravity: 220, drag: 2.4, size: 30, life: 1, flip: 11, spin: 5 });
    whirl(fx, spot, leaves, { count: 34 * s, size: 27, reach: 105 * s, time: 620 });
    fx.puffs(x, y, [p.core, p.light, p.main], 12 * s, { speed: 220, size: 58, alpha: 0.6 });
    fx.embers(x, floor, [p.light, p.core], 20 * s, { up: 200, spread: 60 });
  },
  ice(fx, spot, p, s) {
    const { x, y, floor } = spot;
    const shards = [shardOf(p.light, p.deep), shardOf(p.main, p.deep), shardOf('#ffffff', p.main)];
    const spikes = Array.from({ length: 13 }, (_, i) => ({ angle: -Math.PI / 2 + (i / 12 - 0.5) * 2.5, long: rand(110, 190) * s * (1 - Math.abs(i / 12 - 0.5) * 0.7), wide: rand(26, 44) * s, late: rand(0, 0.12), picture: shards[i % 2] }));
    const stand = 400;
    fx.layer(stand, (ctx, t) => {
      ctx.globalAlpha = 0.94;
      for (const { angle, long, wide, late, picture } of spikes) {
        const grown = easeOut(clamp((t - late) / 0.16));
        if (!grown) continue;
        ctx.translate(x, floor);
        ctx.rotate(angle + Math.PI / 2);
        ctx.drawImage(picture, (-wide / 2) * fx.unit, -long * fx.unit * grown, wide * fx.unit, long * 1.15 * fx.unit * grown);
        ctx.rotate(-angle - Math.PI / 2);
        ctx.translate(-x, -floor);
      }
    });
    fx.glow(x, y, p.main, { radius: 170 * s, time: stand + 100, alpha: 0.7 });
    fx.puffs(x, floor, [p.core, p.light, p.main], 14 * s, { speed: 240, size: 60, flat: 0.4, alpha: 0.5, life: 0.8, gravity: -20 });
    fx.later(stand - 20, () => {
      fx.debris(x, y + 20 * fx.unit, shards, 34 * s, { speed: 520 * s, up: 130, size: 13, life: 0.8, floor });
      fx.sparks(x, y, [p.core, p.main], 20 * s, { speed: 560, size: 28 });
      fx.ring(x, y, p.light, { to: 170 * s, time: 360 });
      fx.shake(0.34);
    });
    fx.embers(x, y, ['#ffffff', p.light], 22, { speed: 150, spread: 80, gravity: 60, life: 1.2, size: 8, delay: 200 });
  },
  fighting(fx, spot, p, s) {
    const { x, y } = spot;
    fx.puffs(x, y, [p.core, p.light, p.main, p.deep], 18 * s, { speed: 420 * s, size: 50 * s, life: 0.38, drag: 4 });
    for (let i = 0; i < 3; i += 1) fx.ring(x, y, i % 2 ? p.main : p.light, { to: (130 + i * 50) * s, delay: i * 70, time: 380 });
    fx.sparks(x, y, [p.core, p.light], 30 * s, { speed: 820, size: 54 });
  },
  poison(fx, spot, p, s) {
    const { x, y, floor } = spot;
    fx.puffs(x, y, [p.main, p.deep, p.dark], 26 * s, { speed: 300 * s, size: 60 * s, light: false, alpha: 0.85, life: 0.6 });
    fx.puffs(x, y, [p.light, p.main], 14 * s, { speed: 260 * s, size: 50 * s, alpha: 0.6 });
    fx.debris(x, y, [emberOf(p.main), emberOf(p.light)], 24 * s, { speed: 380, up: 220, size: 15, light: true, gravity: 1100, floor });
    for (let i = fx.count(20 * s); i > 0; i -= 1) {
      fx.emit({ picture: bubbleOf(pick([p.light, p.main])), light: false, x: x + rand(-70, 70) * fx.unit * s, y: floor - rand(0, 30) * fx.unit, vy: -rand(60, 210) * fx.unit, vx: rand(-20, 20), age: -rand(0.05, 0.5), life: rand(0.4, 0.9), size: rand(10, 30) * fx.unit, grow: 1.3, outside: 0.12 });
    }
    fx.puffs(x, floor, [p.main, p.deep], 10 * s, { speed: 120, size: 60, flat: 0.3, alpha: 0.5, life: 1, gravity: -60, delay: 120, over: 200 });
  },
  ground(fx, spot, p, s) {
    const { x, floor } = spot;
    fx.puffs(x, floor, [p.light, p.main, p.deep], 24 * s, { speed: 130, size: 64 * s, up: 470, spread: 58 * s, light: false, alpha: 0.85, life: 0.75, gravity: 260, over: 130 });
    fx.puffs(x, floor, [p.core, p.light, p.main], 10 * s, { speed: 90, size: 50, up: 380, spread: 40, life: 0.4 });
    fx.debris(x, floor, rocksOf(p), 26 * s, { speed: 330, up: 720, size: 26 * s, life: 0.95, gravity: 1500, spread: 50, floor: floor + 6 * fx.unit });
    fx.puffs(x, floor, [p.light, p.main], 14 * s, { speed: 420, size: 56, flat: 0.22, light: false, alpha: 0.6, life: 0.8, gravity: -10 });
    fx.cracks(spot, p.light, { size: 200 * s, count: 9, time: 1000 });
  },
  flying(fx, spot, p, s) {
    const { x, y } = spot;
    const feathers = [leafOf('#ffffff', p.light, 0.55), leafOf(p.light, p.main, 0.55)];
    tornado(fx, spot, p, s);
    fx.debris(x, y, feathers, 20 * s, { speed: 380, up: 120, gravity: 110, drag: 2.2, size: 34, life: 1.1, flip: 8, spin: 3 });
    fx.sparks(x, y, ['#ffffff', p.main], 26 * s, { speed: 720, size: 60, life: 0.35 });
  },
  psychic(fx, spot, p, s) {
    const { x, y } = spot;
    // It draws in for an instant, then bursts.
    for (let i = 0; i < 4; i += 1) fx.ring(x, y, i % 2 ? p.deep : p.main, { from: 210 * s, to: 10, time: 260, delay: i * 45 });
    fx.later(210, () => {
      for (const [i, color] of ['#7de0ff', '#ffffff', p.main, p.deep].entries()) fx.ring(x, y, color, { to: (150 + i * 26) * s, delay: i * 40, time: 460 });
      fx.embers(x, y, [p.light, p.main, p.deep], 36 * s, { speed: 420, size: 17, gravity: 0, drag: 2.6 });
      fx.puffs(x, y, [p.core, p.light, p.main, p.deep], 14 * s, { speed: 300, size: 60, alpha: 0.6 });
    });
    ripple(fx, spot, p, s);
  },
  bug(fx, spot, p, s) {
    const { x, y } = spot;
    for (let i = fx.count(46 * s); i > 0; i -= 1) {
      const turn = rand(0, TAU);
      const speed = rand(7, 13);
      const reach = rand(30, 110) * s * fx.unit;
      const color = pick([p.light, p.main, p.core]);
      const size = rand(9, 20) * fx.unit;
      fx.layer(rand(380, 640), (ctx, t) => {
        ctx.globalAlpha = Math.min(1, (1 - t) * 3);
        const wide = reach * (0.35 + t * 0.9);
        fx.stamp(ctx, emberOf(color), x + Math.cos(turn + t * speed) * wide, y + Math.sin(turn + t * speed) * wide * 0.6, size);
      }, { light: true });
    }
    fx.puffs(x, y, [p.core, p.light, p.main], 14 * s, { speed: 260, size: 54, alpha: 0.6 });
    fx.ring(x, y, p.light, { to: 160 * s });
  },
  rock(fx, spot, p, s) {
    const { x, y, floor } = spot;
    const rocks = rocksOf(p);
    fx.debris(x, y, rocks, 30 * s, { speed: 520 * s, up: 260, size: 32 * s, life: 1, gravity: 1500, floor: floor + 6 * fx.unit });
    fx.puffs(x, y, [p.light, p.main, p.deep], 22 * s, { speed: 330 * s, size: 62 * s, light: false, alpha: 0.75, life: 0.7, gravity: 60 });
    // Points of rock push up out of the ground.
    for (let i = 0; i < 5; i += 1) {
      const [left, high, wide] = [(i - 2) * 38 * s, rand(90, 160) * s * (1 - Math.abs(i - 2) * 0.16), rand(48, 66) * s];
      fx.layer(640, (ctx, t) => {
        const grown = easeOut(clamp(t / 0.16)) * (1 - easeIn(clamp((t - 0.72) / 0.28)));
        pillarOfRock(ctx, x + left * fx.unit, floor + 4 * fx.unit, wide * fx.unit, high * fx.unit * grown, p);
      }, { delay: Math.abs(i - 2) * 40, behind: i % 2 === 0 });
    }
    fx.cracks(spot, p.light, { size: 170 * s });
  },
  ghost(fx, spot, p, s) {
    const { x, y, floor } = spot;
    // A hole that pulls in the light around it.
    fx.layer(380, (ctx, t) => {
      const now = 230 * s * fx.unit * (t < 0.7 ? easeOut(t / 0.7) : 1 - easeIn((t - 0.7) / 0.3));
      ctx.globalAlpha = 0.92;
      for (let i = 0; i < 3; i += 1) fx.stamp(ctx, puffOf(p.dark, i), x, y, now, now, t * (4 + i));
      ctx.globalCompositeOperation = 'lighter';
      fx.stamp(ctx, waveOf(p.main), x, y, now * 1.05, now * 1.05);
    });
    for (let i = fx.count(30 * s); i > 0; i -= 1) {
      const angle = rand(0, TAU);
      const reach = rand(110, 190) * s * fx.unit;
      fx.emit({ picture: streakOf(pick([p.light, p.main])), x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach, vx: (-Math.cos(angle) * reach) / 0.3, vy: (-Math.sin(angle) * reach) / 0.3, age: -rand(0, 0.12), life: 0.28, size: 44 * fx.unit, along: true, wide: 0.7 });
    }
    fx.later(300, () => {
      fx.ring(x, y, p.main, { to: 210 * s, time: 460 });
      fx.puffs(x, y, [p.light, p.main, p.deep], 20 * s, { speed: 380, size: 56, life: 0.6, gravity: -160 });
    });
    // Will-o'-the-wisps wander up.
    for (let i = 0; i < 6; i += 1) {
      const [turn, left, late] = [rand(0, TAU), rand(-80, 80) * fx.unit, rand(0, 200)];
      const pictures = [puffOf(p.light, 0), puffOf(p.main, 1), puffOf(p.deep, 2)];
      fx.layer(850, (ctx, t, step) => {
        const at = { x: x + left + Math.sin(turn + t * 7) * 26 * fx.unit, y: floor - t * 190 * fx.unit };
        ctx.globalAlpha = arc(t);
        fx.stamp(ctx, emberOf(p.light), at.x, at.y, 34 * fx.unit);
        if (Math.random() < step * 40) fx.emit({ pictures, x: at.x, y: at.y, vy: -30, life: 0.4, size: 36 * fx.unit, grow: 0.3, alpha: 0.8, light: false });
      }, { delay: late, light: true });
    }
  },
  dragon(fx, spot, p, s) {
    const { x, y, floor } = spot;
    fx.puffs(x, floor, ['#ffffff', p.light, p.main, p.deep], 26 * s, { speed: 70, size: 54 * s, up: 640, spread: 56 * s, life: 0.55, over: 240, gravity: -100 });
    fx.puffs(x, y, [p.core, p.light, p.main, p.deep], 16 * s, { speed: 380 * s, size: 58 * s, life: 0.45 });
    column(fx, spot, p, s * 1.15);
    fx.ring(x, y, p.light, { to: 180 * s });
    fx.ring(x, floor, p.main, { to: 230 * s, flat: 0.3, time: 600, behind: true });
    fx.embers(x, floor, [p.light, p.main, p.deep], 26 * s, { up: 420, spread: 60, over: 250, size: 13 });
  },
  dark(fx, spot, p, s) {
    const { x, y } = spot;
    fx.puffs(x, y, [p.deep, p.dark, p.dark], 28 * s, { speed: 400 * s, size: 74 * s, light: false, alpha: 0.95, life: 0.6, gravity: -40 });
    thorns(fx, spot, p, s);
    fx.puffs(x, y, [p.light, p.main], 12 * s, { speed: 300, size: 46, alpha: 0.7, life: 0.4 });
    fx.ring(x, y, p.light, { to: 190 * s, time: 420 });
    fx.sparks(x, y, [p.light, p.main], 24 * s, { speed: 640, size: 44 });
  },
  steel(fx, spot, p, s) {
    const { x, y, floor } = spot;
    fx.flare(x, y, p.main, { size: 380 * s, time: 380 });
    fx.sparks(x, y, ['#ffffff', '#ffe2a0', '#ffb84d'], 50 * s, { speed: 760 * s, size: 30, gravity: 1300, up: 120, life: 0.85, drag: 1.4, floor });
    fx.debris(x, y, [shardOf('#ffffff', p.deep), shardOf(p.main, p.deep)], 14 * s, { speed: 480, size: 12, floor });
    fx.ring(x, y, '#ffffff', { to: 170 * s, time: 320 });
    fx.ring(x, y, p.main, { to: 210 * s, time: 460, delay: 70 });
  },
  fairy(fx, spot, p, s) {
    const { x, y, floor } = spot;
    const petals = [leafOf('#ffe4f3', p.main), leafOf(p.light, p.main)];
    for (let i = fx.count(28 * s); i > 0; i -= 1) {
      const angle = rand(0, TAU);
      const speed = rand(80, 420) * s * fx.unit;
      fx.emit({ picture: flareOf(pick([p.main, p.deep, '#ffffff', p.light])), x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 2.6, life: rand(0.5, 1.1), size: rand(24, 62) * fx.unit, spin: rand(-3, 3), gravity: 60, grow: 0.3 });
    }
    fx.debris(x, y, petals, 20 * s, { speed: 330, up: 160, gravity: 130, drag: 2.4, size: 22, life: 1.1, flip: 9, spin: 4 });
    fx.puffs(x, y, ['#ffffff', p.light, p.main], 14 * s, { speed: 240, size: 64, alpha: 0.6, life: 0.6 });
    fx.ring(x, y, p.main, { to: 160 * s });
    fx.ring(x, y, p.deep, { to: 210 * s, delay: 90, time: 520 });
    fx.embers(x, floor, [p.light, p.deep], 22 * s, { up: 260, spread: 70, over: 300, life: 1 });
  },
  normal(fx, spot, p, s) {
    const { x, y } = spot;
    fx.puffs(x, y, ['#ffffff', p.light, p.main], 14 * s, { speed: 330 * s, size: 54, alpha: 0.7, life: 0.38 });
    fx.ring(x, y, '#ffffff', { to: 150 * s, time: 340 });
    fx.ring(x, y, p.main, { to: 200 * s, time: 460, delay: 60 });
    fx.sparks(x, y, ['#ffffff', p.light, p.main], 30 * s, { speed: 760, size: 46 });
  },
  stellar(fx, spot, p, s) {
    const { x, y } = spot;
    p.many.forEach((color, i) => fx.ring(x, y, color, { to: (120 + i * 26) * s, delay: i * 45, time: 520 }));
    for (let i = fx.count(36 * s); i > 0; i -= 1) {
      const angle = rand(0, TAU);
      const speed = rand(120, 520) * s * fx.unit;
      fx.emit({ picture: flareOf(pick(p.many)), x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 2.4, life: rand(0.5, 1), size: rand(24, 60) * fx.unit, spin: rand(-3, 3), grow: 0.3 });
    }
  },
};

const CUTS = { grass: [-0.75, 0.6], flying: [-0.35, 0.35], bug: [-0.8, 0.8], ghost: [-1, -0.8, -0.6], dragon: [-0.95, -0.78, -0.6], dark: [-0.9, -0.62], steel: [-0.6] };

/** Claws and blades leave cuts; everything else hits like a fist. */
export function strike(fx, spot, element, p, s) {
  const { x, y } = spot;
  const cuts = CUTS[element];
  if (cuts) {
    const together = cuts.length === 3;
    cuts.forEach((angle, i) => fx.slash(x + (together ? (i - 1) * 40 * fx.unit * s : 0), y, p, { angle: angle + rand(-0.05, 0.05), length: (together ? 270 : 330) * s, width: (together ? 30 : 40) * s, delay: i * (together ? 25 : 90), bend: together ? 0.12 : 0.2 }));
    return;
  }
  burstLines(fx, x, y, p, s);
  fx.flare(x, y, p.light, { size: 300 * s, time: 280, turn: rand(-0.3, 0.3) });
}

/** The drawn star of a blow. */
export function burstLines(fx, x, y, { light }, s) {
  const count = 18;
  const rays = Array.from({ length: count }, (_, i) => ({ angle: ((i + rand(-0.3, 0.3)) / count) * TAU, reach: i % 2 ? rand(0.4, 0.62) : rand(0.8, 1.1), wide: rand(0.05, 0.12) }));
  fx.layer(230, (ctx, t) => {
    const reach = 210 * s * fx.unit * lerp(0.7, 1.15, easeOut(t));
    const inner = reach * lerp(0.1, 0.85, easeIn(t));
    ctx.translate(x, y);
    for (const [color, share, alpha] of [[light, 1, 0.75], ['#ffffff', 0.72, 1]]) {
      ctx.globalAlpha = alpha * (1 - t);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const { angle, reach: own, wide } of rays) {
        ctx.moveTo(Math.cos(angle - wide * share) * inner, Math.sin(angle - wide * share) * inner);
        ctx.lineTo(Math.cos(angle) * reach * own * share, Math.sin(angle) * reach * own * share);
        ctx.lineTo(Math.cos(angle + wide * share) * inner, Math.sin(angle + wide * share) * inner);
      }
      ctx.fill();
    }
  }, { light: true });
}

/** A pillar of light or water that shoots up under a Pokémon. */
function column(fx, { x, floor }, { core, light, main }, s) {
  const glow = glowOf(main);
  fx.layer(460, (ctx, t) => {
    const wide = 120 * s * fx.unit * Math.min(1, t * 9) * (1 - easeIn(t));
    const high = 330 * s * fx.unit * easeOut(clamp(t / 0.35));
    for (const [color, share, alpha] of [[main, 1, 0.4], [light, 0.6, 0.55], [core, 0.24, 0.9]]) {
      const gradient = ctx.createLinearGradient(0, floor, 0, floor - high);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, `${color}00`);
      ctx.fillStyle = gradient;
      ctx.globalAlpha = alpha * (1 - t);
      ctx.beginPath();
      ctx.ellipse(x, floor, (wide * share) / 2, wide * share * 0.13, 0, 0, Math.PI);
      ctx.lineTo(x - wide * share * 0.38, floor - high);
      ctx.lineTo(x + wide * share * 0.38, floor - high);
      ctx.fill();
    }
    ctx.globalAlpha = 0.7 * (1 - t);
    fx.stamp(ctx, glow, x, floor, wide * 2.6, wide * 0.8);
  }, { light: true });
}

/** Pictures that circle a Pokémon from its feet up, behind it and in front of it. */
function whirl(fx, { x, floor }, pictures, { count, size, reach, time }) {
  const parts = Array.from({ length: fx.count(count) }, () => ({ turn: rand(0, TAU), level: Math.random(), scale: rand(0.6, 1.3), speed: rand(8, 13), picture: pick(pictures) }));
  for (const behind of [true, false]) {
    fx.layer(time, (ctx, t) => {
      for (const { turn, level, scale, speed, picture } of parts) {
        const angle = turn + t * speed;
        if (Math.sin(angle) < 0 !== behind) continue;
        const wide = reach * fx.unit * (0.5 + 0.6 * level) * Math.min(1, t * 5);
        const now = size * scale * fx.unit;
        ctx.globalAlpha = Math.min(1, (1 - t) * 3) * (behind ? 0.7 : 1);
        fx.stamp(ctx, picture, x + Math.cos(angle) * wide, floor - level * 190 * fx.unit * easeOut(Math.min(1, t * 1.7)) + Math.sin(angle) * wide * 0.26, now, now * 0.5 * (0.4 + Math.abs(Math.cos(angle * 1.6)) * 0.8), angle);
      }
    }, { behind });
  }
}

/** Bands of wind around a Pokémon, wider towards the top. */
function tornado(fx, { x, floor }, { light, main }, s) {
  const bands = Array.from({ length: 12 }, (_, i) => ({ level: i / 11, turn: rand(0, TAU), speed: rand(15, 22), long: rand(1.5, 3.2) }));
  for (const behind of [true, false]) {
    fx.layer(560, (ctx, t) => {
      ctx.lineCap = 'round';
      for (const { level, turn, speed, long } of bands) {
        const wide = (44 + level * 92) * s * fx.unit * easeOut(Math.min(1, t * 4));
        const from = turn + t * speed;
        const y = floor - level * 220 * s * fx.unit + Math.sin(t * 20 + level * 5) * 5;
        for (const [color, width, alpha] of [[main, 13, 0.3], [light, 5, 0.85]]) {
          ctx.globalAlpha = alpha * Math.min(1, t * 8, (1 - t) * 3) * (behind ? 0.6 : 1);
          ctx.strokeStyle = color;
          ctx.lineWidth = width * fx.unit * (0.6 + level * 0.6);
          ctx.beginPath();
          // Only the half that belongs to this canvas.
          for (let i = 0, drawing = false; i <= 16; i += 1) {
            const angle = from + (i / 16) * long;
            const here = Math.sin(angle) < 0 === behind;
            const point = [x + Math.cos(angle) * wide, y + Math.sin(angle) * wide * 0.24];
            if (here) ctx[drawing ? 'lineTo' : 'moveTo'](...point);
            drawing = here;
          }
          ctx.stroke();
        }
      }
    }, { behind, light: true });
  }
}

/** Space that bends: ellipses that turn against each other. */
function ripple(fx, { x, y }, { light, main }, s) {
  fx.layer(620, (ctx, t) => {
    for (let i = 0; i < 4; i += 1) {
      ctx.globalAlpha = arc(t) * 0.7;
      const wide = (150 + i * 40) * s * fx.unit * lerp(0.7, 1.2, t);
      fx.stamp(ctx, waveOf(i % 2 ? main : light), x, y, wide, wide * (0.35 + 0.12 * i), t * (i % 2 ? 3 : -3) + i * 0.8);
    }
  }, { light: true });
}

/** Black thorns with a burning edge. */
function thorns(fx, { x, y }, { light, dark }, s) {
  const all = Array.from({ length: 13 }, (_, i) => ({ angle: ((i + rand(-0.3, 0.3)) / 13) * TAU, reach: rand(0.6, 1.1), wide: rand(0.1, 0.18) }));
  fx.layer(330, (ctx, t) => {
    const reach = 200 * s * fx.unit * easeOut(clamp(t / 0.3));
    ctx.translate(x, y);
    ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const { angle, reach: own, wide } of all) {
      const inner = reach * 0.24 + reach * 0.6 * easeIn(t);
      ctx.moveTo(Math.cos(angle - wide) * inner, Math.sin(angle - wide) * inner);
      ctx.lineTo(Math.cos(angle) * reach * own * 1.1, Math.sin(angle) * reach * own * 1.1);
      ctx.lineTo(Math.cos(angle + wide) * inner, Math.sin(angle + wide) * inner);
    }
    ctx.strokeStyle = light;
    ctx.lineWidth = 6 * fx.unit;
    ctx.stroke();
    ctx.fillStyle = dark;
    ctx.fill();
  });
}

function pillarOfRock(ctx, x, floor, wide, high, { light, main, deep }) {
  if (high <= 1) return;
  for (const [color, points] of [
    [main, [[-0.5, 0], [-0.3, -0.62], [-0.05, -1], [0.02, 0]]],
    [deep, [[0.02, 0], [-0.05, -1], [0.28, -0.74], [0.5, 0]]],
    [light, [[-0.3, -0.62], [-0.05, -1], [-0.1, -0.5]]],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [left, up] of points) ctx.lineTo(x + left * wide, floor + up * high);
    ctx.fill();
  }
}
