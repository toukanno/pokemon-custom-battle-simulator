const { calculateDamage, calculateConfusionDamage } = require('./damage');
const { getEffectiveness, getEffectivenessMessage } = require('./types');
const { MOVE_CATEGORIES, getMoveById } = require('./moves');

class Battle {
  constructor(player1Team, player2Team, options = {}) {
    this.player1 = {
      team: player1Team,
      active: player1Team[0],
      hazards: {},
      protectStreak: 0,
    };
    this.player2 = {
      team: player2Team,
      active: player2Team[0],
      hazards: {},
      protectStreak: 0,
    };
    this.turn = 0;
    this.log = [];
    this.events = [];
    this.recordEvents = options.recordEvents ?? true;
    this.weather = null;
    this.weatherTurns = 0;
    this.terrain = null;
    this.terrainTurns = 0;
    this.isOver = false;
    this.winner = null;
    this.options = options;
    this.random = options.random || (() => Math.random());
    this.faintedPokemon = new Set();
    this.pendingActions = new Map();
    this.lastFaintedPlayer = null;
    for (const player of this.bySpeed()) this.applyEntryAbility(player);
  }

  // Faster side first. A tie keeps player1 first unless a coin flip is requested.
  bySpeed(flipTies = false) {
    const [a, b] = [this.player1, this.player2].map(player => player.active.getEffectiveStat('speed'));
    const player1First = a === b ? !flipTies || this.random() < 0.5 : a > b;
    return player1First ? [this.player1, this.player2] : [this.player2, this.player1];
  }

  canTerastallize(player) {
    return Boolean(player.active.isAlive && player.active.teraType && !player.active.terastallized && !player.teraUsed);
  }

  terastallize(player) {
    if (!this.canTerastallize(player)) return;
    player.teraUsed = true;
    player.active.terastallize();
    this.addLog(`${player.active.name} terastallized into the ${player.active.teraType} type!`, {
      type: 'tera', side: this.getPlayerKey(player), teraType: player.active.teraType,
    });
  }

  applyEntryAbility(player) {
    const weather = player.active.isAlive && player.active.ability?.entryWeather;
    if (weather && this.weather !== weather) this.setWeather(weather);
  }

  addLog(message, event = {}) {
    this.log.push(message);
    if (this.recordEvents) {
      this.events.push({ type: 'notice', ...event, message, state: this.getBattleState() });
    }
  }

  getPlayerKey(player) {
    return player === this.player1 ? 'player1' : 'player2';
  }

  getOpponent(player) {
    return player === this.player1 ? this.player2 : this.player1;
  }

  executeTurn(player1Action, player2Action) {
    if (this.isOver) return;
    this.events = [];
    this.turn++;
    this.addLog(`--- Turn ${this.turn} ---`, { type: 'turn' });

    const actions = this.determineOrder(player1Action, player2Action);

    this.pendingActions = new Map(actions.map(({ player, action }) => [player, action]));
    let teraResolved = false;
    for (const action of actions) {
      if (this.isOver) break;
      if (action.action.type === 'move' && !teraResolved) {
        teraResolved = true;
        for (const entry of actions) {
          if (entry.action.type === 'move' && entry.action.tera) this.terastallize(entry.player);
        }
      }
      this.pendingActions.delete(action.player);
      this.executeAction(action.player, action.action);
      this.checkFainted();
      this.checkWinCondition();
    }

    if (this.isOver) return;

    this.applyEndOfTurnEffects();
    this.checkFainted();
    this.checkWinCondition();
  }

  determineOrder(p1Action, p2Action) {
    const actions = [
      { player: this.player1, action: p1Action },
      { player: this.player2, action: p2Action },
    ];

    // Switches always go first
    if (p1Action.type === 'switch' && p2Action.type !== 'switch') {
      return actions;
    }
    if (p2Action.type === 'switch' && p1Action.type !== 'switch') {
      return [actions[1], actions[0]];
    }

    // Compare priority for moves
    if (p1Action.type === 'move' && p2Action.type === 'move') {
      const move1 = getMoveById(p1Action.moveId);
      const move2 = getMoveById(p2Action.moveId);
      if (move1 && move2 && move1.priority !== move2.priority) {
        return move1.priority > move2.priority ? actions : [actions[1], actions[0]];
      }
    }

    // Speed check
    const speed1 = this.player1.active.getEffectiveStat('speed');
    const speed2 = this.player2.active.getEffectiveStat('speed');

    if (speed1 !== speed2) {
      return speed1 > speed2 ? actions : [actions[1], actions[0]];
    }

    // Speed tie - random
    return this.random() < 0.5 ? actions : [actions[1], actions[0]];
  }

