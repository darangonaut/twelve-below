/** Čísla a typy hry na jednom mieste. Čas je v sekundách, vzdialenosti v políčkach. */
export const MAP = 44;
export const STEP = 1 / 30;

export const RULES = {
  material: 60,
  fuel: 40,
  crew: 4,
  /** Leto a zima sa striedajú; v zime vrtuľník nelieta a kúri sa viac. */
  summer: 330,
  winter: 170,
  supplyEvery: 45,
  scan: 24,
  collect: 8,
  analyse: 18,
  drill: 190,
  speed: 2,
  /** Spotreba paliva jedného bežiaceho generátora za sekundu. */
  burn: 0.18,
  stormLength: 22,
  /** Rozpätie pokoja medzi búrkami. */
  calmSummer: [65, 105],
  calmWinter: [35, 60],
  /** Najväčšie opotrebenie budovy jednou búrkou. */
  stormWear: 0.45,
  /** Otras príde po každej pätine vrtu. */
  tremorEvery: 0.2,
  tremorWear: { careful: 0.22, full: 0.36 },
  fullSpeed: 2,
  /** O koľko percent za sekundu klesne teplo úplne bez energie. */
  cooling: 3,
  warming: 0.7,
  /** O koľko viac energie žerie veliteľstvo a každá ubytovňa v prvej zime. */
  winterHeat: 3,
  /** Pod touto teplotou ide práca na polovicu. */
  cold: 40,
  workshop: 0.012,
  firstEvent: 70,
  eventGap: [65, 95],
  /** Vrták musí stáť blízko anomálie, ale nie na nej. */
  drillMin: 3.4,
  drillMax: 6.5,
} as const;

/** Čo si hráč objedná na ďalší let. */
export const CARGO = {
  material: { material: 30, fuel: 0 },
  fuel: { material: 0, fuel: 35 },
  both: { material: 14, fuel: 16 },
};
export type Cargo = keyof typeof CARGO;

export type BuildingType =
  | 'hq'
  | 'pad'
  | 'generator'
  | 'turbine'
  | 'mast'
  | 'lab'
  | 'habitat'
  | 'garage'
  | 'workshop'
  | 'drill';

export interface Spec {
  w: number;
  d: number;
  cost: number;
  /** Koľko ľudí v budove pracuje. */
  staff: number;
  /** Kladné = vyrába, záporné = spotrebuje. */
  power: number;
  build: number;
}

export const SPECS: Record<BuildingType, Spec> = {
  hq: { w: 4, d: 4, cost: 0, staff: 0, power: -1, build: 1 },
  pad: { w: 3, d: 3, cost: 0, staff: 0, power: 0, build: 1 },
  generator: { w: 2, d: 2, cost: 15, staff: 1, power: 6, build: 6 },
  turbine: { w: 2, d: 2, cost: 30, staff: 0, power: 3, build: 8 },
  mast: { w: 2, d: 2, cost: 20, staff: 1, power: -2, build: 8 },
  lab: { w: 3, d: 3, cost: 30, staff: 2, power: -2, build: 10 },
  habitat: { w: 3, d: 2, cost: 20, staff: 0, power: -1, build: 8 },
  garage: { w: 3, d: 3, cost: 25, staff: 2, power: -1, build: 8 },
  workshop: { w: 2, d: 2, cost: 25, staff: 1, power: -1, build: 8 },
  drill: { w: 3, d: 3, cost: 45, staff: 3, power: -4, build: 12 },
};
export const HABITAT_CREW = 4;
export const BUILDABLE = [
  'mast',
  'lab',
  'generator',
  'turbine',
  'habitat',
  'workshop',
  'garage',
  'drill',
] as const;
/** Oprava heliportu a veliteľstva sa počíta z tejto ceny, stavať sa nedajú. */
export const REPAIR_BASE = 20;

export type SiteId = 'cache' | 'wreck' | 'shard' | 'anomaly';
export const SITES: Record<SiteId, { x: number; z: number; loot: number }> = {
  cache: { x: 7, z: 25, loot: 10 },
  wreck: { x: 20, z: 5, loot: 10 },
  shard: { x: 38, z: 12, loot: 0 },
  anomaly: { x: 35, z: 33, loot: 0 },
};
/** Poradie, v akom vysielač signály zachytí. */
export const SIGNALS: SiteId[] = ['cache', 'wreck', 'shard'];

export const CENTRE = { x: 22, z: 22 };
export const BASE_RADIUS = 10.5;
export const DIG_RADIUS = 8;
/** Parkovisko pred veliteľstvom ostáva voľné. */
export const PARKING = { x: 19, z: 25, w: 7, d: 2 };
