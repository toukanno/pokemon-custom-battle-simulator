import { typeJa } from '../utils/ja';
import TYPE_COLORS, { inkOn } from '../utils/typeColors';

export default function TypeBadge({ type, className = '' }) {
  const bg = TYPE_COLORS[type] || '#888888';
  return (
    <span
      className={`type-badge ${className}`}
      style={{ backgroundColor: bg, color: inkOn(bg) }}
    >
      {typeJa(type)}
    </span>
  );
}
