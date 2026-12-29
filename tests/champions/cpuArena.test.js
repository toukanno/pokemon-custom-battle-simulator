const { runArena, rainTeam, pairedSummary, timingSummary } = require('../../scripts/cpu-arena');
const { checkTeam } = require('../../src/champions/team');

test('rain fixture is legal and includes weather and rain attackers', () => {
  const team = rainTeam();
  expect(checkTeam(team).team).toEqual(team);
  expect(team.map((p) => p.species)).toContain('pelipper');
  expect(team.some((p) => p.ability === 'drizzle')).toBe(true);
  expect(team.some((p) => p.ability === 'swiftswim')).toBe(true);
  expect(rainTeam()).toEqual(team);
});

test('unfinished games are not draws and do not create a complete pair', () => {
  const result = runArena({ a: 'hard', b: 'normal', games: 3, maxSteps: 1, seed: 8 });
  expect(result.games).toBe(4);
  expect(result.unfinished).toBe(4);
  expect(result.draws).toBe(0);
  expect(result.paired).toEqual({ complete: 0, incomplete: 2, score: null, interval: null });
});

test('paired score handles draws and bounds, sample units are pairs', () => {
  const result = pairedSummary(Array(100).fill(0.75), 105);
  expect(result.complete).toBe(100);
  expect(result.incomplete).toBe(5);
  expect(result.score).toBe(0.75);
  expect(result.interval[0]).toBeLessThan(0.75);
  expect(result.interval[1]).toBeGreaterThan(0.75);
  expect(pairedSummary([0], 1).interval[0]).toBe(0);
  expect(pairedSummary([1], 1).interval[1]).toBe(1);
});

test('latency summary uses nearest-rank P95 and no fake zero for missing samples', () => {
  expect(timingSummary([])).toEqual({count: 0, medianMs: null, p95Ms: null});
  expect(timingSummary(Array.from({length: 20}, (_, n) => n + 1))).toEqual({count: 20, medianMs: 10, p95Ms: 19});
});

test('real engine rain arena runs seat-swapped matches and per-agent timings', () => {
  const result = runArena({ a: 'hard', b: 'normal', games: 4, teams: 'rain', seed: 8, latency: true });
  expect(result.winsA + result.winsB + result.draws + result.unfinished).toBe(4);
  expect(result.unfinished).toBe(0);
  expect(result.paired.complete).toBe(2);
  expect(result.rejected).toBe(0);
  for (const summary of Object.values(result.decisionMs)) {
    expect(summary.count).toBeGreaterThan(0);
    expect(summary.p95Ms).toBeGreaterThanOrEqual(summary.medianMs);
  }
});
