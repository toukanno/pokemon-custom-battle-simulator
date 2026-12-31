import { emberOf, flareOf, glowOf, piecesOf, rgba, shardOf, silhouetteOf, streakOf, waveOf } from './brushes.js';
import { TAU, arc, between, clamp, easeIn, easeInOut, easeOut, lerp, pick, rand } from './maths.js';
import { RAINBOW, colorsOf, paletteOf } from './palette.js';

/** The big moments of a match. Each takes the engine and the place it happens at. */


/** Light and dust that gather in a point. */
export function gather(fx, x, y, p, time, { reach = 150, count = 26, size = 30 } = {}) {
  const colors = p.many ?? [p.core, p.light, p.main];
  for (let i = fx.count(count); i > 0; i -= 1) {
    const angle = rand(0, TAU);
    const far = rand(0.5, 1) * reach * fx.unit;
    const seconds = rand(0.45, 0.8) * (time / 1000);
    fx.emit({ picture: streakOf(pick(colors)), x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far, vx: (-Math.cos(angle) * far) / seconds, vy: (-Math.sin(angle) * far) / seconds, age: -rand(0, time / 1000 - seconds), life: seconds * 0.96, size: size * rand(0.6, 1.4) * fx.unit, wide: 0.7, along: true, outside: 0.12 });
  }
  const [glow, ember] = [glowOf(p.main), emberOf(p.light)];
  fx.layer(time, (ctx, t) => {
    const now = easeIn(t) * 0.7 + t * 0.3;
    ctx.globalAlpha = now;
    fx.stamp(ctx, glow, x, y, 260 * now * fx.unit);
    fx.stamp(ctx, ember, x, y, (70 + Math.sin(t * 60) * 8) * now * fx.unit);
  }, { light: true });
}

/** Lines of light that run up someone who is about to strike. The style sheet adds the outline. */
export function aura(fx, spot, p, time, { count = 26, size = 30, delay = 0 } = {}) {
  const pictures = [streakOf(p.light), streakOf(p.main), streakOf(p.main)];
  for (let i = fx.count(count); i > 0; i -= 1) {
    const left = rand(-0.46, 0.46);
    fx.emit({
      picture: pictures[i % 3], x: spot.x + left * spot.size, y: spot.floor - rand(0, 0.25) * spot.size, vx: -left * 40, vy: -rand(300, 760) * fx.unit, age: -(delay + rand(0, time * 0.8)) / 1000,
      life: rand(0.16, 0.34), size: size * rand(0.7, 1.6) * fx.unit, along: true, wide: 0.8, behind: i % 4 !== 0,
    });
  }
  fx.glow(spot.x, spot.floor, p.main, { radius: 130, flat: 0.35, time: time + 150, swell: true, behind: true, delay });
}

