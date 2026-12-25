/** Dátový kontrakt enginu. Iba typy a konštanty, žiadna logika. */

export const TERRAINS = ['coast', 'ice', 'mountain', 'glacier'] as const;
export type Terrain = (typeof TERRAINS)[number];

/** Zásoby, ktoré sa dajú presúvať medzi saňami, základňou a skladmi. */
export const CARGO = ['food', 'fuel', 'feed', 'parts', 'materials'] as const;
export type Cargo = (typeof CARGO)[number];
export type CargoStore = Record<Cargo, number>;

export const ROLES = ['leader', 'navigator', 'doctor', 'mechanic', 'scout'] as const;
export type Role = (typeof ROLES)[number];

export const PACES = ['easy', 'normal', 'forced'] as const;
export type Pace = (typeof PACES)[number];
export const RATIONS = ['full', 'reduced'] as const;
export type Rations = (typeof RATIONS)[number];
export const ORDERS = ['march', 'camp'] as const;
export type Order = (typeof ORDERS)[number];

/** Čomu sa člen venuje, keď netreba riešiť ohrozenie ani základné potreby. */
export const DUTIES = ['repair', 'care', 'scout', 'camp', 'rest'] as const;
export type Duty = (typeof DUTIES)[number];

export const TASKS = ['march', 'work', 'camp', 'eat', 'rest', 'repair', 'care'] as const;
export type Task = (typeof TASKS)[number];

