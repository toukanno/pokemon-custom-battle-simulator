import { megaForms, spriteUrls } from './champions';

/** Fetches the back views of a team (with its Mega Evolutions) before they are needed. */
export function fetchBackViews(data, team) {
  for (const { species, item } of team) {
    const mega = megaForms(data, species).find(({ stone }) => stone === item)?.form;
    for (const { sprite } of [data.species[species], mega].filter(Boolean)) {
      fetchBackView(sprite);
    }
  }
}

export function fetchBackView(sprite) {
  const image = new Image();
  // As in the battle itself: without this the picture would be fetched twice.
  image.crossOrigin = 'anonymous';
  image.src = spriteUrls(sprite, true)[0];
}

const SIDE = 96;
const measured = new Map();

/**
 * How much of a picture is empty below the Pokémon, from 0 to 1. Every picture
 * leaves another gap there, and someone who stands on the ground shouldn't float.
 */
export function emptyBelow(image) {
  const url = image.currentSrc || image.src;
  if (!measured.has(url)) measured.set(url, measure(image));
  return measured.get(url);
}

/** The same for a picture that was here before, by its address. */
export const knownEmptyBelow = (url) => (url && measured.get(new URL(url, document.baseURI).href)) ?? 0;

function measure(image) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SIDE;
    canvas.height = SIDE;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, SIDE, SIDE);
    const { data } = context.getImageData(0, 0, SIDE, SIDE);
    for (let row = SIDE - 1; row >= 0; row -= 1) {
      for (let column = 0; column < SIDE; column += 1) {
        if (data[(row * SIDE + column) * 4 + 3] > 40) return (SIDE - 1 - row) / SIDE;
      }
    }
  } catch {
    // Not every browser lets a page read a picture. It then stays where it is.
  }
  return 0;
}