/** A strip across the stage with whoever is about to do something great. */
export function cutIn(fx, { face, name, p, facing, time }) {
  const smooth = face && face.naturalWidth > 128;
  const colors = p.many ?? [p.core, p.light, p.main];
  const lines = Array.from({ length: 26 }, () => ({ y: rand(-0.5, 0.5), at: rand(0, 1), long: rand(0.18, 0.5), thick: rand(1, 4), speed: rand(1.6, 3.2), color: pick(colors) }));
  const edge = streakOf(p.light);
  fx.cinema(time - 60);
  fx.layer(time, (ctx, t) => {
    const { width, height, unit } = fx;
    fx.onGlass(ctx);
    const open = easeOut(between(t, 0, 0.2)) * (1 - easeIn(between(t, 0.84, 1)));
    const half = height * 0.27 * open;
    const narrow = width < height * 1.6;
    ctx.fillStyle = '#04060c';
    ctx.globalAlpha = 0.62 * open;
    ctx.fillRect(0, 0, width, height);
    if (half < 1) return;
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-0.09 * facing);
    const far = width * 0.62;
    ctx.beginPath();
    ctx.rect(-far, -half, far * 2, half * 2);
    ctx.clip();
    const ground = ctx.createLinearGradient(-far * facing, 0, far * facing, 0);
    ground.addColorStop(0, p.main);
    ground.addColorStop(0.45, p.deep);
    ground.addColorStop(1, p.dark);
    ctx.fillStyle = ground;
    ctx.fillRect(-far, -half, far * 2, half * 2);
    ctx.globalCompositeOperation = 'lighter';
    for (const { y, at, long, thick, speed, color } of lines) {
      const x = ((((at + t * speed) % 1.5) - 0.5) * 2 - 0.5) * far * facing;
      ctx.globalAlpha = 0.5;
      ctx.drawImage(streakOf(color), x, y * height * 0.54, long * far * facing, thick * 3 * unit);
    }
    ctx.globalAlpha = 0.5;
    const back = height * 0.9;
    ctx.drawImage(glowOf(p.light), -far * 0.42 * facing - back / 2, -back / 2, back, back);
    ctx.globalCompositeOperation = 'source-over';
    // It slides in fast and then hardly moves, until it is gone.
    const slide = lerp(-1.1, 0, easeOut(between(t, 0.04, 0.26))) + t * 0.09 + easeIn(between(t, 0.8, 1)) * 1.2;
    if (face) {
      ctx.imageSmoothingEnabled = Boolean(smooth);
      const size = Math.min(height * 0.98, width * 0.7);
      const x = (-far * (narrow ? 0.54 : 0.42) + slide * far) * facing;
      ctx.globalAlpha = 0.35;
      ctx.drawImage(silhouetteOf(face, p.light), x - size / 2 - 16 * unit * facing, -size * 0.52, size, size);
      ctx.globalAlpha = 1;
      ctx.translate(x, 0);
      // Pictures look to the left, so whoever attacks to the right is turned round.
      if (facing > 0) ctx.scale(-1, 1);
      ctx.drawImage(face, -size / 2, -size * 0.52, size, size);
      if (facing > 0) ctx.scale(-1, 1);
      ctx.translate(-x, 0);
      ctx.imageSmoothingEnabled = true;
    }
    if (name) {
      const room = far * (narrow ? 0.98 : 0.95);
      let size = Math.min(height * 0.2, 74 * unit);
      ctx.font = `italic 900 ${size}px system-ui, sans-serif`;
      size = Math.min(size, (size * room) / ctx.measureText(name).width);
      ctx.font = `italic 900 ${size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pop = 1 + (1 - easeOut(between(t, 0.12, 0.3))) * 0.9;
      ctx.translate((far * (narrow ? 0.36 : 0.3) - slide * far * 0.35) * facing, 0);
      ctx.scale(pop, pop);
      ctx.globalAlpha = between(t, 0.12, 0.2) * (1 - between(t, 0.86, 0.95));
      ctx.lineJoin = 'round';
      ctx.lineWidth = size * 0.2;
      ctx.strokeStyle = p.dark;
      ctx.strokeText(name, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(name, 0, 0);
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-0.09 * facing);
    for (const side of [-1, 1]) {
      ctx.globalAlpha = 1;
      ctx.drawImage(edge, -far * 1.3, side * half - 5 * unit, far * 2.6, 10 * unit);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-far, side * half - unit, far * 2, 2 * unit);
    }
  }, { steady: true });
}

/** Big words across the stage. */
export function title(fx, text, p, { time = 900, delay = 0, y = 0.8, size = 0.17 } = {}) {
  fx.layer(time, (ctx, t) => {
    const { width, height, unit } = fx;
    fx.onGlass(ctx);
    const come = easeOut(between(t, 0, 0.2));
    const gone = easeIn(between(t, 0.8, 1));
    let high = Math.min(height * size, 80 * unit);
    ctx.font = `italic 900 ${high}px system-ui, sans-serif`;
    high = Math.min(high, (high * width * 0.86) / ctx.measureText(text).width);
    ctx.font = `italic 900 ${high}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.translate(width / 2, height * y);
    const band = ctx.createLinearGradient(-width / 2, 0, width / 2, 0);
    for (const [at, alpha] of [[0, 0], [0.25, 0.85], [0.75, 0.85], [1, 0]]) band.addColorStop(at, rgba(p.dark, alpha));
    ctx.globalAlpha = come * (1 - gone);
    ctx.fillStyle = band;
    ctx.fillRect(-width / 2, -high * 0.75 * come, width, high * 1.5 * come);
    ctx.scale(lerp(2.3, 1, come) + gone * 0.3, lerp(2.3, 1, come) + gone * 0.3);
    ctx.lineWidth = high * 0.16;
    ctx.strokeStyle = p.deep;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = come * (1 - gone) * 0.9;
    ctx.drawImage(glowOf(p.main), -width * 0.5, high * 0.62, width, high * 0.22);
  }, { delay, steady: true });
}

