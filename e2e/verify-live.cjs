'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

const production = 'https://pokemon-custom-battle-simulator.vercel.app';
const profiles = [
  { name: 'desktop', width: 1440, height: 900, touch: false },
  { name: 'mobile', width: 390, height: 844, touch: true },
];
const winnerText = { player1: '勝利！', player2: '敗北…', draw: '引き分け' };

function active(trainer) {
  return trainer.team[trainer.activePokemonIndex];
}

async function play(browser, { name, width, height, touch }, base) {
  name = (base === production ? 'VERCEL-' : 'BUILD-') + name;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: touch ? 2 : 1,
    isMobile: touch,
    hasTouch: touch,
    locale: 'ja-JP',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const pageErrors = [];
  const iconErrors = new Set();
  const checked = new Set();
  const chosen = [];
  const enter = (button) => touch ? button.tap() : button.click();
  const button = (label) => page.getByRole('button', { name: label, exact: true });

  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.origin === base && response.status() >= 400) {
      pageErrors.push(response.status() + ' ' + url.pathname);
    }
  });
  async function action(element, endpoint) {
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url() === base + '/api/battle/' + endpoint && r.request().method() === 'POST'),
      enter(element),
    ]);
    assert.equal(response.status(), 200, endpoint + ' request failed');
    return response.json();
  }
  async function checkWidth() {
    const actual = await page.evaluate(() => ({
      width: window.innerWidth,
      contentWidth: document.documentElement.scrollWidth,
    }));
    assert.equal(actual.width, width, name + ' viewport mismatch');
    assert.ok(actual.contentWidth <= width + 1, name + ' page overflows: ' + actual.contentWidth);
  }
  async function verifyBoard(state, selections) {
    const next = state.winner ? button('対戦結果を見る')
      : state.player1.needsSwitch ? page.locator('.arena-roster button:enabled').first()
        : button('たたかう');
    await next.waitFor({ state: 'visible' });
    await checkWidth();
    assert.equal(await page.locator('.arena-error').count(), 0);
    for (const [side, trainer] of [['player', state.player1], ['opponent', state.player2]]) {
      const panel = page.locator('.arena-combatant.' + side);
      const current = active(trainer);
      const hp = panel.getByRole('progressbar');
      assert.equal(Number(await hp.getAttribute('aria-valuenow')), current.currentHp);
      assert.equal(Number(await hp.getAttribute('aria-valuemax')), current.stats.hp);
      if (!current.isAlive) continue;
      const title = (await panel.locator('.arena-hud-title strong').innerText()).trim();
      const expected = selections.get(title);
      const image = panel.locator('.arena-figure img');
      const icon = await image.evaluate(async (image) => {
        await image.decode().catch(() => {});
        return { src: image.getAttribute('src'), width: image.naturalWidth };
      });
      if (!expected || !icon.width || expected !== icon.src || icon.src.includes('battle-mark.svg')) {
        iconErrors.add(title + ' ' + (expected || 'missing card') + ' -> ' + (icon.src || 'missing sprite'));
      } else {
        checked.add(title);
      }
    }
  }

  try {
    const [catalogResponse, documentResponse] = await Promise.all([
      page.waitForResponse(base + '/api/moves'),
      page.goto(base, { waitUntil: 'domcontentloaded' }),
    ]);
    assert.equal(documentResponse.status(), 200);
    const moves = (await catalogResponse.json()).moves;
    const quick = button('おまかせで対戦');
    await quick.waitFor();
    await checkWidth();
    const selections = new Map(await page.locator('.pokemon-card').evaluateAll((cards) =>
      cards.map((card) => [
        card.querySelector('.pokemon-name').textContent.trim(),
        card.querySelector('img')?.getAttribute('src'),
      ])));
    const bundle = await page.locator('script[type="module"][src]').first().getAttribute('src');
    console.log(name, JSON.stringify({ bundle, cards: selections.size, moves: Object.keys(moves).length, width, height, touch }));
    let battle = await action(quick, 'start');
    assert.equal(battle.battleState.player1.team.length, 3);
    assert.equal(battle.battleState.player2.team.length, 3);
    assert.equal(battle.battleState.turn, 0);
    await verifyBoard(battle.battleState, selections);

    while (!battle.battleState.winner && battle.revision < 80) {
      const previous = battle;
      const player = previous.battleState.player1;
      let control;
      if (player.needsSwitch) {
        control = page.locator('.arena-roster button:enabled').first();
        chosen.push('交代 ' + (await control.locator('span').first().innerText()));
      } else {
        await enter(button('たたかう'));
        const member = active(player);
        const moveList = page.locator('.arena-move');
        await moveList.first().waitFor();
        await checkWidth();
        const best = previous.intel.bestMoves.find((entry) => entry.estimatedDamage > 0);
        const index = best ? member.moves.findIndex((move) => move.id === best.moveId) : -1;
        control = index >= 0 ? moveList.nth(index) : page.locator('.arena-move:enabled').first();
        chosen.push(await control.locator('strong').innerText());
      }
      battle = await action(control, 'turn');
      assert.equal(battle.revision, previous.revision + 1);
      assert.equal(battle.battleState.turn, previous.battleState.turn + (player.needsSwitch ? 0 : 1));
      assert.ok(!battle.events.some((event) => event.reason === 'forfeit'));
      await verifyBoard(battle.battleState, selections);
    }
    const state = battle.battleState;
    assert.ok(state.winner, 'No natural result after 80 actions');
    const left = (team) => team.filter((member) => member.isAlive).length;
    const remaining = [left(state.player1.team), left(state.player2.team)];
    assert.ok(remaining.includes(0), 'Both teams still have Pokémon');
    await enter(button('対戦結果を見る'));
    await page.getByRole('heading', { name: winnerText[state.winner], exact: true }).waitFor();
    const displayed = (await page.locator('.result-stats strong').allTextContents()).map((s) => parseInt(s, 10));
    assert.deepEqual(displayed, [state.turn, ...remaining]);
    await checkWidth();
    console.log(name, JSON.stringify({
      winner: winnerText[state.winner], turns: state.turn, remaining, chosen,
      matchedIcons: [...checked], iconErrors: [...iconErrors], pageErrors,
    }));
    assert.deepEqual(pageErrors, []);
    if (base === production && !checked.size && [...iconErrors].every(message => message.includes(' -> /battle/'))) {
      console.warn(name, 'Legacy type art still deployed');
      return;
    }
    assert.deepEqual([...iconErrors], []);
    assert.ok(checked.size >= 2);
  } finally {
    await context.close();
  }
}

async function main() {
  const server = require('../server').createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  server.unref();
  const local = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const games = await Promise.allSettled([production, local].flatMap((base) => profiles.map((profile) => play(browser, profile, base))));
    for (const [index, result] of games.entries()) {
      if (result.status === 'rejected') {
        process.exitCode = 1;
        console.error(index < 2 ? 'VERCEL' : 'BUILD', profiles[index % 2].name, result.reason);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
