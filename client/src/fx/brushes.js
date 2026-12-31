import { TAU, rand } from './maths.js';

/**
 * Soft pictures that the effects are painted with. Each is drawn once in code
 * and then only copied, which is what keeps hundreds of them quick on a phone.
 */

const made = new Map();

function brush(key, width, height, draw) {
  if (!made.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    made.set(key, canvas);
  }
  return made.get(key);
}

const channels = (color) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
export const rgba = (color, alpha) => `rgba(${channels(color).join(',')},${alpha})`;

function radial(ctx, x, y, radius, stops) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** Light that fades out evenly. */
export const glowOf = (color) => brush(`glow${color}`, 128, 128, (ctx) => {
  radial(ctx, 64, 64, 64, [[0, rgba(color, 1)], [0.18, rgba(color, 0.72)], [0.42, rgba(color, 0.27)], [0.7, rgba(color, 0.07)], [1, rgba(color, 0)]]);
});

/** A spark: white in the middle, coloured around it. */
export const emberOf = (color) => brush(`ember${color}`, 64, 64, (ctx) => {
  radial(ctx, 32, 32, 32, [[0, '#ffffff'], [0.16, '#ffffff'], [0.3, rgba(color, 0.95)], [0.52, rgba(color, 0.32)], [1, rgba(color, 0)]]);
});

/** A cloud, one of three. Flames, dust and smoke are made of these. */
export const puffOf = (color, variant) => brush(`puff${color}${variant}`, 96, 96, (ctx) => {
  for (let i = 0; i < 15; i += 1) {
    const angle = rand(0, TAU);
    const reach = rand(0, 24);
    const radius = rand(13, 25);
    radial(ctx, 48 + Math.cos(angle) * reach, 48 + Math.sin(angle) * reach, radius, [[0, rgba(color, 0.42)], [0.55, rgba(color, 0.2)], [1, rgba(color, 0)]]);
  }
});

/** A line of light with its head at the right. */
export const streakOf = (color) => brush(`streak${color}`, 128, 24, (ctx) => {
  ctx.translate(0, 12);
  for (const [tint, half, alpha] of [[color, 11, 0.4], [color, 6, 0.75], ['#ffffff', 2.6, 1]]) {
    const gradient = ctx.createLinearGradient(0, 0, 128, 0);
    gradient.addColorStop(0, rgba(tint, 0));
    gradient.addColorStop(0.75, rgba(tint, alpha));
    gradient.addColorStop(1, rgba(tint, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(90, -half, 128, 0);
    ctx.quadraticCurveTo(90, half, 0, 0);
    ctx.fill();
  }
});

/** A wave front: sharp outside, soft inside. */
export const waveOf = (color) => brush(`wave${color}`, 256, 256, (ctx) => {
  radial(ctx, 128, 128, 128, [[0, rgba(color, 0)], [0.55, rgba(color, 0)], [0.8, rgba(color, 0.2)], [0.91, rgba(color, 0.75)], [0.94, 'rgba(255,255,255,1)'], [0.965, rgba(color, 0.65)], [1, rgba(color, 0)]]);
});

/** A star of light with four long points. */
export const flareOf = (color) => brush(`flare${color}`, 256, 256, (ctx) => {
  ctx.translate(128, 128);
  for (const [tint, half, reach] of [[rgba(color, 0.45), 15, 126], [rgba(color, 0.9), 8, 104], ['rgba(255,255,255,0.95)', 4, 80]]) {
    ctx.fillStyle = tint;
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -reach);
      ctx.quadraticCurveTo(half * 0.4, -half, half, 0);
      ctx.lineTo(-half, 0);
      ctx.quadraticCurveTo(-half * 0.4, -half, 0, -reach);
      ctx.fill();
    }
  }
  ctx.drawImage(emberOf(color), -46, -46, 92, 92);
});