/** Where a name doesn't lie over the one it belongs to. */
const titleOf = ({ facing }) => (facing > 0 ? 0.17 : 0.83);

/** A Mega Evolution: light winds around the Pokémon, closes to a shell and breaks. */
export function mega(fx, spot, { name, reveal, time }) {
  const { x, y, floor, size } = spot;
  const p = { ...paletteOf('stellar'), main: '#c86bff', light: '#ffd0f4', deep: '#6a2cff', dark: '#1a0a33' };
  fx.cinema(time - 80);
  fx.look(spot, { zoom: 1.3, time: reveal, rate: 4.5, roll: -1.2 });
  fx.night(time, { color: '#0c0418', alpha: 0.88, at: spot });
  fx.shafts(x, y, RAINBOW, { count: 18, length: 560, time: reveal, swell: true, alpha: 0.5, spin: 1.5 });
  gather(fx, x, y, { ...p, many: RAINBOW }, reveal, { reach: 260, count: 60, size: 40 });
  // Ribbons run round it, now behind it and now in front, faster and closer.
  for (let i = 0; i < 6; i += 1) {
    const [phase, color, level] = [(i / 6) * TAU, RAINBOW[i], (i % 3) / 3];
    for (const behind of [true, false]) {
      fx.layer(reveal, (ctx, t) => {
        ctx.lineCap = 'round';
        const points = 22;
        for (let j = 0; j < points; j += 1) {
          const at = clamp(t - j * 0.008);
          const angle = phase + at * 7 + at ** 3 * 14;
          if (Math.sin(angle) < 0 !== behind) continue;
          const wide = size * lerp(1.15, 0.4, easeInOut(at));
          const [px, py] = [x + Math.cos(angle) * wide, y + (level - 0.35) * size * 0.8 * (1 - at) + Math.sin(angle) * wide * 0.34];
          const now = (1 - j / points) * 40 * fx.unit * Math.min(1, t * 5);
          ctx.globalAlpha = 0.85 * (1 - j / points);
          ctx.drawImage(emberOf(color), px - now / 2, py - now / 2, now, now);
        }
      }, { behind, light: true });
    }
  }
  shell(fx, spot, ['#ffffff', '#ffc9f2', '#b98bff'], reveal);
  fx.later(reveal * 0.55, () => { fx.trauma = Math.max(fx.trauma, 0.42); });
  fx.later(reveal * 0.78, () => { fx.trauma = Math.max(fx.trauma, 0.62); });
  fx.later(reveal - 10, () => {
    fx.flash('#fff0ff', 0.42, 320);
    fx.shake(1, { zoom: 0.14 });
    fx.look(spot, { zoom: 1.1, time: 620, rate: 7 });
    fx.shafts(x, y, ['#ffffff', ...RAINBOW], { count: 22, length: 700, time: 780, alpha: 0.75, spin: 0.35 });
    RAINBOW.forEach((color, i) => fx.ring(x, y, color, { to: 170 + i * 42, delay: i * 38, time: 620 }));
    fx.ring(x, floor, '#ffffff', { to: 380, flat: 0.28, time: 640, behind: true });
    fx.flare(x, y, '#ffd0f4', { size: 560, time: 480 });
    fx.sparks(x, y, RAINBOW, 56, { speed: 980, size: 56, life: 0.7 });
    fx.debris(x, y, [shardOf('#ffffff', '#b98bff'), shardOf('#ffd0f4', '#7a4bff')], 26, { speed: 620, up: 160, size: 15, life: 0.9, floor });
    fx.embers(x, floor, RAINBOW, 46, { up: 380, spread: 90, over: 420, life: 1.1, size: 13 });
    if (name) title(fx, name, p, { time: time - reveal - 20, delay: 60, y: titleOf(spot) });
  });
}

