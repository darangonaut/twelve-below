import type { GameData } from '@/data';
import { normalizeSeed } from './random';
import {
  CARGO,
  ROLES,
  type CargoStore,
  type CrewMember,
  type GameState,
  type LogEntry,
  type LogKey,
  type Role,
  type Setup,
  type World,
} from './types';
import { generateWorld, reveal, sketchRange } from './world';
import { initialWeather } from './weather';

export const SCHEMA_VERSION = 1;
export const TICKS_PER_DAY = 144;

export const emptyStore = (): CargoStore => ({ food: 0, fuel: 0, feed: 0, parts: 0, materials: 0 });
export const storeWeight = (store: CargoStore) => CARGO.reduce((sum, c) => sum + store[c], 0);

export const tickOfDay = (data: GameData, tick: number) =>
  (tick + data.balance.time.startTickOfDay) % TICKS_PER_DAY;
/** Deň výpravy od 1. septembra (0 = prvý deň). */
export const dayOf = (data: GameData, tick: number) =>
  Math.floor((tick + data.balance.time.startTickOfDay) / TICKS_PER_DAY);

export const alive = (state: GameState) => state.crew.filter((m) => m.alive);
export const isIncapacitated = (data: GameData, member: CrewMember) =>
  member.health < data.balance.survival.incapacitated;
export const atBase = (state: GameState) =>
  state.sled.leg === null && state.sled.tile === state.base.tile;
export const depotAt = (state: GameState, tile: number) =>
  state.depots.find((d) => d.tile === tile);
export const sledCapacity = (state: GameState, data: GameData) =>
  state.sled.sleds * data.balance.sled.capacity;

/** Účinná schopnosť role 0–1; zranený alebo mŕtvy člen nepomôže. */
export function skillOf(state: GameState, role: Role): number {
  const member = state.crew.find((m) => m.role === role);
  if (!member?.alive) return 0;
  return (member.skill / 100) * Math.min(1, member.health / 50);
}

export function average(members: CrewMember[], key: 'energy' | 'morale' | 'health' | 'warmth') {
  return members.length === 0 ? 0 : members.reduce((sum, m) => sum + m[key], 0) / members.length;
}

export function addLog(
  state: GameState,
  kind: LogEntry['kind'],
  key: LogKey,
  params: LogEntry['params'] = {},
  important = false,
): void {
  state.log.push({ tick: state.tick, kind, key, params, important });
}

/** Vráti true a zapamätá si tick, ak od posledného razu uplynulo aspoň `ticks`. */
export function cooldown(state: GameState, key: string, ticks: number): boolean {
  const last = state.cooldowns[key];
  if (last !== undefined && state.tick - last < ticks) return false;
  state.cooldowns[key] = state.tick;
  return true;
}

/**
 * Odoberie zásobu najprv zo základne (ak tam výprava je), potom zo saní.
 * Vráti skutočne odobraté množstvo, takže zásoby nikdy neklesnú pod nulu.
 */
export function draw(state: GameState, cargo: keyof CargoStore, amount: number): number {
  let missing = amount;
  const stores = atBase(state) ? [state.base.store, state.sled.store] : [state.sled.store];
  for (const store of stores) {
    const taken = Math.min(store[cargo], missing);
    store[cargo] -= taken;
    missing -= taken;
  }
  return amount - missing;
}

export function setupCost(data: GameData, setup: Setup): number {
  const { prices } = data.balance.setup;
  const wages = data.candidates
    .filter((c) => setup.crew.includes(c.id))
    .reduce((sum, c) => sum + c.wage, 0);
  return (
    wages +
    CARGO.reduce((sum, c) => sum + setup.cargo[c] * prices.cargo[c], 0) +
    setup.dogs * prices.dog +
    setup.sleds * prices.sled +
    prices.clothing[setup.clothing] +
    prices.tents[setup.tents] +
    prices.navigation[setup.navigation]
  );
}

export type SetupError = 'crew' | 'budget' | 'sleds' | 'materials' | 'site' | 'amounts';

