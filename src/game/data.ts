/** Čísla a typy hry na jednom mieste. Čas je v sekundách, vzdialenosti v políčkach. */
export const MAP = 44;
export const STEP = 1 / 30;

export const RULES = {
  material: 90,
  fuel: 60,
  crew: 4,
  /** Leto a zima sa striedajú; v zime vrtuľník nelieta a kúri sa viac. */
  summer: 330,
  winter: 170,
  supplyEvery: 45,
  scan: 30,
  /** Hľadanie ďalších zásob, keď už netreba hľadať signály. */
  scanSalvage: 40,
  /** O koľko sekúnd dlhšie sa hľadá každá ďalšia zásielka; okolie sa postupne vyberie. */
  scanSparse: 7,
  /** Od kovu nižšie sa vrtáky lámu a tavič páli naftu: spotreba za sekundu. Bez zásob ide vrt o polovicu pomalšie. */
  bits: 0.14,
  melting: 0.12,
  starved: 0.5,
  collect: 8,
  analyse: 24,
  /** Všetky tri vrstvy spolu. */
  drill: 1170,
  speed: 2,
  /** Spotreba paliva jedného naplno vyťaženého generátora za sekundu. */
  burn: 0.18,
  stormLength: 22,
  /** Rozpätie pokoja medzi búrkami. */
  calmSummer: [65, 105],
  calmWinter: [35, 60],
  stormHits: 4,
  /** Najväčšie opotrebenie budovy jednou búrkou. */
  stormWear: 0.55,
  /** Otras príde po každej desatine vrtu. */
  tremorEvery: 0.1,
  tremorWear: { careful: 0.22, full: 0.36 },
  fullSpeed: 1.25,
  /** O koľko percent za sekundu klesne teplo úplne bez energie. */
  cooling: 2,
  warming: 0.7,
  /** O koľko viac energie žerie veliteľstvo a každá ubytovňa v prvej zime. */
  winterHeat: 3,
  /** O koľko energie viac berie veliteľstvo v každej ďalšej zime; teplý prameň pokryje len základ. */
  winterGrowth: 5,
  habitatHeat: 1,
  /** Pod touto teplotou ide práca na polovicu. */
  cold: 40,
  workshop: 0.012,
  firstEvent: 70,
  /** Koľko príhod, ktoré zastavia hru, príde za jednu hru; každá hra dostane iné. */
  stops: 3,
  eventGap: [55, 75],
  /** Po každom rozhodnutí je aspoň toľko sekúnd pokoj, príhody tak vypĺňajú ticho medzi nálezmi. */
  eventRest: 25,
  /** Pod koľkými percentami tepla sa hra zastaví a spýta, čo ďalej, a ako dlho potom mlčí. */
  freezing: 55,
  freezeRest: 240,
  /** Koľko sekúnd čaká drobná ponuka, kým sama zmizne. */
  offerTime: 45,
  /** Na koľko políčok sa budova prichytí k voľnému miestu; vrtná veža a tavič idú k anomálii aj zďaleka. */
  snap: 4,
  snapFar: 14,
  /** Viac sa do skladu nezmestí, zásoby treba míňať priebežne. */
  store: 170,
  /** Pri akej časti vrtu sa ozvú zatúlaní ľudia z výpravy a koľko sekúnd je na zostup po nich. */
  strays: [0.58, 0.78],
  strayPair: 2,
  /** Koľko sekúnd sa dajú dvere na konci ešte udržať, kým sa pripravia postele. */
  doorWait: 90,
  /** Druhá zmena na vrte: cena, trvanie a zrýchlenie. `rich` = od koľkých zásob sa ponúka skôr, `least` stráži najkratšiu hru. */
  shift: { material: 40, rich: 85, seconds: 40, speed: 2, least: 1260 },
  /** V poslednej vrstve môžu na vrt namiesto materiálu ísť voľní ľudia; `free` = koľko ich musí byť, aby stanica neostala prázdna. */
  hands: { people: 6, free: 8, seconds: 80 },
  /** Koľko energie berie hriatie dutiny v poslednej vrstve. Má dať dôvod stavať zdroje aj na konci. */
  airing: 8,
  /** Koľko materiálu stojí zakliniť dvere; má to byť obeta, na ktorú sa šetrí. */
  wedge: 70,
  strayTime: 120,
  /** Vrták musí stáť blízko anomálie, ale nie na nej. */
  drillMin: 3.4,
  drillMax: 6.5,
} as const;