/** A ball of light that closes around a Pokémon and cracks. */
function shell(fx, { x, y, size }, [core, light, main], reveal) {
  const cracks = Array.from({ length: 9 }, (_, i) => {
    let angle = (i / 9) * TAU + rand(-0.2, 0.2);
    let reach = 0.08;
    return Array.from({ length: 6 }, () => { angle += rand(-0.3, 0.3); reach += rand(0.1, 0.2); return [Math.cos(angle) * reach, Math.sin(angle) * reach]; });
  });
  fx.layer(reveal * 0.55, (ctx, t) => {
    const now = size * lerp(0.2, 1.3, easeOut(t));
    ctx.globalAlpha = easeIn(t) * 0.9;
    fx.stamp(ctx, glowOf(light), x, y, now * 1.7);
    ctx.globalAlpha = t * 0.9;
    fx.stamp(ctx, waveOf(main), x, y, now * 1.08);
    fx.stamp(ctx, waveOf(core), x, y, now * lerp(0.4, 1, t), now, t * 4);
    const broken = clamp((t - 0.45) / 0.5);
    if (!broken) return;
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    for (const [color, width] of [[main, 9], ['#ffffff', 3.4]]) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = broken;
      ctx.lineWidth = width * fx.unit * (0.5 + broken * 0.7);
      ctx.beginPath();
      for (const line of cracks) line.slice(0, Math.ceil(broken * line.length)).forEach(([left, up], i) => ctx[i ? 'lineTo' : 'moveTo'](left * now * 0.52, up * now * 0.52));
      ctx.stroke();
    }
  }, { delay: reveal * 0.45, light: true });
}

/** Crystals grow out of the ground around a Pokémon, close over it and burst in the colours of its new type. */
export function tera(fx, spot, { element, name, reveal, time }) {
  const { x, y, floor, size } = spot;
  const p = paletteOf(element);
  const colors = colorsOf(element);
  const pictures = colors.flatMap((color, i) => [shardOf(color, colors[(i + 1) % colors.length]), shardOf('#f4fbff', color)]);
  fx.cinema(time - 80);
  fx.look(spot, { zoom: 1.28, time: reveal, rate: 4.5, roll: 1.2 });
  fx.night(time, { color: p.dark, alpha: 0.9, at: spot });
  fx.shafts(x, floor, colors, { count: 14, length: 520, time: reveal, swell: true, alpha: 0.5, spin: 0.7 });
  // From the back to the front, every one a little later and nearer.
  const crystals = Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * TAU;
    return { angle, late: (i % 6) * 0.095, long: rand(0.6, 1.05) * size, wide: rand(0.16, 0.26) * size, lean: Math.cos(angle) * rand(0.34, 0.6), picture: pictures[i % pictures.length] };
  }).sort((a, b) => Math.sin(a.angle) - Math.sin(b.angle));
  for (const behind of [true, false]) {
    fx.layer(reveal, (ctx, t) => {
      for (const { angle, late, long, wide, lean, picture } of crystals) {
        if (Math.sin(angle) < 0 !== behind) continue;
        const grown = easeOut(clamp((t - late) / 0.2));
        if (!grown) continue;
        // At the end they lean in and meet over its head.
        const closing = easeInOut(between(t, 0.66, 0.94));
        const [px, py] = [x + Math.cos(angle) * size * lerp(0.52, 0.34, closing), floor + Math.sin(angle) * size * 0.12];
        ctx.globalAlpha = behind ? 0.9 : lerp(0.88, 0.96, closing);
        ctx.translate(px, py);
        ctx.rotate(lerp(lean, -lean * 0.5, closing));
        ctx.drawImage(picture, -wide / 2, -long * grown * lerp(1, 1.15, closing), wide * lerp(1, 1.5, closing), long * 1.12 * grown * lerp(1, 1.15, closing));
        ctx.rotate(-lerp(lean, -lean * 0.5, closing));
        ctx.translate(-px, -py);
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = easeIn(t) * (behind ? 0.9 : 0.75);
      fx.stamp(ctx, glowOf(p.main), x, y, size * 2.1);
    }, { behind });
  }
  for (let i = 0; i < 6; i += 1) {
    fx.later(i * reveal * 0.095, () => {
      fx.shake(0.3);
      fx.ring(x, floor, colors[i % colors.length], { to: 130 + i * 14, flat: 0.28, time: 340, behind: true });
      fx.embers(x, floor, [p.light, '#ffffff'], 7, { up: 260, spread: 90, size: 10 });
    });
  }
  fx.later(reveal - 10, () => {
    fx.flash('#f2fbff', 0.42, 320);
    fx.shake(1, { zoom: 0.14 });
    fx.look(spot, { zoom: 1.1, time: 620, rate: 7 });
    fx.shafts(x, y, ['#ffffff', ...colors], { count: 16, length: 700, time: 780, alpha: 0.7, spin: -0.3 });
    fx.debris(x, y, pictures, 60, { speed: 780, up: 200, size: 21, life: 1.05, gravity: 1000, floor });
    fx.flare(x, y, p.main, { size: 600, time: 520 });
    colors.forEach((color, i) => fx.ring(x, y, color, { to: 200 + i * 46, delay: i * 50, time: 600 }));
    fx.ring(x, floor, '#ffffff', { to: 380, flat: 0.28, time: 640, behind: true });
    for (let i = fx.count(26); i > 0; i -= 1) fx.emit({ picture: flareOf(pick([...colors, '#ffffff'])), x: x + rand(-0.7, 0.7) * size, y: y + rand(-0.6, 0.5) * size, vy: -rand(10, 60), age: -rand(0.05, 0.6), life: rand(0.3, 0.7), size: rand(20, 60) * fx.unit, spin: rand(-2, 2) });
    if (name) title(fx, name, p, { time: time - reveal - 20, delay: 60, y: titleOf(spot) });
  });
}