  executeAction(player, action) {
    const opponent = this.getOpponent(player);

    if (action.type === 'switch') {
      this.switchPokemon(player, action.pokemonIndex);
    } else if (action.type === 'move' && player.active.isAlive && opponent.active.isAlive) {
      this.executeMove(player, opponent, action.moveId, action);
    }
  }

  executeMove(player, opponent, moveId, action = {}) {
    const attacker = player.active;
    const defender = opponent.active;
    const move = getMoveById(moveId);
    const side = this.getPlayerKey(player);
    const target = this.getPlayerKey(opponent);
    const moveEvent = { side, target, moveId };

    if (!move || !attacker.getAvailableMoves().includes(moveId)) {
      this.addLog(`${attacker.name} cannot use that move!`, { ...moveEvent, reason: 'unavailableMove' });
      return;
    }

    attacker.moveActions++;
    const moveCheck = attacker.canMove(this.random);
    if (!moveCheck.able) {
      player.protectStreak = 0;
      const messages = {
        paralysis: `${attacker.name} is paralyzed! It can't move!`,
        freeze: `${attacker.name} is frozen solid!`,
        sleep: `${attacker.name} is fast asleep!`,
        confusion: `${attacker.name} hurt itself in confusion!`,
        flinch: `${attacker.name} flinched and couldn't move!`,
      };
      this.addLog(messages[moveCheck.reason], { side, reason: moveCheck.reason });
      if (moveCheck.reason === 'confusion') {
        this.applyDamage(player, calculateConfusionDamage(attacker), { side, reason: 'confusion' });
      }
      return;
    }

    if (moveId !== 'struggle') attacker.movePp.set(moveId, attacker.movePp.get(moveId) - 1);
    if (moveId !== 'struggle' && attacker.item?.locksMove) attacker.lockedMove = moveId;
    this.addLog(`${attacker.name} used ${move.name}!`, { ...moveEvent, type: 'move' });

    const isProtectMove = move.effects.some(effect => effect.type === 'protect');
    if (isProtectMove) {
      const protectSuccessChance = player.protectStreak === 0 ? 1 : Math.pow(1 / 3, player.protectStreak);
      if (this.random() > protectSuccessChance) {
        player.protectStreak = 0;
        this.addLog(`${attacker.name}'s Protect failed!`, { ...moveEvent, reason: 'protectFailed' });
        return;
      }
      player.protectStreak++;
    } else {
      player.protectStreak = 0;
    }

    const pending = getMoveById(this.pendingActions.get(opponent)?.moveId);
    if ((move.firstTurnOnly && attacker.moveActions > 1) ||
        (move.requiresAttackingTarget && (!pending || pending.category === MOVE_CATEGORIES.STATUS))) {
      this.addLog(`${attacker.name}'s ${move.name} failed!`, { ...moveEvent, reason: 'moveFailed' });
      return;
    }

    // The user faints first, even if the move then misses, is blocked or has no effect.
    if (move.selfFaint) {
      this.applyDamage(player, attacker.currentHp, { side, reason: 'selfFaint' }, `${attacker.name} gave everything it had!`);
    }

    // Accuracy check
    if (move.accuracy !== null) {
      const accuracyMultiplier = attacker.getEffectiveStat('accuracy');
      const evasionMultiplier = defender.getEffectiveStat('evasion');
      const hitChance = (move.accuracy / 100) * accuracyMultiplier * evasionMultiplier;
      if (this.random() >= hitChance) {
        this.addLog(`${attacker.name}'s attack missed!`, { ...moveEvent, type: 'miss' });
        return;
      }
    }

    // Handle protect
    const targetsDefender = move.category !== MOVE_CATEGORIES.STATUS ||
      move.effects.some(effect => effect.target === 'opponent' && effect.type !== 'hazard');
    if (targetsDefender && defender.volatileStatus.has('protect')) {
      this.addLog(`${defender.name} protected itself!`, { ...moveEvent, type: 'protect', side: target });
      if (moveId === 'struggle') this.applyMoveEffects(attacker, defender, move, player, opponent);
      return;
    }

    if (move.category !== MOVE_CATEGORIES.STATUS) {
      const result = calculateDamage(attacker, defender, move, { random: this.random, weather: this.weather });
      if (result.damage > 0) this.applyDamage(opponent, result.damage, moveEvent);
      if (result.isCrit) this.addLog('A critical hit!', { ...moveEvent, type: 'critical' });
      const effMsg = getEffectivenessMessage(result.effectiveness);
      if (effMsg) {
        this.addLog(effMsg, { ...moveEvent, type: 'effectiveness', effectiveness: result.effectiveness });
      }
      if (result.effectiveness === 0) return;
    }

    // Apply move effects
    this.applyMoveEffects(attacker, defender, move, player, opponent);

    if (move.contact && defender.ability?.contactDamage && attacker.isAlive) {
      this.applyDamage(player, Math.max(1, Math.floor(attacker.stats.hp * defender.ability.contactDamage)),
        { side, reason: 'roughSkin' }, `${attacker.name} was hurt by ${defender.name}'s ${defender.ability.name}!`);
    }

    if (move.selfSwitch && attacker.isAlive && opponent.team.some(pokemon => pokemon.isAlive)) {
      const usable = index => player.team[index]?.isAlive && player.team[index] !== attacker;
      const index = usable(action.switchTo) ? action.switchTo : player.team.findIndex((_, i) => usable(i));
      if (index >= 0) this.switchPokemon(player, index);
    }
  }

