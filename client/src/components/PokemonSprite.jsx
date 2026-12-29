import { useState } from 'react';
import { itemSpriteUrls, spriteUrls } from '../utils/champions';

// Images are loaded from PokeAPI and never copied into this repository.
function Sprite({ urls, size, className }) {
  const [failed, setFailed] = useState([]);
  const url = urls.find((entry) => !failed.includes(entry));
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
      onError={() => setFailed((list) => [...list, url])}
    />
  );
}

export default function PokemonSprite({ sprite, size = 56, back = false }) {
  return <Sprite urls={spriteUrls(sprite, back)} size={size} className="pokemon-art" />;
}

export function ItemSprite({ item, size = 24 }) {
  return item?.sprite ? <Sprite urls={itemSpriteUrls(item.sprite)} size={size} className="pokemon-art item-art" /> : null;
}
