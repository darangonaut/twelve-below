import type { GameData } from '@/data';
import { clamp } from './random';
import { knownPassable, legDifficulty, legKm, planRoute } from './pathfinding';
import {
  addLog,
  alive,
  atBase,
  average,
  cooldown,
  dayOf,
  depotAt,
  isIncapacitated,
  skillOf,
  storeWeight,
} from './state';
import type { GameState, Leg } from './types';
import { reveal, terrainAt, tileDistance, tileX, tileY } from './world';

export function sledWeight(
  state: GameState,
  data: GameData,
  cargoKg = storeWeight(state.sled.store),
) {
  const casualties = alive(state).filter((m) => isIncapacitated(data, m)).length;
  return (
    cargoKg +
    state.sled.water +
    data.balance.sled.gear +
    casualties * data.balance.sled.casualtyWeight
  );
}

export function pullPower(state: GameState, data: GameData): number {
  const m = data.balance.movement;
  const people = alive(state).filter((x) => !isIncapacitated(data, x));
  const human = people.reduce((sum, x) => sum + m.pullPerPerson * (0.5 + x.health / 200), 0);
  return human + state.sled.dogs * m.pullPerDog * (0.4 + (state.sled.dogCondition / 100) * 0.7);
}

export function loadFactor(state: GameState, data: GameData, cargoKg?: number): number {
  const m = data.balance.movement;
  const ratio = sledWeight(state, data, cargoKg) / Math.max(1, pullPower(state, data));
  return clamp(m.loadBase - m.loadSlope * ratio, m.loadMin, m.loadMax);
}

/** Rýchlosť na rovnom teréne náročnosti 1 bez vplyvu počasia. */
export function baseSpeed(state: GameState, data: GameData, cargoKg?: number): number {
  const m = data.balance.movement;
  const crew = alive(state);
  const crewFactor =
    (0.75 + 0.25 * Math.min(1, average(crew, 'energy') / 50)) *
    (0.92 + (0.16 * average(crew, 'morale')) / 100);
  const sleds = 0.55 + 0.45 * Math.min(1, state.equipment.sleds / 60);
  return (
    m.baseKmh *
    m.pace[state.plan.pace].speed *
    loadFactor(state, data, cargoKg) *
    crewFactor *
    sleds
  );
}

/** Ako dobre výprava drží smer: navigátor a prístroje, 0–1. */
export const navigation = (state: GameState) =>
  0.6 * skillOf(state, 'navigator') +
  0.4 * state.quality.navigation * (state.equipment.navigation / 100);

export function weatherSpeed(state: GameState, data: GameData): number {
  const m = data.balance.movement;
  const { visibility, wind, snow } = state.weather;
  const lost = m.navigationPenalty * (1 - visibility) * (1 - navigation(state));
  return (1 - lost) * (1 - m.snowPenalty * snow) * (1 - m.windPenalty * Math.min(1, wind / 30));
}

/** Dohľad v políčkach podľa viditeľnosti, prieskumníka a prístrojov. */
export function sightRadius(state: GameState): number {
  const scout = state.crew.find((m) => m.role === 'scout' && m.alive);
  const duty = scout?.duty === 'scout' ? 1 : 0.3;
  return 1 + state.weather.visibility * (1 + 1.2 * duty * skillOf(state, 'scout'));
}

/** Políčko, z ktorého pokračuje nová trasa (uprostred presunu je to jeho koniec). */
export const routeStart = (state: GameState) => state.sled.leg?.to ?? state.sled.tile;

/** Koľko km chýba po najbližšie políčko. */
export const legRemaining = (leg: Leg | null) => (leg ? leg.totalKm - leg.km : 0);

/** Otočí rozbehnutý presun, ak je do nového cieľa kratšie späť. Kilometre sa zachovajú. */
export function setRoute(state: GameState, data: GameData, waypoints: number[]): boolean {
  const { balance } = data;
  const { leg } = state.sled;
  let best = planRoute(state.world, balance, routeStart(state), waypoints);
  if (leg) {
    const back = planRoute(state.world, balance, leg.from, waypoints);
    if (back && (!best || back.cost + leg.km < best.cost + legRemaining(leg))) {
      state.sled.leg = {
        from: leg.to,
        to: leg.from,
        km: leg.totalKm - leg.km,
        totalKm: leg.totalKm,
      };
      best = back;
    }
  }
  if (!best) return false;
  state.plan.waypoints = [...waypoints];
  state.plan.path = best.path;
  return true;
}