  applyMoveEffects(attacker, defender, move, player, opponent) {
    const side = this.getPlayerKey(player);
    for (const effect of move.effects) {
      if (effect.chance !== undefined && effect.chance < 100 && this.random() * 100 >= effect.chance) continue;

      const target = effect.target === 'self' ? attacker : defender;
      const targetKey = this.getPlayerKey(effect.target === 'self' ? player : opponent);
      const event = { side, target: targetKey };

      switch (effect.type) {
        case 'status':
          if (target.isAlive && target.setStatus(effect.status)) {
            this.addLog(`${target.name} was ${this.getStatusMessage(effect.status)}!`, {
              ...event, type: 'status', status: effect.status,
            });
          } else if (move.category === MOVE_CATEGORIES.STATUS) {
            this.addLog(`The move had no effect on ${target.name}!`, {
              ...event, type: 'effectiveness', effectiveness: 0,
            });
          }
          break;
        case 'stat':
          if (target.isAlive) {
            this.addLog(target.modifyStat(effect.stat, effect.stages), {
              ...event, type: 'stat', stat: effect.stat, stages: effect.stages,
            });
          }
          break;
        case 'heal': {
          const healed = attacker.heal(Math.floor(attacker.stats.hp * effect.amount));
          if (healed > 0) {
            this.addLog(`${attacker.name} restored ${healed} HP!`, { ...event, type: 'heal', amount: healed });
          } else {
            this.addLog(`${attacker.name}'s HP is already full!`, { ...event, reason: 'fullHp' });
          }
          break;
        }
        case 'flinch':
          // Flinching only matters to a target that has not acted yet.
          if (target.isAlive && this.pendingActions.has(opponent)) target.volatileStatus.add('flinch');
          break;
        case 'recoil':
          this.applyDamage(player, Math.max(1, Math.floor(attacker.stats.hp * effect.amount)), {
            side, reason: 'recoil',
          });
          break;
        case 'protect':
          attacker.volatileStatus.add('protect');
          this.addLog(`${attacker.name} is protecting itself!`, { ...event, type: 'protect' });
          break;
        case 'hazard': {
          const targetSide = effect.target === 'opponent' ? opponent : player;
          if (!targetSide.hazards[effect.hazard]) {
            targetSide.hazards[effect.hazard] = 1;
            this.addLog(`${effect.hazard} was set on the opponent's side!`, {
              ...event, type: 'hazard', hazard: effect.hazard,
            });
          } else if (effect.hazard === 'toxicSpikes' && targetSide.hazards[effect.hazard] < 2) {
            targetSide.hazards[effect.hazard]++;
            this.addLog(`${effect.hazard} was added to the opponent's side!`, {
              ...event, type: 'hazard', hazard: effect.hazard,
            });
          } else {
            this.addLog(`${effect.hazard} is already in place!`, {
              ...event, type: 'hazard', hazard: effect.hazard, reason: 'alreadyInPlace',
            });
          }
          break;
        }
      }
    }
  }

