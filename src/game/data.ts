/** Čísla a typy hry na jednom mieste. Čas je v sekundách, vzdialenosti v políčkach. */
export const MAP = 44;
export const STEP = 1 / 30;

export const RULES = {
  material: 60,
  crew: 4,
  /** Ako často priletí vrtuľník a čo privezie. */
  supplyEvery: 45,
  supply: 25,
  scan: 26,
  collect: 8,
  analyse: 18,
  drill: 60,
  speed: 2,
  /** Búrka sa opakuje pravidelne: posledných `storm` sekúnd z `stormEvery`. */
  stormEvery: 120,
  storm: 22,
  /** Vrták musí stáť blízko anomálie, ale nie na nej. */
  drillMin: 3.4,
  drillMax: 6.5,
};

export type BuildingType =
  'hq' | 'pad' | 'generator' | 'mast' | 'lab' | 'habitat' | 'garage' | 'drill';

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
  mast: { w: 2, d: 2, cost: 20, staff: 1, power: -2, build: 8 },
  lab: { w: 3, d: 3, cost: 30, staff: 2, power: -2, build: 10 },
  habitat: { w: 3, d: 2, cost: 20, staff: 0, power: -1, build: 8 },
  garage: { w: 3, d: 3, cost: 25, staff: 2, power: -1, build: 8 },
  drill: { w: 3, d: 3, cost: 45, staff: 3, power: -4, build: 12 },
};
export const HABITAT_CREW = 4;
export const BUILDABLE = ['mast', 'lab', 'generator', 'habitat', 'garage', 'drill'] as const;

export type SiteId = 'cache' | 'wreck' | 'shard' | 'anomaly';
export const SITES: Record<SiteId, { x: number; z: number; loot: number }> = {
  cache: { x: 7, z: 25, loot: 30 },
  wreck: { x: 20, z: 5, loot: 15 },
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
