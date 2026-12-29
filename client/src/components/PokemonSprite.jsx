import { useState } from 'react';
import { itemSpriteUrl, spriteUrl } from '../utils/champions';

// Images are loaded from PokeAPI and never copied into this repository.
function Sprite({ url, fallback, size, className }) {
  const [failedUrl, setFailedUrl] = useState(null);
  if (failedUrl === url && !fallback) return null;
  return (
    <img
      className={className}
      src={failedUrl === url ? fallback : url}
      alt=""
      width={size}
      height={size}
      decoding="async"
      loading={size >= 88 ? 'eager' : 'lazy'}
      onError={() => setFailedUrl(url)}
    />
  );
}

export default function PokemonSprite({ sprite, size = 56 }) {
  return <Sprite url={spriteUrl(sprite)} fallback="/battle-mark.svg" size={size} className="pokemon-art" />;
}

export function ItemSprite({ item, size = 24 }) {
  return item?.sprite ? <Sprite url={itemSpriteUrl(item.sprite)} size={size} className="pokemon-art item-art" /> : null;
}