export const EQUIPMENT = ['sleds', 'tents', 'clothing', 'navigation'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const EVENT_IDS = [
  'blizzard',
  'crevasse',
  'sled_broken',
  'frostbite',
  'lost_supplies',
  'critical_condition',
  'dogs_exhausted',
  'route_blocked',
] as const;
export type EventId = (typeof EVENT_IDS)[number];

export const OPTION_IDS = [
  'shelter',
  'push_on',
  'rescue',
  'cut_loose',
  'repair_parts',
  'improvise',
  'warm_up',
  'search',
  'leave',
  'treat',
  'rest_dogs',
  'cull_dogs',
  'detour',
  'return',
  'stay',
] as const;
export type OptionId = (typeof OPTION_IDS)[number];

/** Políčko je index `y * width + x`; polia majú dĺžku width × height. */
export interface World {
  width: number;
  height: number;
  /** Index do TERRAINS. */
  terrain: number[];
  elevation: number[];
  passable: number[];
  difficulty: number[];
  risk: number[];
  explored: number[];
  pole: number;
  /** Tri miesta, kde sa dá založiť základňa. */
  sites: number[];
}

export interface CrewMember {
  id: string;
  role: Role;
  health: number;
  energy: number;
  morale: number;
  warmth: number;
  nourishment: number;
  hydration: number;
  /** Schopnosť vo vlastnej role 0–100. */
  skill: number;
  /** Výdrž a odolnosť voči zime 0–100. */
  stamina: number;
  hardiness: number;
  duty: Duty;
  task: Task;
  alive: boolean;
}

export interface Weather {
  /** Búrlivosť 0–1; vietor, sneženie a viditeľnosť z nej vyplývajú. */
  storm: number;
  stormDrift: number;
  anomaly: number;
  temperature: number;
  wind: number;
  visibility: number;
  snow: number;
  /** Tlak a jeho zmena za 6 hodín: jediná predpoveď, ktorú výprava má. */
  pressure: number;
  pressureTrend: number;
}

/** Presun medzi dvoma susednými políčkami. */
export interface Leg {
  from: number;
  to: number;
  km: number;
  totalKm: number;
}

export interface Depot {
  id: string;
  tile: number;
  store: CargoStore;
}

export interface PendingEvent {
  id: EventId;
  memberId?: string;
  /** Koľko čoho je v hre (napr. stratený náklad, dĺžka obchádzky v km). */
  cargo?: CargoStore;
  amount?: number;
}

export const LOG_KEYS = [
  'landed',
  'base_ready',
  'departed',
  'arrived',
  'depot_reached',
  'depot_built',
  'stored',
  'taken',
  'base_reached',
  'pole_reached',
  'glacier_entered',
  'rerouted',
  'exhausted',
  'storm_over',
  'repaired',
  'dog_died',
  'member_died',
  'member_weak',
  'low_food',
  'low_fuel',
  'low_feed',
  'season_late',
  'day_summary',
  'event',
  'resolved',
  'rescue_ok',
  'rescue_failed',
  'search_ok',
  'search_failed',
  'finished',
] as const;
export type LogKey = (typeof LOG_KEYS)[number];

export interface LogEntry {
  tick: number;
  kind: 'routine' | 'warning' | 'milestone' | 'decision' | 'summary';
  key: LogKey;
  params: Record<string, string | number>;
  /** Významná udalosť: zastaví preskakovanie aj plynúci čas. */
  important: boolean;
}

export type Outcome = 'full' | 'incomplete' | 'partial' | 'defeat';

export interface GameState {
  schemaVersion: number;
  seed: number;
  /** Stav PRNG. */
  rng: number;
  tick: number;
  world: World;
  weather: Weather;
  crew: CrewMember[];
  base: { tile: number; progress: number; store: CargoStore };
  depots: Depot[];
  depotCounter: number;
  sled: {
    tile: number;
    leg: Leg | null;
    store: CargoStore;
    water: number;
    sleds: number;
    dogs: number;
    dogCondition: number;
  };
  equipment: Record<Equipment, number>;
  /** Trvalé vlastnosti zvolenej výbavy. */
  quality: { clothing: number; tents: number; navigation: number };
  plan: {
    order: Order;
    pace: Pace;
    rations: Rations;
    waypoints: number[];
    path: number[];
    /** Nútená prestávka do daného ticku alebo do konca búrky. */
    holdUntil: number;
    holdStorm: boolean;
    /** Zdržanie v teréne (vyslobodzovanie, hľadanie): beží čas, nejde sa. */
    delayUntil: number;
  };
  campPitched: number;
  pending: PendingEvent | null;
  /** Kedy sa čo naposledy stalo, aby sa udalosti neopakovali hneď po sebe. */
  cooldowns: Record<string, number>;
  today: { km: number; food: number; fuel: number; feed: number };
  /** Prejdené políčka po poradí (stopa na mape). */
  trail: number[];
  stats: { km: number; poleTick: number | null; farthest: number };
  log: LogEntry[];
  result: { outcome: Outcome; tick: number } | null;
}

export interface Setup {
  seed: number;
  site: number;
  /** ID kandidátov, jeden na každú rolu. */
  crew: string[];
  cargo: CargoStore;
  dogs: number;
  sleds: number;
  clothing: 'wool' | 'fur';
  tents: 'standard' | 'storm';
  navigation: 'basic' | 'full';
}

export type Place = 'sled' | 'base' | (string & {});

export type Command =
  | { type: 'SET_ROUTE'; waypoints: number[] }
  | { type: 'SET_ORDER'; order: Order }
  | { type: 'SET_PACE'; pace: Pace }
  | { type: 'SET_RATIONS'; rations: Rations }
  | { type: 'SET_DUTY'; memberId: string; duty: Duty }
  | { type: 'STOP_AT_NEXT' }
  | { type: 'BUILD_DEPOT' }
  /** Kladné množstvá zo saní do skladu/základne, záporné naopak. */
  | { type: 'TRANSFER'; place: Place; amounts: Partial<CargoStore> }
  | { type: 'RESOLVE_EVENT'; option: OptionId }
  | { type: 'END_EXPEDITION' };

export const COMMAND_ERRORS = [
  'game_over',
  'event_pending',
  'no_event',
  'option_unavailable',
  'no_route',
  'impassable',
  'moving',
  'no_materials',
  'depot_exists',
  'at_base',
  'not_at_place',
  'not_enough',
  'over_capacity',
  'not_at_base',
  'invalid',
] as const;
export type CommandError = (typeof COMMAND_ERRORS)[number];
export type CommandResult = { ok: true } | { ok: false; error: CommandError };
