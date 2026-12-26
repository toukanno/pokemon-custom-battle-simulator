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

    for (const action of actions) {
      if (this.isOver) break;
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
      this.executeMove(player, opponent, action.moveId);
    }
  }

  executeMove(player, opponent, moveId) {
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
      const result = calculateDamage(attacker, defender, move, { random: this.random });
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
    pokemon.takeDamage(dealt);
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
    previous.resetStatModifiers();
    previous.volatileStatus.clear();
    previous.toxicCounter = 0;

    player.active = pokemon;
    player.protectStreak = 0;
    const message = previous.isAlive
      ? `${previous.name} was withdrawn! Go, ${pokemon.name}!`
      : `Go, ${pokemon.name}!`;
    this.addLog(message, { type: 'switch', side: this.getPlayerKey(player), previous: previous.name });

    // Apply entry hazards
    this.applyEntryHazards(player);
    return true;
  }

  applyEntryHazards(player) {
    const pokemon = player.active;
    const side = this.getPlayerKey(player);

    if (player.hazards.stealthRock) {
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
      } else {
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
    for (const player of [this.player1, this.player2]) {
      const pokemon = player.active;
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

    // Weather turns
    if (this.weather) {
      this.weatherTurns--;
      if (this.weatherTurns <= 0) {
        this.addLog(`The ${this.weather} subsided.`);
        this.weather = null;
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
      this.finish('draw', 'The battle ended in a draw!');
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
      team: player.team.map((pokemon) => ({
        name: pokemon.name,
        speciesId: pokemon.speciesId,
        level: pokemon.level,
        types: pokemon.types,
        currentHp: pokemon.currentHp,
        stats: { hp: pokemon.stats.hp },
        status: pokemon.status,
        isAlive: pokemon.isAlive,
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
      isOver: this.isOver,
      winner: this.winner,
    };
  }
}

module.exports = { Battle };