/**
 * Po odkrytí nového územia: malú obchádzku si výprava prepočíta sama,
 * veľká alebo žiadna čaká na rozhodnutie.
 */
function replan(state: GameState, data: GameData): void {
  const { world, plan, sled } = state;
  const before = plan.path.length;
  const next = planRoute(world, data.balance, sled.tile, plan.waypoints);
  const extraTiles = next ? next.path.length - before : 0;
  const limit = Math.max(3, before * data.balance.pathfinding.detourDecision);
  if (!next || extraTiles > limit) {
    plan.path = next?.path ?? [];
    state.pending = next
      ? { id: 'route_blocked', amount: Math.round(extraTiles * data.balance.map.kmPerTile) }
      : { id: 'route_blocked' };
    return;
  }
  plan.path = next.path;
  if (extraTiles > 0) {
    addLog(state, 'routine', 'rerouted', {
      km: Math.round(extraTiles * data.balance.map.kmPerTile),
    });
  }
}

/** Skutočná geografická šírka: pól je 90°, jeden stupeň má 111 km. */
export const latitude = (state: GameState, data: GameData, tile = state.sled.tile) =>
  90 - (tileDistance(state.world, tile, state.world.pole) * data.balance.map.kmPerTile) / 111;

function arrive(state: GameState, data: GameData): void {
  const { sled, plan, world } = state;
  sled.tile = sled.leg!.to;
  sled.leg = null;
  state.trail.push(sled.tile);
  if (plan.waypoints[0] === sled.tile) plan.waypoints.shift();
  state.stats.farthest = Math.max(
    state.stats.farthest,
    Math.round(tileDistance(world, sled.tile, state.base.tile) * data.balance.map.kmPerTile),
  );

  const found = reveal(world, sled.tile, sightRadius(state));
  if (terrainAt(world, sled.tile) === 'glacier' && cooldown(state, 'glacier_entered', 144 * 10))
    addLog(state, 'milestone', 'glacier_entered', {}, true);

  if (sled.tile === world.pole && state.stats.poleTick === null) {
    state.stats.poleTick = state.tick;
    for (const m of alive(state)) m.morale = Math.min(100, m.morale + 20);
    addLog(state, 'milestone', 'pole_reached', { day: dayOf(data, state.tick) + 1 }, true);
  }
  if (sled.tile === state.base.tile) {
    addLog(state, 'milestone', 'base_reached', {}, true);
  } else {
    const depot = depotAt(state, sled.tile);
    if (depot) addLog(state, 'milestone', 'depot_reached', { depot: depot.id }, true);
    else if (plan.path.length === 0 && sled.tile !== world.pole)
      addLog(state, 'milestone', 'arrived', { lat: latitude(state, data).toFixed(1) }, true);
  }
  if (plan.path.length === 0) {
    plan.order = 'camp';
    plan.waypoints = [];
    return;
  }

  const onPath = new Set(plan.path);
  const surprise = found.some(
    (tile) =>
      onPath.has(tile) &&
      (!knownPassable(world, tile) ||
        world.difficulty[tile]! > data.balance.pathfinding.unknownDifficulty + 0.4),
  );
  if (surprise) replan(state, data);
}

/** Posunie výpravu o jeden tick. Vráti prejdené kilometre. */
export function march(state: GameState, data: GameData): number {
  const { sled, plan, world } = state;
  const { balance } = data;
  if (atBase(state))
    addLog(state, 'routine', 'departed', { kg: Math.round(storeWeight(sled.store)) });
  // Na jeden tick pripadá najviac pár km, políčko má 25: jeden presun za tick stačí.
  if (!sled.leg) {
    const to = plan.path.shift()!;
    const diagonal =
      tileX(world, to) !== tileX(world, sled.tile) && tileY(world, to) !== tileY(world, sled.tile);
    sled.leg = { from: sled.tile, to, km: 0, totalKm: legKm(balance, diagonal) };
  }
  const leg = sled.leg;
  const speed =
    (baseSpeed(state, data) * weatherSpeed(state, data)) /
    legDifficulty(world, balance, leg.from, leg.to);
  const km = Math.min(speed / 6, leg.totalKm - leg.km);
  leg.km += km;
  state.stats.km += km;
  state.today.km += km;

  const load = sledWeight(state, data) / Math.max(1, pullPower(state, data));
  state.equipment.sleds = Math.max(
    0,
    state.equipment.sleds -
      km * balance.equipment.sledWearPerKm * world.difficulty[leg.to]! * (0.5 + 0.5 * load),
  );
  if (leg.totalKm - leg.km < 1e-6) arrive(state, data);
  return km;
}
