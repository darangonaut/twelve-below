import type { Pace, Rations } from '@/engine/types';

/**
 * Herné konštanty. Sú to východiská na balans, nie historicky overené parametre.
 * Množstvá sú v kg (voda v litroch), hodnoty posádky 0–100, „za tick“ = za 10 minút.
 */
export const balance = {
  time: {
    /** Tick 0 = 1. september 1911, 07:00. */
    startDayOfYearIso: '1911-09-01',
    startTickOfDay: 42,
    marchStart: 42,
    nightStart: 132,
    nightEnd: 36,
    summaryTick: 120,
    /** Deň výpravy, od ktorého sa sezóna láme (1. február). */
    seasonWarningDay: 153,
  },
  map: { size: 64, kmPerTile: 25, initialSight: 6 },
  pathfinding: {
    unknownDifficulty: 1.6,
    unknownRisk: 0.25,
    /** O koľko „drahšie“ sa počíta rizikový terén pri hľadaní trasy. */
    riskWeight: 1.5,
    climbPerKm: 1.1,
    /** Obchádzka dlhšia než tento podiel už potrebuje rozhodnutie hráča. */
    detourDecision: 0.25,
  },
  weather: {
    midsummerDay: 115,
    midsummerTemp: -8,
    seasonAmplitude: 30,
    warmingDays: 115,
    coolingDays: 75,
    lapsePerMeter: 0.006,
    stormMean: 0.24,
    stormPull: 0.006,
    stormNoise: 0.0105,
    driftDamping: 0.96,
    calmWind: 3,
    stormWind: 26,
    /** Prah vánice a prah, pod ktorým sa považuje za ukončenú. */
    blizzard: 0.72,
    blizzardOver: 0.5,
  },
  movement: {
    baseKmh: 5.9,
    /** `typical`: koľko z ideálneho tempa zostane po bežnom počasí, zdržaniach a únave. */
    pace: {
      easy: { hours: 8, speed: 0.94, energy: 0.8, risk: 0.7, typical: 0.8 },
      normal: { hours: 9, speed: 1, energy: 1, risk: 1, typical: 0.78 },
      forced: { hours: 12, speed: 1.08, energy: 1.25, risk: 1.5, typical: 0.62 },
    } satisfies Record<
      Pace,
      { hours: number; speed: number; energy: number; risk: number; typical: number }
    >,
    pullPerPerson: 45,
    pullPerDog: 38,
    loadBase: 1.3,
    loadSlope: 0.55,
    loadMin: 0.3,
    loadMax: 1.12,
    /** Pod touto priemernou energiou výprava sama zastaví. */
    exhaustedEnergy: 18,
    snowPenalty: 0.25,
    windPenalty: 0.35,
    navigationPenalty: 0.5,
  },
  sled: { capacity: 320, gear: 90, casualtyWeight: 80 },
  survival: {
    appetite: 0.61 / 144,
    foodPoints: 55,
    eatPoints: 12,
    rationTarget: { full: 90, reduced: 60 } satisfies Record<Rations, number>,
    thirst: 0.83 / 144,
    waterPoints: 25,
    drinkPoints: 20,
    coldMealFactor: 0.7,
    fuelPerFoodKg: 0.06,
    fuelPerWaterLitre: 0.03,
    waterCarried: 25,
    waterMeltPerTick: 2.5,
    stoveFuelPerTick: 0.008,
    stoveWarmth: 12,
    clothing: { wool: 8, fur: 18 },
    tent: { standard: 9, storm: 17 },
    baseShelter: 60,
    marchHeat: 7,
    /** O koľko °C pridá zimy každý m/s vetra. */
    windChill: 0.9,
    warmthRate: 0.03,
    coldSensitivity: 3,
    marchEnergy: 0.62,
    workEnergy: 0.45,
    restEnergy: 0.75,
    healing: 0.02,
    careHealing: 0.06,
    starvation: 0.05,
    dehydration: 0.1,
    freezing: 0.12,
    /** Pod touto teplotnou pohodou začína zima poškodzovať zdravie. */
    freezingBelow: 40,
    exhaustion: 0.03,
    moralePull: 0.004,
    /** Pod touto hodnotou zdravia člena treba viezť na saniach. */
    incapacitated: 20,
  },
  dogs: {
    feedPerDay: 0.5,
    marchFatigue: 0.11,
    recovery: 0.075,
    hunger: 0.12,
    deathCondition: 8,
    deathInterval: 72,
    /** Krmivo z jedného utrateného psa. */
    feedPerDog: 8,
  },
  equipment: {
    sledWearPerKm: 0.045,
    tentWearPerStormTick: 0.05,
    clothingWearPerTick: 0.0035,
    navigationWearPerTick: 0.002,
    repairPerTick: 0.6,
    partsPerPoint: 0.12,
    repairBelow: 85,
  },
  base: {
    workNeeded: 100,
    workPerTick: 0.09,
    materials: 60,
    /** Na pobreží sa loví: zo zásob ubúda len táto časť spotreby. */
    supplyShare: 0.5,
  },
  depot: { materials: 8, buildTicks: 9 },
  events: {
    crevassePerKm: 0.018,
    lostPerKm: 0.0006,
    sledBroken: 25,
    frostbiteWarmth: 28,
    criticalHealth: 28,
    dogsExhausted: 28,
    lowSupplyDays: 5,
  },
  setup: {
    budget: 2200,
    prices: {
      cargo: { food: 0.8, fuel: 1.2, feed: 0.35, parts: 2, materials: 0.6 },
      dog: 14,
      sled: 45,
      clothing: { wool: 0, fur: 160 },
      tents: { standard: 0, storm: 90 },
      navigation: { basic: 0, full: 80 },
    },
    max: { food: 1500, fuel: 400, feed: 3000, parts: 100, materials: 200, dogs: 40, sleds: 5 },
  },
};
export type Balance = typeof balance;
