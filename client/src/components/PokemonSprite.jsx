import { useState } from 'react';
import { itemSpriteUrls, spriteUrls } from '../utils/champions';
import { emptyBelow, knownEmptyBelow } from '../utils/pictures';

// Images are loaded from PokeAPI and never copied into this repository.
function Sprite({ urls, size, className, standing = false }) {
  const [failed, setFailed] = useState([]);
  const url = urls.find((entry) => !failed.includes(entry));
  // Known from the last time, or else a new picture would jump once it is there.
  const [sink, setSink] = useState(() => (standing ? knownEmptyBelow(url) : 0));
  if (!url) return null;
  return (
    <img
      className={className}
      src={url}
      alt=""
      width={size}
      height={size}
      decoding="async"
      loading={size >= 88 ? 'eager' : 'lazy'}
      crossOrigin={standing ? 'anonymous' : undefined}
      style={sink ? { translate: `0 ${sink * 100}%` } : undefined}
      onLoad={standing ? ({ target }) => setSink(emptyBelow(target)) : undefined}
      onError={() => setFailed((list) => [...list, url])}
    />
  );
}

/** `standing` puts its feet on the lower edge, whatever the picture leaves empty there. */
export default function PokemonSprite({ sprite, size = 56, back = false, standing = false }) {
  return <Sprite urls={spriteUrls(sprite, back)} size={size} className="pokemon-art" standing={standing} />;
}

export function ItemSprite({ item, size = 24 }) {
  return item?.sprite ? <Sprite urls={itemSpriteUrls(item.sprite)} size={size} className="pokemon-art item-art" /> : null;
}
