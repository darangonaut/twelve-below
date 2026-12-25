import { addLog, alive } from './state';
import type { GameState, Outcome } from './types';

/** Ukončí výpravu a vyhodnotí ju podľa toho, kto sa vrátil a či bola na póle. */
export function finish(state: GameState): void {
  const survivors = alive(state).length;
  const outcome: Outcome =
    survivors === 0
      ? 'defeat'
      : survivors < state.crew.length
        ? 'incomplete'
        : state.stats.poleTick !== null
          ? 'full'
          : 'partial';
  state.result = { outcome, tick: state.tick };
  state.pending = null;
  state.plan.order = 'camp';
  addLog(state, 'milestone', 'finished', { outcome }, true);
}