  applyDamage(player, amount, event, message) {
    const pokemon = player.active;
    const dealt = Math.min(amount, pokemon.currentHp);
    const wasAlive = pokemon.isAlive;
    pokemon.takeDamage(dealt);
    if (wasAlive && !pokemon.isAlive) this.lastFaintedPlayer = player;
    this.addLog(message || `${pokemon.name} took ${dealt} damage!`, {
      ...event, type: 'damage', amount: dealt, target: this.getPlayerKey(player),
    });
  }

  getStatusMessage(status) {
    const messages = {
      burn: 'burned',
      paralysis: 'paralyzed',
      freeze: 'frozen',
      poison: 'poisoned',
      toxic: 'badly poisoned',
      sleep: 'put to sleep',
    };
    return messages[status] || status;
  }

  switchPokemon(player, index) {
    const pokemon = player.team[index];
    if (!pokemon || !pokemon.isAlive || pokemon === player.active) {
      this.addLog('Cannot switch to that Pokemon!');
      return false;
    }

    const previous = player.active;
    previous.leaveField();

    player.active = pokemon;
    player.protectStreak = 0;
    const message = previous.isAlive
      ? `${previous.name} was withdrawn! Go, ${pokemon.name}!`
      : `Go, ${pokemon.name}!`;
    this.addLog(message, { type: 'switch', side: this.getPlayerKey(player), previous: previous.name });

    // Apply entry hazards
    this.applyEntryHazards(player);
    this.applyEntryAbility(player);
    return true;
  }

  applyEntryHazards(player) {
    const pokemon = player.active;
    const side = this.getPlayerKey(player);

    const ignoresHazards = Boolean(pokemon.item?.ignoresHazards);

    if (player.hazards.stealthRock && !ignoresHazards) {
      const effectiveness = getEffectiveness('rock', pokemon.types);
      const damage = Math.max(1, Math.floor(pokemon.stats.hp * effectiveness * 0.125));
      this.applyDamage(player, damage, { side, reason: 'stealthRock' }, `${pokemon.name} was hurt by Stealth Rock!`);
    }

    if (pokemon.isAlive && player.hazards.toxicSpikes && !pokemon.types.includes('flying')) {
      if (pokemon.types.includes('poison')) {
        player.hazards.toxicSpikes = 0;
        this.addLog(`${pokemon.name} absorbed the Toxic Spikes!`, {
          type: 'hazard', side, target: side, hazard: 'toxicSpikes', reason: 'absorbed',
        });
      } else if (!ignoresHazards) {
        const status = player.hazards.toxicSpikes >= 2 ? 'toxic' : 'poison';
        if (pokemon.setStatus(status)) {
          this.addLog(`${pokemon.name} was ${this.getStatusMessage(status)} by Toxic Spikes!`, {
            type: 'status', side, target: side, status, reason: 'toxicSpikes',
          });
        }
      }
    }
  }

  applyEndOfTurnEffects() {
    // Weather counts down before it hurts, so a five-turn sandstorm deals damage four times.
    if (this.weather) {
      this.weatherTurns--;
      if (this.weatherTurns <= 0) {
        this.addLog(`The ${this.weather} subsided.`);
        this.weather = null;
      }
    }

    const order = this.bySpeed(true);
    if (this.weather === 'sandstorm') {
      for (const player of order) {
        const pokemon = player.active;
        if (!pokemon.isAlive || pokemon.types.some(type => ['rock', 'ground', 'steel'].includes(type))) continue;
        this.applyDamage(player, Math.max(1, Math.floor(pokemon.stats.hp / 16)),
          { side: this.getPlayerKey(player), reason: 'sandstorm' }, `${pokemon.name} was buffeted by the sandstorm!`);
      }
    }

    for (const player of order) {
      const pokemon = player.active;
      pokemon.volatileStatus.delete('flinch');
      if (!pokemon.isAlive) continue;
      const side = this.getPlayerKey(player);

      // Remove protect at end of turn
      pokemon.volatileStatus.delete('protect');

      // Status damage
      if (pokemon.status === 'burn') {
        const damage = Math.max(1, Math.floor(pokemon.stats.hp / 16));
        this.applyDamage(player, damage, { side, reason: 'burn' }, `${pokemon.name} was hurt by its burn!`);
      }

      if (pokemon.status === 'poison') {
        const damage = Math.max(1, Math.floor(pokemon.stats.hp / 8));
        this.applyDamage(player, damage, { side, reason: 'poison' }, `${pokemon.name} was hurt by poison!`);
      }

      if (pokemon.status === 'toxic') {
        if (!pokemon.toxicCounter) pokemon.toxicCounter = 1;
        const damage = Math.max(1, Math.floor(pokemon.stats.hp * pokemon.toxicCounter / 16));
        pokemon.toxicCounter++;
        this.applyDamage(player, damage, { side, reason: 'toxic' }, `${pokemon.name} was hurt by poison!`);
      }
    }
  }

