import type { GameData } from '@/data';
import { execute } from './commands';
import { consume, planTasks, updateHealth } from './crew';
import { supplyDays } from './estimates';
import { checkEvents, checkWarnings } from './events';
import { march } from './movement';
import { finish } from './outcome';
import { addLog, alive, atBase, average, cooldown, dayOf, tickOfDay } from './state';
import type { Command, CommandResult, GameState } from './types';
import { stepWeather } from './weather';

/**
 * Jeden tick (10 herných minút). Poradie systémov je súčasťou pravidiel hry:
 * počasie → úlohy → pohyb → spotreba → zdravie → udalosti → míľniky.
 * Kým čaká kritická udalosť alebo je po hre, tick neurobí nič.
 * Vráti true, ak sa stalo niečo významné a čas sa má zastaviť.
 */
function step(state: GameState, data: GameData): boolean {
  if (state.pending || state.result) return true;
  const logged = state.log.length;
  state.tick++;

  stepWeather(state, data);
  const km = planTasks(state, data) ? march(state, data) : 0;
  const { stove } = consume(state, data);
  updateHealth(state, data, stove);
  if (alive(state).length > 0) checkEvents(state, data, km);
  if (state.pending) {
    const { id, memberId = '' } = state.pending;
    addLog(state, 'warning', 'event', { event: id, member: memberId }, true);
  }
  checkMilestones(state, data);
  return state.log.slice(logged).some((entry) => entry.important);
}

function checkMilestones(state: GameState, data: GameData): void {
  if (alive(state).length === 0) return finish(state);
  if (state.stats.poleTick !== null && atBase(state)) return finish(state);
  checkWarnings(state, data, supplyDays(state, data, state.sled.store));
  if (
    dayOf(data, state.tick) >= data.balance.time.seasonWarningDay &&
    cooldown(state, 'season_late', Number.MAX_SAFE_INTEGER)
  )
    addLog(state, 'warning', 'season_late', {}, true);

  if (tickOfDay(data, state.tick) === data.balance.time.summaryTick) {
    const { today } = state;
    const round = (value: number) => Number(value.toFixed(1));
    addLog(state, 'summary', 'day_summary', {
      km: round(today.km),
      food: round(today.food),
      fuel: round(today.fuel),
      feed: round(today.feed),
      health: Math.round(average(alive(state), 'health')),
      temperature: Math.round(state.weather.temperature),
    });
    state.today = { km: 0, food: 0, fuel: 0, feed: 0 };
  }
}

export interface Engine {
  readonly state: Readonly<GameState>;
  execute(command: Command): CommandResult;
  tick(): boolean;
  serialize(): GameState;
}

export function createEngine(data: GameData, initial: GameState): Engine {
  const state = structuredClone(initial);
  return {
    state,
    execute: (command) => execute(state, data, command),
    tick: () => step(state, data),
    serialize: () => structuredClone(state),
  };
}