/** Whoever faints comes apart into the squares its picture is made of. */
export function shatter(fx, spot, { p, time, blown = 0 }) {
  const image = fx.pictureAt(spot);
  if (!image) return;
  const across = fx.width < 520 ? 20 : 26;
  const fit = spot.size / Math.max(image.naturalWidth, image.naturalHeight);
  const sink = (parseFloat(image.style.translate.split(' ')[1]) || 0) / 100;
  const white = silhouetteOf(image, '#ffffff');
  const glow = emberOf(p.light);
  const pieces = piecesOf(image, across).map(({ column, row, size }) => ({
    column: column * size, row: row * size, size, x: spot.left + column * size * fit, y: spot.top + row * size * fit + sink * spot.size,
    // It starts at the side of the blow and at the top.
    late: clamp(0.08 + (blown > 0 ? column / across : 1 - column / across) * 0.26 + (row / across) * 0.12 + rand(0, 0.1), 0, 0.5),
    vx: blown * rand(60, 300) + rand(-60, 60), vy: -rand(40, 260), turn: rand(0, TAU), spin: rand(-7, 7), hot: Math.random() < 0.3,
  }));
  fx.layer(time, (ctx, t) => {
    const heat = 1 - between(t, 0.02, 0.2);
    if (t < 0.07) {
      // Still in one piece.
      fx.drawAt(ctx, white, spot);
      return;
    }
    ctx.imageSmoothingEnabled = false;
    for (const { column, row, size, x, y, late, vx, vy, turn, spin, hot } of pieces) {
      const at = clamp((t - late) / (0.98 - late));
      if (at >= 1) continue;
      const seconds = (at * time) / 1000;
      const now = size * fit * (1 - easeIn(at) * 0.85);
      const px = x + (vx * seconds + Math.sin(turn + seconds * 5) * 16 * at) * fx.unit + (size * fit - now) / 2;
      const py = y + (vy * seconds - 90 * seconds * seconds) * fx.unit;
      ctx.globalAlpha = 1 - easeIn(at);
      if (at > 0.02) {
        ctx.translate(px + now / 2, py + now / 2);
        ctx.rotate(at * spin * 0.6);
        ctx.drawImage(image, column, row, size, size, -now / 2, -now / 2, now + 0.4, now + 0.4);
        ctx.rotate(-at * spin * 0.6);
        ctx.translate(-px - now / 2, -py - now / 2);
      } else ctx.drawImage(image, column, row, size, size, px, py, now + 0.8, now + 0.8);
      if (heat > 0 || (at > 0 && at < 0.35)) {
        ctx.globalAlpha = Math.max(heat, 1 - at * 3);
        ctx.drawImage(white, column, row, size, size, px, py, now + 1.4, now + 1.4);
      }
      if (hot && at > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = arc(at);
        ctx.drawImage(glow, px - now, py - now, now * 3, now * 3);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.imageSmoothingEnabled = true;
  });
}

export function faint(fx, spot, { p, time, last }) {
  const { x, y, floor } = spot;
  const blown = -spot.facing;
  fx.night(time, { color: '#04060c', alpha: last ? 0.86 : 0.6, at: spot, inside: 0.05 });
  fx.look(spot, { zoom: last ? 1.24 : 1.1, time: time * 0.72, rate: last ? 3 : 5 });
  shatter(fx, spot, { p, time: time * (last ? 0.86 : 0.96), blown });
  fx.shafts(x, y, [p.light, '#ffffff'], { count: 12, length: last ? 560 : 380, time: time * 0.7, alpha: 0.4, spin: 0.4 });
  fx.ring(x, floor, '#ffffff', { to: 250, flat: 0.28, time: 560, behind: true });
  fx.embers(x, y, ['#ffffff', p.light, p.main], last ? 50 : 30, { speed: 160, up: 220, spread: 60, over: time * 0.45, life: 1.1, size: 12 });
  if (last) {
    fx.cinema(time);
    title(fx, '決着', p, { time: time - 520, delay: 480, y: 0.5, size: 0.3 });
  }
}

/** A Pokémon comes in with a shaft of light and lands. */
export function enter(fx, spot) {
  const { x, y, floor, size } = spot;
  const p = paletteOf('ice');
  const wide = size * 0.62;
  fx.look(spot, { zoom: 1.08, time: 460, rate: 8 });
  fx.night(620, { alpha: 0.42 });
  for (const behind of [true, false]) {
    fx.layer(430, (ctx, t) => {
      const now = wide * (behind ? 1 : 0.4) * Math.min(1, t * 5) * (1 - easeIn(t));
      const gradient = ctx.createLinearGradient(x - now, 0, x + now, 0);
      for (const [at, alpha] of [[0, 0], [0.3, 0.45], [0.5, 1], [0.7, 0.45], [1, 0]]) gradient.addColorStop(at, rgba(behind ? p.main : '#ffffff', alpha));
      ctx.globalAlpha = (behind ? 0.85 : 0.6) * (1 - t);
      ctx.fillStyle = gradient;
      ctx.fillRect(x - now, 0, now * 2, floor);
    }, { behind, light: true });
  }
  fx.later(230, () => {
    fx.shake(0.42, { y: 5 });
    for (let i = 0; i < 2; i += 1) fx.ring(x, floor, i ? p.main : '#ffffff', { to: 150 + i * 50, flat: 0.28, delay: i * 80, time: 460, behind: true });
    fx.puffs(x, floor, ['#ffffff', '#dfe8f4'], 16, { speed: 330, size: 42, flat: 0.2, light: false, alpha: 0.5, life: 0.6, gravity: -30 });
    fx.sparks(x, floor, ['#ffffff', p.main], 16, { speed: 420, size: 26, up: 160, gravity: 500 });
    fx.glow(x, y, p.light, { radius: 150, time: 320 });
  });
}

/** Something that shouldn't be here: the light goes, the ground opens, and it rises. */
export function loom(fx, spot, { p, time, name }) {
  const { x, y, floor, size } = spot;
  const roar = time * 0.56;
  fx.cinema(time - 80);
  fx.night(time, { color: '#07020a', alpha: 0.93, at: spot, inside: 0.2 });
  fx.look(spot, { zoom: 1.24, time: roar + 260, rate: 3.2 });
  fx.cracks(spot, p.main, { size: 230, count: 11, time: time * 0.95 });
  for (let i = 0; i < 4; i += 1) fx.later(i * roar * 0.24, () => { fx.shake(0.3 + i * 0.09); fx.ring(x, floor, p.main, { to: 170 + i * 30, flat: 0.28, time: 420, behind: true }); });
  aura(fx, spot, p, time * 0.8, { count: 70, size: 48 });
  fx.layer(roar, (ctx, t) => {
    const image = fx.pictureAt(spot);
    if (!image) return;
    ctx.globalAlpha = arc(t) * 0.45;
    fx.drawAt(ctx, silhouetteOf(image, p.main), spot, { scale: lerp(1.6, 1.04, easeOut(t)) });
  }, { behind: true, light: true });
  fx.later(roar, () => {
    fx.shake(1, { zoom: 0.1 });
    fx.rush(x, y, p.light, { time: 480, alpha: 0.4 });
    for (let i = 0; i < 4; i += 1) fx.ring(x, y, i % 2 ? p.light : p.main, { to: 190 + i * 70, delay: i * 70, time: 520 });
    fx.shafts(x, y, [p.main, p.light], { count: 14, length: 620, time: 640, alpha: 0.65 });
    fx.puffs(x, floor, [p.main, p.deep, p.dark], 20, { speed: 700, size: 44, flat: 0.22, alpha: 0.4, life: 0.8, drag: 2 });
    fx.glow(x, y, p.main, { radius: size * 0.9, time: 520 });
    if (name) title(fx, name, p, { time: time - roar - 30, y: titleOf(spot) });
  });
}