  checkFainted() {
    for (const player of [this.player1, this.player2]) {
      if (!player.active.isAlive && !this.faintedPokemon.has(player.active)) {
        this.faintedPokemon.add(player.active);
        this.addLog(`${player.active.name} fainted!`, { type: 'faint', side: this.getPlayerKey(player) });
      }
    }
  }

  checkWinCondition() {
    if (this.isOver) return;
    const p1AllFainted = this.player1.team.every(p => !p.isAlive);
    const p2AllFainted = this.player2.team.every(p => !p.isAlive);

    if (p1AllFainted && p2AllFainted) {
      // Since Gen 5 the side whose last Pokemon fainted later wins: Explosion loses, recoil wins.
      const winner = this.lastFaintedPlayer ? this.getPlayerKey(this.lastFaintedPlayer) : 'draw';
      const messages = { player1: 'Player 1 wins!', player2: 'Player 2 wins!', draw: 'The battle ended in a draw!' };
      this.finish(winner, messages[winner]);
    } else if (p1AllFainted) {
      this.finish('player2', 'Player 2 wins!');
    } else if (p2AllFainted) {
      this.finish('player1', 'Player 1 wins!');
    }
  }

  finish(winner, message, reason = 'knockout') {
    if (this.isOver) return;
    this.isOver = true;
    this.winner = winner;
    this.addLog(message, { type: 'result', winner, reason });
  }

  needsSwitch(player) {
    return !this.isOver && !player.active.isAlive && player.team.some(pokemon => pokemon.isAlive);
  }

  setWeather(weather, turns = 5) {
    this.weather = weather;
    this.weatherTurns = turns;
    this.addLog(`The weather changed to ${weather}!`);
  }

  getBattleState() {
    const describeTeam = (player) => ({
      activePokemonIndex: player.team.indexOf(player.active),
      needsSwitch: this.needsSwitch(player),
      hazards: { ...player.hazards },
      canTerastallize: this.canTerastallize(player),
      team: player.team.map((pokemon) => ({
        name: pokemon.name,
        speciesId: pokemon.speciesId,
        level: pokemon.level,
        types: pokemon.types,
        currentHp: pokemon.currentHp,
        stats: { hp: pokemon.stats.hp },
        status: pokemon.status,
        isAlive: pokemon.isAlive,
        itemId: pokemon.itemId,
        abilityId: pokemon.abilityId,
        teraType: pokemon.teraType,
        terastallized: pokemon.terastallized,
        lockedMove: pokemon.lockedMove,
        moves: [...pokemon.moves, ...(pokemon.getAvailableMoves()[0] === 'struggle' ? ['struggle'] : [])]
          .map(id => ({ id, pp: pokemon.movePp.get(id) ?? null, maxPp: getMoveById(id)?.pp ?? null })),
      })),
    });

    return {
      turn: this.turn,
      player1: {
        ...describeTeam(this.player1),
        active: this.player1.active.name,
        hp: this.player1.active.currentHp,
        maxHp: this.player1.active.stats.hp,
        status: this.player1.active.status,
        teamAlive: this.player1.team.filter(p => p.isAlive).length,
      },
      player2: {
        ...describeTeam(this.player2),
        active: this.player2.active.name,
        hp: this.player2.active.currentHp,
        maxHp: this.player2.active.stats.hp,
        status: this.player2.active.status,
        teamAlive: this.player2.team.filter(p => p.isAlive).length,
      },
      weather: this.weather,
      weatherTurns: this.weather ? this.weatherTurns : 0,
      isOver: this.isOver,
      winner: this.winner,
    };
  }
}

module.exports = { Battle };
