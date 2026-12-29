// Turns the events of a turn into what the arena shows for each of them.
// Nothing here touches the page, so it can be tested in plain Node.js.

const other = (side) => (side === 'player' ? 'opponent' : 'player');
// Another action begins here; what came before belongs to the last move.
const NEXT_ACTION = new Set(['move', 'turn', 'switch', 'mega', 'tera', 'cant']);

/** Which Pokémon an event is about. In a double battle there are two on each side. */
const whereOf = ({ side, position = 0 }) => `${side}${position}`;

/** Lets the HP fall before the remark on how well it hit, as players are used to. */
export function arrange(events) {
  const result = [];
  let remarks = [];
  const flush = () => { result.push(...remarks); remarks = []; };
  for (const event of events) {
    const remark = event.type === 'critical' || (event.type === 'effectiveness' && event.effectiveness > 0);
    if (remark) {
      if (remarks.length && whereOf(remarks[0]) !== whereOf(event)) flush();
      remarks.push(event);
    } else if (event.type === 'damage' && remarks.length && whereOf(event) === whereOf(remarks[0]) && !event.indirect) {
      // The remark is shown with the HP that is left, not with what was there before.
      const impact = { ...event, critical: remarks.some(({ type }) => type === 'critical'), effectiveness: remarks.find(({ type }) => type === 'effectiveness')?.effectiveness ?? 1 };
      result.push(impact, ...remarks.map((entry) => ({ ...entry, state: event.state })));
      remarks = [];
    } else {
      flush();
      result.push(event);
    }
  }
  flush();
  return result;
}

/** What became of a move: who it was for, and whether it got through. */
function outcome(events, index, side) {
  const foe = other(side);
  let target = null;
  for (const event of events.slice(index + 1)) {
    if (NEXT_ACTION.has(event.type)) break;
    if (event.side === foe) {
      if (event.type === 'damage' && !event.indirect) return { target: foe, lands: true };
      if (event.type === 'guard') return { target: foe, lands: false, guarded: true };
      if (event.type === 'effectiveness' && event.effectiveness === 0) return { target: foe, lands: false };
      if (['status', 'stat', 'effect', 'field'].includes(event.type)) return { target: foe, lands: true };
    }
    if (event.type === 'miss' || event.type === 'fail') return { target: foe, lands: false };
    if (event.side === side && ['stat', 'heal', 'effect', 'status', 'field'].includes(event.type)) target ??= side;
  }
  return { target: target ?? null, lands: true };
}

/** How big a hit looks, from 1 to 3. */
export function strengthOf({ power = 0, critical = false, effectiveness = 1, share = 0 }) {
  const size = 1 + (power >= 100 ? 0.4 : power >= 75 ? 0.2 : 0) + (critical ? 0.5 : 0) +
    (effectiveness >= 4 ? 0.8 : effectiveness >= 2 ? 0.5 : effectiveness < 1 ? -0.3 : 0) + Math.min(0.5, share * 0.6);
  return Math.max(0.7, Math.min(3, size));
}

/** The same in a double battle, where the event itself says who a move is for. */
function outcomeOfPair(events, index, { side, position, targets }) {
  const others = targets.filter((target) => target.side !== side || target.position !== position);
  if (others.length === 0) return { targets: [{ side, position }], lands: true };
  const isTarget = (event) => others.some((target) => target.side === event.side && target.position === event.position);
  let guarded = false;
  let missed = false;
  for (const event of events.slice(index + 1)) {
    if (NEXT_ACTION.has(event.type)) break;
    if (event.type === 'fail') return { targets: others, lands: false };
    if (!isTarget(event)) continue;
    if (event.type === 'guard') guarded = true;
    else if ((event.type === 'damage' && !event.indirect) || ['status', 'stat', 'effect', 'heal'].includes(event.type)) return { targets: others, lands: true };
    else if (event.type === 'miss' || (event.type === 'effectiveness' && event.effectiveness === 0)) missed = true;
  }
  // It may have missed one of them and hit the other, so this is known only at the end.
  return { targets: others, lands: !guarded && !missed, guarded };
}

/** What to draw for an event and how long to stay on it, in milliseconds. */
export function cueFor(events, index, moveInfo) {
  const { position } = events[index];
  const cue = makeCue(events, index, moveInfo);
  return position === undefined ? cue : { ...cue, position };
}

function makeCue(events, index, moveInfo) {
  const event = events[index];
  const { type, side } = event;
  if (type === 'turn') return { kind: null, time: 60 };
  // Weather, or Haze, which resets both sides at once.
  if (!side) return { kind: null, side: null, time: 460 };
  if (type === 'move') {
    const move = moveInfo(event.move);
    const kind = move.category === 'status' ? 'status' : move.category;
    const big = move.power >= 110;
    if (event.targets) {
      const { targets, lands, guarded = false } = outcomeOfPair(events, index, event);
      // An attack without anyone to hit still goes towards the other side.
      const shown = kind !== 'status' && targets[0].side === side && targets[0].position === event.position ? [{ side: other(side), position: 0 }] : targets;
      return { kind, side, element: move.type, power: move.power, lands, guarded, big, target: shown[0].side, targets: shown, time: kind === 'status' ? 760 : big ? 1300 : 1020 };
    }
    const { target, lands, guarded = false } = outcome(events, index, side);
    return {
      kind, side, element: move.type, power: move.power, lands, guarded, big,
      target: kind === 'status' ? target ?? side : other(side),
      time: kind === 'status' ? 760 : big ? 1300 : 1020,
    };
  }
  if (type === 'damage') {
    const shown = event.state?.[side];
    const member = shown?.team?.[shown.actives?.[event.position ?? 0] ?? shown.active];
    const share = event.amount / (side === 'player' ? member?.maxHp || 150 : 100);
    if (event.indirect) return { kind: 'hurt', side, share, amount: event.amount, time: 460 };
    const last = events.slice(0, index).findLast((entry) => entry.type === 'move');
    const move = last ? moveInfo(last.move) : null;
    const { critical = false, effectiveness = 1 } = event;
    return {
      kind: 'hit', side, element: move?.type ?? 'normal', critical, effectiveness, share, amount: event.amount,
      strength: strengthOf({ power: move?.power, critical, effectiveness, share }), time: critical || effectiveness >= 2 ? 700 : 560,
    };
  }
  if (type === 'critical') return { kind: 'banner', side, tone: 'critical', text: '急所！', time: 520 };
  if (type === 'effectiveness') {
    if (event.effectiveness >= 2) return { kind: 'banner', side, tone: 'great', text: event.effectiveness >= 4 ? '超ばつぐん！' : 'ばつぐん！', time: 560 };
    return { kind: null, side, time: 460 };
  }
  if (type === 'faint') return { kind: 'faint', side, time: 1000 };
  if (type === 'mega') return { kind: 'mega', side, time: 1700 };
  if (type === 'tera') return { kind: 'tera', side, element: event.tera, time: 1700 };
  if (type === 'switch') return { kind: 'switch', side, time: 700 };
  if (type === 'heal') return { kind: 'heal', side, amount: event.amount, time: 560 };
  if (type === 'stat') return { kind: event.stages < 0 ? 'lower' : 'raise', side, time: 520 };
  if (type === 'status' && event.status) return { kind: 'ailment', side, status: event.status, time: 620 };
  if (type === 'guard') return { kind: 'guard', side, time: 560 };
  if (type === 'form') return { kind: 'form', side, time: 620 };
  return { kind: null, side, time: 460 };
}
