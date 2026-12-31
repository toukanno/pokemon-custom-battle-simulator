import { STATS, TEAM_SIZE, cleanTeam } from './champions.js';
import { POOLS } from './pools.js';
import { STYLES, styleOf } from './styles.js';

// 挑戦状リンク: a team and a few words, all in the link itself. Whoever opens it
// plays against that team, led by the CPU. The part behind # never gets to a
// server. Anybody can write such a link by hand, so nothing in it is trusted:
// what is read back goes through cleanTeam here and checkTeam on the server.

const VERSION = 1;
const MARK = '#c=';
const MAX_LENGTH = 8000;
export const MESSAGE_LENGTH = 40;

/** One line without anything that can't be seen, or turns the text around it. */
export function cleanMessage(value) {
  if (typeof value !== 'string') return '';
  const plain = value.slice(0, 1000).normalize('NFKC').replace(/[\s\p{Z}]+/gu, ' ').replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Default_Ignorable_Code_Point}]/gu, '');
  return [...plain.trim()].slice(0, MESSAGE_LENGTH).join('').trim();
}

const toMember = (entry) => {
  if (!Array.isArray(entry)) return null;
  const [species, item, ability, nature, points, moves, tera, name, types, baseStats] = entry;
  // Lists would pass for the ids in them.
  if (typeof species !== 'string') return null;
  return {
    species, item: typeof item === 'string' ? item : null, ability, nature, moves, points: Object.fromEntries(STATS.map(({ id }, index) => [id, Array.isArray(points) ? points[index] : 0])),
    ...(tera && { tera }), ...(name && { name, types, baseStats }),
  };
};
const fromMember = ({ species, item, ability, nature, points, moves, tera, name, types, baseStats }) => [
  species, item ?? 0, ability, nature, STATS.map(({ id }) => points[id] ?? 0), moves, tera ?? 0, ...(name ? [name, types, baseStats] : []),
];

/** The link for a team, below the address of the site. */
export function writeInvite(site, { team, pool, style, message }) {
  const bytes = new TextEncoder().encode(JSON.stringify([VERSION, pool, style, cleanMessage(message), team.map(fromMember)]));
  const text = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
  return `${site}/${MARK}${text.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`;
}

export const isInvite = (hash) => hash.startsWith(MARK);

/** What a link says before its team is checked: { pool, style, message, members }, or null if it can't be read. */
export function readInvite(hash) {
  if (!isInvite(hash) || hash.length > MAX_LENGTH) return null;
  const code = hash.slice(MARK.length);
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null;
  let content;
  try {
    const bytes = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
    content = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
  if (!Array.isArray(content)) return null;
  const [version, pool, style, message, members] = content;
  if (version !== VERSION || !POOLS.some(({ id }) => id === pool) || !STYLES.some(({ id }) => id === style)) return null;
  if (!Array.isArray(members) || members.length > TEAM_SIZE.max) return null;
  return { pool, style, message: cleanMessage(message), members: members.map(toMember) };
}

/** The invitation with a team that can be played against, or null. */
export function openInvite(data, { members, ...rest }) {
  const team = cleanTeam(data, members);
  return team.length === members.length && team.length >= styleOf(rest.style).min ? { ...rest, team } : null;
}

/** One line to send back. */
export function describeReply({ message, tries = 1 }, { winner, turn, left }) {
  const outcome = { player: `${turn}ターンで勝った（残り${left}匹）`, opponent: `${turn}ターンで負けた`, draw: `${turn}ターンで引き分けた` }[winner];
  return `挑戦状${message ? `「${message}」` : ''}の結果：${tries > 1 ? `${tries}回目の挑戦、` : ''}${outcome}`;
}
