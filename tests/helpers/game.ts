import { gameData } from '@/data';
import { createEngine, createExpedition, type Engine, type GameState } from '@/engine';
import { REFERENCE_SETUP } from './bot';

export const newState = (seed = 7): GameState =>
  createExpedition(gameData, { ...REFERENCE_SETUP, seed });

/** Výprava s hotovou základňou a naloženými saňami na pochode k pólu. */
export function marching(seed = 7, change: (state: GameState) => void = () => {}): Engine {
  const state = newState(seed);
  state.base.progress = 100;
  state.sled.store = { food: 300, fuel: 60, feed: 450, parts: 20, materials: 40 };
  change(state);
  const engine = createEngine(gameData, state);
  engine.execute({ type: 'SET_ROUTE', waypoints: [state.world.pole] });
  engine.execute({ type: 'SET_ORDER', order: 'march' });
  return engine;
}

export function run(engine: Engine, ticks: number) {
  for (let i = 0; i < ticks; i++) engine.tick();
}