export function validateSetup(data: GameData, setup: Setup): SetupError | null {
  const { max, budget } = data.balance.setup;
  const picked = data.candidates.filter((c) => setup.crew.includes(c.id));
  if (setup.crew.length !== ROLES.length || !ROLES.every((r) => picked.some((c) => c.role === r)))
    return 'crew';
  if (![0, 1, 2].includes(setup.site)) return 'site';
  const inRange = (value: number, limit: number) =>
    Number.isFinite(value) && value >= 0 && value <= limit;
  if (!CARGO.every((c) => inRange(setup.cargo[c], max[c]))) return 'amounts';
  if (!Number.isInteger(setup.dogs) || !inRange(setup.dogs, max.dogs)) return 'amounts';
  if (!Number.isInteger(setup.sleds) || !inRange(setup.sleds, max.sleds)) return 'amounts';
  if (setup.sleds < 1) return 'sleds';
  if (setup.cargo.materials < data.balance.base.materials) return 'materials';
  if (setupCost(data, setup) > budget) return 'budget';
  return null;
}

/** Svet s tým, čo výprava vie v deň pristátia. */
export function knownWorld(data: GameData, seed: number, site: number): World {
  const world = generateWorld(data.balance, normalizeSeed(seed));
  reveal(world, world.sites[site]!, data.balance.map.initialSight);
  // Pohorie poznajú z máp skorších výprav, medzery v ňom (ľadovce) sú len biele miesta.
  sketchRange(world);
  // Poloha pólu je daná zemepisne, terén okolo nie.
  world.explored[world.pole] = 1;
  return world;
}

export function createExpedition(data: GameData, setup: Setup): GameState {
  const error = validateSetup(data, setup);
  if (error) throw new Error(`Neplatná príprava: ${error}`);
  const { balance } = data;
  const seed = normalizeSeed(setup.seed);
  const world = knownWorld(data, seed, setup.site);
  const base = world.sites[setup.site]!;

  const crew = ROLES.map((role): CrewMember => {
    const c = data.candidates.find((x) => x.role === role && setup.crew.includes(x.id))!;
    return {
      id: c.id,
      role,
      health: 100,
      energy: 90,
      morale: 70,
      warmth: 80,
      nourishment: 85,
      hydration: 85,
      skill: c.skill,
      stamina: c.stamina,
      hardiness: c.hardiness,
      duty:
        role === 'mechanic'
          ? 'repair'
          : role === 'doctor'
            ? 'care'
            : role === 'scout'
              ? 'scout'
              : 'camp',
      task: 'rest',
      alive: true,
    };
  });

  const survival = balance.survival;
  const state: GameState = {
    schemaVersion: SCHEMA_VERSION,
    seed,
    rng: seed,
    tick: 0,
    world,
    weather: initialWeather(),
    crew,
    base: {
      tile: base,
      progress: 0,
      store: { ...setup.cargo, materials: setup.cargo.materials - balance.base.materials },
    },
    depots: [],
    depotCounter: 0,
    sled: {
      tile: base,
      leg: null,
      store: emptyStore(),
      water: survival.waterCarried,
      sleds: setup.sleds,
      dogs: setup.dogs,
      dogCondition: 90,
    },
    equipment: { sleds: 100, tents: 100, clothing: 100, navigation: 100 },
    quality: {
      clothing: survival.clothing[setup.clothing],
      tents: survival.tent[setup.tents],
      navigation: setup.navigation === 'full' ? 1 : 0.5,
    },
    plan: {
      order: 'camp',
      pace: 'normal',
      rations: 'full',
      waypoints: [],
      path: [],
      holdUntil: 0,
      holdStorm: false,
      delayUntil: 0,
    },
    campPitched: 100,
    pending: null,
    cooldowns: {},
    today: { km: 0, food: 0, fuel: 0, feed: 0 },
    trail: [base],
    stats: { km: 0, poleTick: null, farthest: 0 },
    log: [],
    result: null,
  };
  addLog(state, 'milestone', 'landed');
  return state;
}
