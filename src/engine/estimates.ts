import type { GameData } from '@/data';
import { baseSpeed, legRemaining, routeStart, setRoute } from './movement';
import { knownLegDifficulty, legKm, planRoute } from './pathfinding';
import { alive } from './state';
import type { CargoStore, GameState } from './types';
import { tileX, tileY } from './world';

export interface RouteEstimate {
  km: number;
  days: number;
  /** Relatívna neistota (0,2 = ±20 %); rastie s podielom nepoznaného územia. */
  margin: number;
  unknownShare: number;
  /** Očakávaný počet stretnutí s trhlinou. */
  crevasses: number;
  need: { food: number; fuel: number; feed: number };
}

/** Denná spotreba výpravy v kg. */
export function dailyUse(state: GameState, data: GameData) {
  const s = data.balance.survival;
  const people = alive(state).length;
  const food = people * (state.plan.rations === 'full' ? 1 : 0.7);
  return {
    food,
    fuel: food * s.fuelPerFoodKg + people * 2.9 * s.fuelPerWaterLitre + s.stoveFuelPerTick * 25,
    feed: state.sled.dogs * data.balance.dogs.feedPerDay,
  };
}

/** Na koľko dní vystačí daný sklad. Bez spotreby (žiadne psy) je to 999. */
export function supplyDays(state: GameState, data: GameData, store: CargoStore) {
  const use = dailyUse(state, data);
  const days = (have: number, need: number) => (need > 0 ? have / need : 999);
  return {
    food: days(store.food, use.food),
    fuel: days(store.fuel, use.fuel),
    feed: days(store.feed, use.feed),
  };
}

function estimatePath(
  state: GameState,
  data: GameData,
  start: number,
  path: number[],
  extraKm: number,
): RouteEstimate {
  const { balance } = data;
  const { world } = state;
  let km = extraKm;
  let effort = extraKm;
  let unknown = 0;
  let crevasses = 0;
  let from = start;
  const pace = balance.movement.pace[state.plan.pace];
  for (const to of path) {
    const diagonal =
      tileX(world, from) !== tileX(world, to) && tileY(world, from) !== tileY(world, to);
    const length = legKm(balance, diagonal);
    km += length;
    effort += length * knownLegDifficulty(world, balance, from, to);
    const risk = world.explored[to] ? world.risk[to]! : balance.pathfinding.unknownRisk;
    if (!world.explored[to]) unknown++;
    crevasses += length * balance.events.crevassePerKm * risk * pace.risk * 0.7;
    from = to;
  }
  const days = effort / (baseSpeed(state, data) * pace.typical * pace.hours);
  const unknownShare = path.length > 0 ? unknown / path.length : 0;
  const use = dailyUse(state, data);
  return {
    km,
    days,
    margin: 0.15 + 0.35 * unknownShare,
    unknownShare,
    crevasses,
    need: { food: use.food * days, fuel: use.fuel * days, feed: use.feed * days },
  };
}

/** Odhad trasy cez zadané body z aktuálnej polohy; null, ak známa cesta nevedie. */
export function estimateRoute(
  state: GameState,
  data: GameData,
  waypoints: number[],
): (RouteEstimate & { path: number[] }) | null {
  // Na kópii plánu: rovnaké pravidlo otočenia uprostred presunu ako pri skutočnom príkaze.
  const probe: GameState = { ...state, plan: { ...state.plan }, sled: { ...state.sled } };
  if (!setRoute(probe, data, waypoints)) return null;
  const { path } = probe.plan;
  return {
    ...estimatePath(probe, data, routeStart(probe), path, legRemaining(probe.sled.leg)),
    path,
  };
}

/** Odhad zostávajúcej naplánovanej trasy. */
export const estimateCurrent = (state: GameState, data: GameData) =>
  estimatePath(state, data, routeStart(state), state.plan.path, legRemaining(state.sled.leg));

/** Odhad úseku medzi ľubovoľnými bodmi (napr. pól a späť). */
export function estimateBetween(
  state: GameState,
  data: GameData,
  start: number,
  waypoints: number[],
) {
  const route = planRoute(state.world, data.balance, start, waypoints);
  return route && estimatePath(state, data, start, route.path, 0);
}