/** Running energy, seen from the side. It repeats along its length. */
export const currentOf = (colors) => brush(`current${colors}`, 256, 64, (ctx) => {
  const [core, light, main, deep] = colors;
  const across = (stops) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 64);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 64);
  };
  across([[0, rgba(deep, 0)], [0.2, rgba(deep, 0.35)], [0.36, rgba(main, 0.85)], [0.5, rgba(light, 1)], [0.64, rgba(main, 0.85)], [0.8, rgba(deep, 0.35)], [1, rgba(deep, 0)]]);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i += 1) {
    const x = rand(0, 256);
    const off = rand(-1, 1);
    const y = 32 + off * 17;
    const length = rand(40, 130);
    for (const shift of [-256, 0]) {
      ctx.globalAlpha = 0.55 * (1 - Math.abs(off) * 0.6);
      ctx.drawImage(streakOf(i % 3 ? light : core), x + shift, y - 3, length, 6);
    }
  }
  ctx.globalAlpha = 1;
  across([[0.38, rgba(core, 0)], [0.5, rgba(core, 0.95)], [0.62, rgba(core, 0)]]);
});

const facet = (ctx, color, points) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
};

/** A splinter of ice, crystal or steel, lit from one side. */
export const shardOf = (color, deep) => brush(`shard${color}${deep}`, 40, 96, (ctx) => {
  facet(ctx, rgba(deep, 0.95), [[20, 0], [38, 40], [20, 96]]);
  facet(ctx, color, [[20, 0], [20, 96], [2, 40]]);
  facet(ctx, 'rgba(255,255,255,0.9)', [[20, 0], [20, 52], [10, 38]]);
  facet(ctx, 'rgba(255,255,255,0.3)', [[20, 52], [38, 40], [20, 96]]);
});

/** A chunk of rock, one of three. */
export const rockOf = (light, main, deep, variant) => brush(`rock${light}${main}${variant}`, 64, 64, (ctx) => {
  const rim = Array.from({ length: 8 }, (_, i) => { const reach = rand(21, 31); return [32 + Math.cos((i / 8) * TAU) * reach, 32 + Math.sin((i / 8) * TAU) * reach]; });
  const top = [rand(24, 32), rand(20, 27)];
  rim.forEach((point, i) => facet(ctx, [main, light, light, main, deep, deep, deep, main][(i + 4) % 8], [top, point, rim[(i + 1) % 8]]));
});

/** A leaf with its vein, or a feather, or a petal. */
export const leafOf = (color, deep, slim = 1) => brush(`leaf${color}${slim}`, 80, 40, (ctx) => {
  for (const [side, tint] of [[-1, color], [1, deep]]) {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(2, 20);
    ctx.quadraticCurveTo(38, 20 + side * 26 * slim, 78, 20);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, 20);
  ctx.lineTo(74, 20);
  ctx.stroke();
});

export const bubbleOf = (color) => brush(`bubble${color}`, 64, 64, (ctx) => {
  radial(ctx, 32, 32, 30, [[0, rgba(color, 0.12)], [0.7, rgba(color, 0.4)], [0.9, rgba(color, 0.95)], [1, rgba(color, 0)]]);
  radial(ctx, 23, 21, 8, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]);
});

/** The outline of a picture, filled with one colour. */
export function silhouetteOf(image, color) {
  return brush(`shape${image.currentSrc || image.src}${color}`, image.naturalWidth, image.naturalHeight, (ctx, width, height) => {
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
  });
}

const cut = new Map();
/** The little squares a picture is made of, without the empty ones. */
export function piecesOf(image, across) {
  const key = `${image.currentSrc || image.src}${across}`;
  if (!cut.has(key)) {
    const size = Math.max(image.naturalWidth, image.naturalHeight) / across;
    let filled = () => true;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = across;
      canvas.height = across;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0, image.naturalWidth / size, image.naturalHeight / size);
      const { data } = context.getImageData(0, 0, across, across);
      filled = (column, row) => data[(row * across + column) * 4 + 3] > 60;
    } catch {
      // Not every browser lets a page read a picture. Empty squares then fly along unseen.
    }
    cut.set(key, Array.from({ length: across * across }, (_, i) => ({ column: i % across, row: Math.floor(i / across) })).filter(({ column, row }) => filled(column, row)).map((piece) => ({ ...piece, size })));
  }
  return cut.get(key);
}

/** What a type is painted with, as small jobs, so that it can be got ready before it is needed. */
export const jobsFor = ({ core, light, main, deep, dark }) => [
  () => { glowOf(main); emberOf(light); emberOf(main); streakOf(core); streakOf(light); streakOf(main); },
  () => { waveOf(light); waveOf(main); },
  () => flareOf(light),
  () => currentOf([core, light, main, deep]),
  ...[core, light, main, deep, dark].map((color) => () => [0, 1, 2].forEach((variant) => puffOf(color, variant))),
];
