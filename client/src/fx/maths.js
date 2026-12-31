export const TAU = Math.PI * 2;
export const rand = (from, to) => from + Math.random() * (to - from);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (value, least = 0, most = 1) => Math.max(least, Math.min(most, value));
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeIn = (t) => t * t * t;
export const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
/** Up and down again. */
export const arc = (t) => Math.sin(Math.PI * clamp(t));
/** How far `t` has come between two moments, from 0 to 1. */
export const between = (t, from, to) => clamp((t - from) / (to - from));
/** In quickly, out slowly. */
export const fade = (t, inside = 0.12, outside = 0.4) => Math.min(1, t / inside, (1 - t) / outside);