/** Čo si hráč objedná na ďalší let. */
export const CARGO = {
  material: { material: 27, fuel: 8 },
  fuel: { material: 0, fuel: 45 },
  both: { material: 16, fuel: 24 },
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
  | 'drill'
  | 'melter';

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
  lab: { w: 3, d: 3, cost: 30, staff: 1, power: -2, build: 10 },
  habitat: { w: 3, d: 2, cost: 20, staff: 0, power: -1, build: 8 },
  garage: { w: 3, d: 3, cost: 25, staff: 2, power: -1, build: 8 },
  workshop: { w: 2, d: 2, cost: 25, staff: 1, power: -1, build: 8 },
  drill: { w: 3, d: 3, cost: 45, staff: 2, power: -4, build: 12 },
  melter: { w: 2, d: 2, cost: 70, staff: 1, power: -5, build: 16 },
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
  'melter',
] as const;
/** Každá budova sa dá raz vylepšiť jedným z dvoch spôsobov, natrvalo. */
export const UPGRADES = {
  hq: ['command', 'insulated'],
  pad: ['lights', 'bigger'],
  generator: ['eco', 'turbo'],
  turbine: ['stormproof', 'blades'],
  mast: ['auto', 'reach'],
  lab: ['auto', 'optics'],
  habitat: ['floor', 'warm'],
  garage: ['auto', 'engine'],
  workshop: ['auto', 'spares'],
  drill: ['auto', 'damper'],
  melter: ['auto', 'saver'],
} as const satisfies Record<BuildingType, readonly [string, string]>;
export type UpgradeId = (typeof UPGRADES)[BuildingType][number];
export const UPGRADE_COST: Record<UpgradeId, number> = {
  command: 35,
  insulated: 30,
  lights: 35,
  bigger: 30,
  eco: 20,
  turbo: 25,
  stormproof: 15,
  blades: 20,
  auto: 25,
  reach: 15,
  optics: 15,
  floor: 20,
  warm: 20,
  engine: 15,
  spares: 20,
  damper: 25,
  saver: 25,
};
/** Koľko ľudí pridá poschodie ubytovne alebo rozšírené veliteľstvo. */
export const EXTRA_CREW = 2;

/** Oprava heliportu a veliteľstva sa počíta z tejto ceny, stavať sa nedajú. */
export const REPAIR_BASE = 20;

export type SiteId =
  'cache' | 'wreck' | 'shard' | 'camp' | 'antenna' | 'pod' | 'anomaly' | 'dropWest' | 'dropEast';
export const SITES: Record<SiteId, { x: number; z: number; material: number; fuel: number }> = {
  cache: { x: 7, z: 25, material: 10, fuel: 0 },
  wreck: { x: 20, z: 5, material: 10, fuel: 0 },
  shard: { x: 38, z: 12, material: 0, fuel: 0 },
  camp: { x: 7, z: 12, material: 10, fuel: 10 },
  antenna: { x: 31, z: 4, material: 15, fuel: 0 },
  pod: { x: 14, z: 39, material: 0, fuel: 0 },
  anomaly: { x: 35, z: 33, material: 0, fuel: 0 },
  dropWest: { x: 4, z: 34, material: 25, fuel: 0 },
  dropEast: { x: 40, z: 22, material: 0, fuel: 25 },
};
/** Signály v poradí, v akom ich vysielač zachytí. Druhá trojica sa ozve až po prvej vrstve vrtu. */
export const SIGNALS = [
  'cache',
  'wreck',
  'shard',
  'camp',
  'antenna',
  'pod',
] as const satisfies SiteId[];
export const WAVE = 3;
/** Zhodené zásoby: neskúmajú sa a po čase sa nájdu ďalšie. */
export const DROPS = ['dropWest', 'dropEast'] as const satisfies SiteId[];
/** Nálezy, ktoré sa skúmajú a zapisujú do denníka. */
export type FindId = Exclude<SiteId, (typeof DROPS)[number]>;
export const isDrop = (id: SiteId): id is (typeof DROPS)[number] => DROPS.some((one) => one === id);
export const LAYERS = 3;
/** Nálezy vo vrte, po každej desatine jeden. */
export const STORY = [
  'glove',
  'steps',
  'lamp',
  'knock',
  'slow',
  'list',
  'photo',
  'cable',
  'door',
] as const;
export type StoryId = (typeof STORY)[number];
/** Zápletka medzi nálezmi: po nepárnych dvadsatinách vrtu. */
export const PLOT = {
  1: 'cut',
  3: 'search',
  5: 'search',
  9: 'again',
  11: 'accuse',
  13: 'order',
  // Cenu klinu treba poznať včas, aby sa na ňu dalo šetriť; sabotáž patrí tesne pred koniec.
  15: 'whom',
  17: 'hinge',
  19: 'raid',
} as const;
/** Kto z posádky môže byť zradca a ktoré dve stopy na neho ukážu. Každá stopa vylúči práve jedného. */
export const SUSPECTS = ['karol', 'nina', 'oskar'] as const;
export type Suspect = (typeof SUSPECTS)[number];
export type Trait = 'left' | 'night' | 'smoke';
export const TRAITS: Record<Suspect, readonly [Trait, Trait]> = {
  karol: ['left', 'night'],
  nina: ['night', 'smoke'],
  oskar: ['smoke', 'left'],
};
export type NoteId = FindId | StoryId | 'crew' | 'trace1' | 'trace2' | 'brother';
/** Koľko ľudí malo výpravu z roku 1958. */
export const EXPEDITION = 11;
/** Hĺbka celého vrtu v metroch. */
export const DEPTH = 900;

export const CENTRE = { x: 22, z: 22 };
export const BASE_RADIUS = 10.5;
export const DIG_RADIUS = 8;
/** Parkovisko pred veliteľstvom ostáva voľné. */
export const PARKING = { x: 19, z: 25, w: 7, d: 2 };
