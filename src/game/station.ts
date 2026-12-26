import {
  BUILDABLE,
  CARGO,
  DROPS,
  PLOT,
  SUSPECTS,
  TRAITS,
  type Suspect,
  STORY,
  HABITAT_CREW,
  EXTRA_CREW,
  UPGRADES,
  UPGRADE_COST,
  type UpgradeId,
  LAYERS,
  MAP,
  PARKING,
  REPAIR_BASE,
  RULES,
  SIGNALS,
  SITES,
  SPECS,
  STEP,
  WAVE,
  type BuildingType,
  type Cargo,
  isDrop,
  type FindId,
  type NoteId,
  type SiteId,
} from './data';
import { EVENTS, FITS, talks, OFFERS, tremor, type CardId, rest } from './cards';
import { buildable, distance, driveable } from './ground';
import type { Evidence, Explorer, Relic, Trek } from './trek';
import { between, random } from './random';

export interface Building {
  id: number;
  type: BuildingType;
  /** Ľavý horný roh v políčkach. */
  x: number;
  z: number;
  /** 0–1, hotové pri 1. */
  built: number;
  /** Opotrebenie 0–1, pri 1 je budova pokazená. */
  wear: number;
  on: boolean;
  /** Prvé sa vyberá z dvoch, od prvého nálezu vo vrte sa dá za dvojnásobok pridať aj druhé. */
  upgrades: UpgradeId[];
}

export interface Vehicle {
  id: number;
  x: number;
  z: number;
  mode: 'idle' | 'out' | 'work' | 'back';
  path: [number, number][];
  site: SiteId | null;
  timer: number;
}

/** Trvalé následky rozhodnutí. `plan` odomkne tavič. */
export type Perk =
  | 'maps'
  | 'vehicle'
  | 'shard'
  | 'stoves'
  | 'radio'
  | 'sample'
  | 'plan'
  | 'propped'
  | 'eva'
  | 'warned'
  | 'alert'
  | 'ally'
  | 'adam'
  | 'grudge';

export interface Station {
  version: 9;
  rng: number;
  time: number;
  /** O koľko sekúnd skôr príde zima, než mala. */
  shift: number;
  material: number;
  fuel: number;
  /** 0–100; pri nule treba stanicu evakuovať. */
  warmth: number;
  cargo: Cargo;
  buildings: Building[];
  vehicles: Vehicle[];
  sites: Record<SiteId, 'hidden' | 'found' | 'busy' | 'done'>;
  scan: number;
  /** Vzorky, ktoré čakajú na laboratórium; prvá sa práve skúma. */
  samples: FindId[];
  analysis: number;
  diary: NoteId[];
  /** Koľko ľudí z výpravy nám verí. */
  trust: number;
  /** Kto z posádky škodí, koľko stôp k nemu máme a či sme ho odhalili. */
  traitor: Suspect;
  traces: number;
  exposed: boolean;
  /** Ľudia, ktorí z posádky natrvalo odišli. */
  gone: number;
  left: Suspect[];
  /** Práve prebiehajúci zostup; kým trvá, čas stojí. */
  trek: Trek | null;
  treks: number;
  /** Do kedy oddychujú tí, čo boli dole. */
  restUntil: Partial<Record<Explorer, number>>;
  relics: Relic[];
  /** Kto bol na zostupe, keď sa niečo stalo alebo nestalo. */
  evidence: Evidence[];
  /** Odpoveď ústavu; `caught` = predstieranú poslušnosť zradca vyzradil. */
  order: null | 'refuse' | 'pretend' | 'public' | 'caught';
  /** Koľkí z výpravy už spia na stanici; potrebujú posteľ, ale nepracujú. */
  asleep: number;
  /** Koľká zatúlaná dvojica sa už ozvala a dokedy sa dá ísť po tú poslednú. */
  strays: number;
  strayUntil: number | null;
  /** Dokedy sa čaká pri otvorených dverách, kým sa hore pripravia postele. */
  doorUntil: number | null;
  /** Od posledného otrasu: aká časť sa vŕtala naplno. */
  strain: number;
  /** Koľko ďalších otrasov nám výprava vopred ohlási; prejaví sa, keď nám už veria všetci. */
  calm: number;
  /** Koľkokrát sme už brali zo zabudnutého skladu. */
  stocks: number;
  /** V akom poradí sa nájdu stopy; inak by už prvá prezradila zradcu. */
  swapped: boolean;
  /** Druhú stopu zradca nastražil: ukazuje na vlastnosť, ktorú sám nemá. */
  planted: boolean;
  /** Koľko zásielok sa už v okolí našlo. */
  drops: number;
  saved: number;
  /** Čo sa pri ktorej karte rozhodlo, pre denník. */
  choices: Partial<Record<CardId, number>>;
  twelfth: null | 'out' | 'swapped' | 'stayed' | 'lost';
  drilled: number;
  /** Práve vŕtaná vrstva 0–2. */
  layer: number;
  drilling: 'careful' | 'full';
  /** Dokedy na vrte pracuje druhá zmena. */
  shiftUntil: number;
  /** Začiatok najbližšej (alebo práve prebiehajúcej) búrky. */
  stormAt: number;
  tremors: number;
  /** Karty čakajúce na rozhodnutie; kým nejaká čaká, čas stojí. */
  cards: CardId[];
  deck: CardId[];
  /** Balíček príhod sa už raz rozdal. */
  dealt: boolean;
  eventAt: number;
  /** Odkedy sa smie znova ozvať poplach pri mrznutí. */
  freezeAt: number;
  /** Drobná ponuka, ktorá čaká na hráča. */
  offer: { id: CardId; until: number } | null;
  /** Posledný otras výpravu vystrašil a jeden človek nám prestal veriť. */
  scared: boolean;
  /** Hrejeme dutinu pod vrtom. */
  airing: boolean;
  /** Od posledného nálezu im bola dole zima a jeden človek nám prestal veriť. */
  chilled: boolean;
  sick: { people: number; until: number };
  parcels: { at: number; material: number; fuel: number }[];
  perks: Record<Perk, boolean>;
  over: null | 'lost' | 'home' | 'stay' | 'seal';
  nextId: number;
}

const home = (index: number): [number, number] => [
  PARKING.x + 0.8 + (index % 3) * 2.4,
  PARKING.z + 0.6 + Math.floor(index / 3) * 1.2,
];

const vehicle = (id: number): Vehicle => {
  const [x, z] = home(id);
  return { id, x, z, mode: 'idle', path: [], site: null, timer: 0 };
};

const building = (
  id: number,
  type: BuildingType,
  x: number,
  z: number,
  built: number,
): Building => ({
  id,
  type,
  x,
  z,
  built,
  wear: 0,
  on: true,
  upgrades: [],
});

export function newStation(seed: number): Station {
  return {
    version: 9,
    rng: seed,
    time: 0,
    shift: 0,
    material: RULES.material,
    fuel: RULES.fuel,
    warmth: 100,
    cargo: 'material',
    buildings: [
      building(1, 'hq', 20, 20, 1),
      building(2, 'pad', 26, 20, 1),
      building(3, 'generator', 16, 22, 1),
    ],
    vehicles: [vehicle(0)],
    sites: {
      cache: 'hidden',
      wreck: 'hidden',
      shard: 'hidden',
      camp: 'hidden',
      antenna: 'hidden',
      pod: 'hidden',
      anomaly: 'hidden',
      dropWest: 'hidden',
      dropEast: 'hidden',
    },
    scan: 0,
    samples: [],
    analysis: 0,
    diary: [],
    trust: 0,
    traitor: SUSPECTS[seed % SUSPECTS.length]!,
    traces: 0,
    exposed: false,
    gone: 0,
    left: [],
    trek: null,
    treks: 0,
    restUntil: {},
    relics: [],
    evidence: [],
    order: null,
    asleep: 0,
    strays: 0,
    strayUntil: null,
    doorUntil: null,
    strain: 0,
    calm: 0,
    stocks: 0,
    swapped: Math.floor(seed / SUSPECTS.length) % 2 === 1,
    planted: Math.floor(seed / 6) % 2 === 1,
    drops: 0,
    saved: 0,
    choices: {},
    twelfth: null,
    drilled: 0,
    layer: 0,
    drilling: 'careful',
    shiftUntil: 0,
    stormAt: 95,
    tremors: 0,
    cards: [],
    deck: [],
    dealt: false,
    eventAt: RULES.firstEvent,
    freezeAt: 0,
    offer: null,
    scared: false,
    airing: false,
    chilled: false,
    sick: { people: 0, until: 0 },
    parcels: [],
    perks: {
      maps: false,
      vehicle: false,
      shard: false,
      stoves: false,
      radio: false,
      sample: false,
      plan: false,
      propped: false,
      eva: false,
      warned: false,
      alert: false,
      ally: false,
      adam: false,
      grudge: false,
    },
    over: null,
    nextId: 4,
  };
}

/** Budova práve pracuje: je hotová, zapnutá a nepokazená. */
export const working = (b: Building) => b.built >= 1 && b.on && b.wear < 1;
export const ready = (s: Station, type: BuildingType) =>
  s.buildings.filter((b) => b.type === type && working(b)).length;

/** Aspoň jedna pracujúca budova má toto vylepšenie. */
export const upgraded = (s: Station, type: BuildingType, upgrade: UpgradeId) =>
  s.buildings.some((b) => b.type === type && b.upgrades.includes(upgrade) && working(b));
export const staffOf = (b: Building) => (b.upgrades.includes('auto') ? 0 : SPECS[b.type].staff);

export const storm = (s: Station) => s.time >= s.stormAt;

/** Ročné obdobie a koľko sekúnd do jeho konca. */
export function season(s: Station): { winter: boolean; left: number; year: number } {
  const length = RULES.summer + RULES.winter;
  const year = Math.floor((s.time + s.shift) / length);
  const t = (s.time + s.shift) % length;
  return t < RULES.summer
    ? { winter: false, left: RULES.summer - t, year }
    : { winter: true, left: length - t, year };
}

/** Kladné = vyrába, záporné = spotrebuje, podľa počasia a paliva. */
export function output(s: Station, type: BuildingType, upgrades: UpgradeId[] = []): number {
  const has = (one: UpgradeId) => upgrades.includes(one);
  const base = SPECS[type].power;
  if (type === 'generator') return s.fuel > 0 ? base + (has('turbo') ? 3 : 0) : 0;
  // Bežná turbína sa v búrke brzdí, inak by sa rozletela.
  if (type === 'turbine')
    return (base + (has('blades') ? 2 : 0)) * (storm(s) && !has('stormproof') ? 0.5 : 1);
  if (type === 'hq' || type === 'habitat')
    return (
      (has('warm') ? 0 : base) -
      (season(s).winter ? heating(s, type, upgrades) : 0) -
      (storm(s) && !has('warm') ? 1 : 0)
    );
  return base + (has('saver') ? 2 : 0);
}

/** Stopy k zradcovi v poradí, v akom sa v tejto hre nájdu. */
export const clues = (s: Station) => {
  const own = TRAITS[s.traitor];
  const [first, second] = s.swapped ? [own[1], own[0]] : own;
  const fake = (['left', 'night', 'smoke'] as const).find((one) => !own.includes(one))!;
  return [first, s.planted ? fake : second] as const;
};

/** Zimné kúrenie jednej budovy. Druhá zima je tuhšia, ďalej už to nerastie. */
const heating = (s: Station, type: BuildingType, upgrades: UpgradeId[]) =>
  upgrades.includes('warm')
    ? 0
    : Math.max(
        0,
        (type === 'hq' ? RULES.winterGrowth * season(s).year : 0) +
          (s.relics.includes('spring')
            ? 0
            : (type === 'hq' ? RULES.winterHeat : RULES.habitatHeat) - (s.perks.stoves ? 1 : 0)),
      );

/** O koľko energie viac si kúrenie vypýta v najbližšej zime. */
export const winterExtra = (s: Station) =>
  s.buildings
    .filter((b) => b.on && b.built >= 1 && (b.type === 'hq' || b.type === 'habitat'))
    .reduce((sum, b) => sum + heating(s, b.type, b.upgrades), 0);

/** O koľko horšie to s energiou bude v búrke: turbíny brzdia a kúri sa viac. */
export const stormExtra = (s: Station) =>
  s.buildings
    .filter(working)
    .reduce(
      (sum, b) =>
        sum +
        (b.type === 'turbine' && !b.upgrades.includes('stormproof')
          ? output(s, b.type, b.upgrades) / 2
          : ['hq', 'habitat'].includes(b.type) && !b.upgrades.includes('warm')
            ? 1
            : 0),
      0,
    );

export function power(s: Station) {
  let made = (s.perks.shard ? 4 : 0) + (s.relics.includes('reactor') ? 4 : 0);
  let used = s.airing && s.drilled < 1 ? RULES.airing : 0;
  for (const b of s.buildings) {
    if (!working(b)) continue;
    const p = output(s, b.type, b.upgrades);
    if (p > 0) made += p;
    else used -= p;
  }
  /** Pri nedostatku energie všetko pracuje pomalšie a stanica chladne. */
  return { made, used, efficiency: used > made ? made / used : 1 };
}

/** Palivo za sekundu. Generátory pália len toľko, koľko nepokryjú turbíny. */
export function fuelUse(s: Station, extra = 0): number {
  const { made, used } = power(s);
  const running = s.buildings.filter((b) => b.type === 'generator' && working(b));
  const full = running.reduce((sum, b) => sum + output(s, b.type, b.upgrades), 0);
  if (full === 0) return 0;
  const load = Math.min(full, Math.max(0, used + extra - (made - full))) / full;
  return running.reduce((sum, b) => {
    const share = output(s, b.type, b.upgrades) / SPECS.generator.power;
    return sum + load * share * RULES.burn * (b.upgrades.includes('eco') ? 0.5 : 1);
  }, 0);
}

/** Koľko ľudí v budove býva navyše. */
const beds = (b: Building) =>
  (b.type === 'habitat' ? HABITAT_CREW : 0) +
  (b.upgrades.includes('floor') || b.upgrades.includes('command') ? EXTRA_CREW : 0);

export function crew(s: Station) {
  const total =
    s.buildings.reduce<number>((sum, b) => sum + (working(b) ? beds(b) : 0), RULES.crew) +
    (s.relics.includes('bunks') ? 3 : 0) -
    s.gone -
    (s.time < s.sick.until ? s.sick.people : 0);
  const busy = s.buildings.reduce((sum, b) => sum + (b.on ? staffOf(b) : 0), s.asleep);
  return { total, free: total - busy };
}

/** Rýchlosť všetkej práce: energia, zima v budovách a chýbajúci ľudia. */
export function pace(s: Station): number {
  const { total, free } = crew(s);
  const hands = free < 0 ? Math.max(0, total) / (total - free) : 1;
  return power(s).efficiency * hands * (s.warmth < RULES.cold ? 0.5 : 1);
}

export const solved = (s: Station) => s.drilled >= 1;

export const repairCost = (s: Station, b: Building) =>
  Math.ceil(
    (SPECS[b.type].cost || REPAIR_BASE) * b.wear * (upgraded(s, 'workshop', 'spares') ? 0.2 : 0.4),
  );
export function repair(s: Station, id: number): boolean {
  const b = s.buildings.find((one) => one.id === id);
  if (!b || b.wear === 0 || s.material < repairCost(s, b)) return false;
  s.material -= repairCost(s, b);
  b.wear = 0;
  return true;
}

/** Od tohto opotrebenia sa oplatí opravovať. */
export const WORN = 0.6;
export const worn = (s: Station) =>
  s.buildings.filter((b) => b.wear >= WORN).sort((a, b) => b.wear - a.wear);
/** Opraví, na čo je materiál, najprv pokazené. */
export function repairAll(s: Station) {
  for (const b of worn(s)) repair(s, b.id);
}

/** Čo nepotrebuje ľudí, ide postaviť aj vtedy, keď ľudia chýbajú; ubytovňa ich práve pridá. */
export const hasStaff = (s: Station, staff: number) => staff === 0 || crew(s).free >= staff;
/** Druhé vylepšenie tej istej budovy stojí dvojnásobok. */
export const upgradeCost = (b: Building, upgrade: UpgradeId) =>
  UPGRADE_COST[upgrade] * (b.upgrades.length > 0 ? 2 : 1);
/** Koľko vylepšení budova teraz unesie: druhé od prvého nálezu vo vrte, keď sa začnú hromadiť zásoby. */
export const slots = (s: Station) => (s.drilled >= RULES.tremorEvery ? 2 : 1);
export const canUpgrade = (s: Station, b: Building, upgrade: UpgradeId) =>
  b.built >= 1 &&
  b.upgrades.length < slots(s) &&
  !b.upgrades.includes(upgrade) &&
  UPGRADES[b.type].some((one) => one === upgrade) &&
  s.material >= upgradeCost(b, upgrade);
export function improve(s: Station, id: number, upgrade: UpgradeId): boolean {
  const b = s.buildings.find((one) => one.id === id);
  if (!b || !canUpgrade(s, b, upgrade)) return false;
  s.material -= upgradeCost(b, upgrade);
  b.upgrades.push(upgrade);
  return true;
}

/** Bez veliteľstva, heliportu a ubytovne sa žiť nedá, tie vypnúť nejdú. */
export const canSwitch = (s: Station, b: Building) =>
  b.built >= 1 && !['hq', 'pad', 'habitat'].includes(b.type) && (b.on || hasStaff(s, staffOf(b)));
export function toggle(s: Station, id: number): boolean {
  const b = s.buildings.find((one) => one.id === id);
  if (!b || !canSwitch(s, b)) return false;
  b.on = !b.on;
  return true;
}

/** Čo sa pri nedostatku energie vypína skôr: najprv pohodlie, vrt až nakoniec. */
const SPARE: BuildingType[] = ['workshop', 'garage', 'lab', 'mast', 'melter', 'drill'];
/** Vypína budovy, kým energia nevystačí alebo už niet čo vypnúť. */
export function saveEnergy(s: Station) {
  const off = (type: BuildingType) => {
    for (const b of s.buildings) {
      const { made, used } = power(s);
      if (used <= made) return;
      if (b.type === type && b.on && working(b)) b.on = false;
    }
  };
  // Tavič mimo kovu len žerie, hriatie dutiny počká; vrt je posledný.
  if (s.layer !== 1) off('melter');
  for (const type of SPARE) {
    if (type === 'melter' && power(s).used > power(s).made) s.airing = false;
    off(type);
  }
}

const inside = (b: { x: number; z: number; w: number; d: number }, x: number, z: number) =>
  x >= b.x && x < b.x + b.w && z >= b.z && z < b.z + b.d;

export const buildingAt = (s: Station, x: number, z: number) =>
  s.buildings.find((b) => {
    const { w, d } = SPECS[b.type];
    return x >= b.x && x < b.x + w && z >= b.z && z < b.z + d;
  });

/** Vrt a tavič treba najprv odomknúť príbehom. */
export const unlocked = (s: Station, type: BuildingType) =>
  type === 'drill' ? s.sites.anomaly !== 'hidden' : type !== 'melter' || s.perks.plan;

export type PlaceProblem = 'material' | 'crew' | 'taken' | 'terrain' | 'anomaly';

export function placeProblem(
  s: Station,
  type: BuildingType,
  x: number,
  z: number,
): PlaceProblem | null {
  const { w, d, cost, staff } = SPECS[type];
  if (s.material < cost) return 'material';
  if (!hasStaff(s, staff)) return 'crew';
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < d; j++) {
      if (!buildable(x + i + 0.5, z + j + 0.5)) return 'terrain';
      if (buildingAt(s, x + i, z + j) || inside(PARKING, x + i, z + j)) return 'taken';
    }
  }
  const away = distance(x + w / 2, z + d / 2, SITES.anomaly.x, SITES.anomaly.z);
  if ((type === 'drill' || type === 'melter') && (!unlocked(s, type) || away > RULES.drillMax))
    return 'anomaly';
  if (away < RULES.drillMin) return 'taken';
  return null;
}

/** Najbližšie miesto, kam sa budova zmestí; hráč tak nemusí hľadať rovinu po políčkach. */
export function snap(s: Station, type: BuildingType, x: number, z: number): [number, number] {
  const problem = placeProblem(s, type, x, z);
  if (!problem || problem === 'material' || problem === 'crew') return [x, z];
  const reach = problem === 'anomaly' ? RULES.snapFar : RULES.snap;
  let best: [number, number] = [x, z];
  let least = Infinity;
  for (let i = -reach; i <= reach; i++)
    for (let j = -reach; j <= reach; j++) {
      const away = Math.hypot(i, j);
      if (away > reach || away >= least || placeProblem(s, type, x + i, z + j)) continue;
      best = [x + i, z + j];
      least = away;
    }
  return best;
}

export function place(s: Station, type: BuildingType, x: number, z: number): boolean {
  if (!BUILDABLE.some((t) => t === type) || placeProblem(s, type, x, z)) return false;
  s.material -= SPECS[type].cost;
  s.buildings.push(building(s.nextId++, type, x, z, 0));
  return true;
}

export function canRemove(s: Station, id: number): boolean {
  const b = s.buildings.find((one) => one.id === id);
  if (!b || b.type === 'hq' || b.type === 'pad') return false;
  if (b.built < 1) return true;
  if (b.type === 'habitat') return !working(b) || crew(s).free >= beds(b);
  return b.type !== 'garage' || s.vehicles.at(-1)!.mode === 'idle';
}

/** Zbúranie vráti polovicu materiálu, nedokončená stavba celý. */
export const refund = (b: Building) =>
  b.built < 1 ? SPECS[b.type].cost : Math.floor(SPECS[b.type].cost / 2);
export function remove(s: Station, id: number): boolean {
  if (!canRemove(s, id)) return false;
  const b = s.buildings.find((one) => one.id === id)!;
  s.material += refund(b);
  s.buildings = s.buildings.filter((one) => one !== b);
  return true;
}

/** Cesta po voľných políčkach, vyrovnaná na čo najmenej zákrut. */
export function route(
  s: Station,
  from: [number, number],
  to: [number, number],
): [number, number][] {
  const free = (x: number, z: number) => driveable(x, z) && !buildingAt(s, x, z);
  const start = Math.floor(from[1]) * MAP + Math.floor(from[0]);
  const goal = Math.floor(to[1]) * MAP + Math.floor(to[0]);
  const previous = new Map([[start, start]]);
  const queue = [start];
  for (const tile of queue) {
    if (tile === goal) break;
    const x = tile % MAP;
    const z = Math.floor(tile / MAP);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      const next = (z + dz) * MAP + x + dx;
      if (previous.has(next) || !free(x + dx, z + dz)) continue;
      if (dx && dz && (!free(x + dx, z) || !free(x, z + dz))) continue;
      previous.set(next, tile);
      queue.push(next);
    }
  }
  // Zastavaná cesta nesmie hru zablokovať, vozidlo si radšej prejde priamo.
  if (!previous.has(goal)) return [to];
  const points: [number, number][] = [];
  for (let t = goal; t !== start; t = previous.get(t)!)
    points.push([(t % MAP) + 0.5, Math.floor(t / MAP) + 0.5]);
  points.reverse();
  points[points.length ? points.length - 1 : 0] = to;

  const clear = (a: [number, number], b: [number, number]) => {
    const steps = Math.ceil(distance(...a, ...b) * 4);
    for (let i = 1; i < steps; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / steps;
      const z = a[1] + ((b[1] - a[1]) * i) / steps;
      for (const [ox, oz] of [
        [0.6, 0.6],
        [-0.6, 0.6],
        [0.6, -0.6],
        [-0.6, -0.6],
      ] as const)
        if (!free(Math.floor(x + ox), Math.floor(z + oz))) return false;
    }
    return true;
  };
  const smooth: [number, number][] = [];
  let at = from;
  for (let i = 0; i < points.length;) {
    let far = i;
    for (let j = points.length - 1; j > i; j--) {
      if (clear(at, points[j]!)) {
        far = j;
        break;
      }
    }
    at = points[far]!;
    smooth.push(at);
    i = far + 1;
  }
  return smooth;
}

export const idleVehicle = (s: Station) => s.vehicles.find((v) => v.mode === 'idle');

export function send(s: Station, site: SiteId): boolean {
  const v = idleVehicle(s);
  if (!v || site === 'anomaly' || s.sites[site] !== 'found') return false;
  s.sites[site] = 'busy';
  v.mode = 'out';
  v.site = site;
  // Zastaví kúsok pred nálezom, na strane od základne.
  const { x, z } = SITES[site];
  const away = distance(v.x, v.z, x, z);
  v.path = route(s, [v.x, v.z], [x + ((v.x - x) / away) * 1.7, z + ((v.z - z) / away) * 1.7]);
  return true;
}

function drive(s: Station, v: Vehicle) {
  if (v.mode === 'idle') return;
  if (v.mode === 'work') {
    v.timer += STEP;
    if (v.timer < RULES.collect) return;
    v.timer = 0;
    v.mode = 'back';
    s.sites[v.site!] = 'done';
    v.path = route(s, [v.x, v.z], home(v.id));
    return;
  }
  const target = v.path[0];
  if (target) {
    const left = distance(v.x, v.z, ...target);
    const move =
      RULES.speed * (upgraded(s, 'garage', 'engine') ? 1.6 : 1) * (storm(s) ? 0.5 : 1) * STEP;
    if (left <= move) {
      [v.x, v.z] = target;
      v.path.shift();
    } else {
      v.x += ((target[0] - v.x) / left) * move;
      v.z += ((target[1] - v.z) / left) * move;
    }
    return;
  }
  if (v.mode === 'out') {
    v.mode = 'work';
    return;
  }
  const site = v.site!;
  s.material += SITES[site].material;
  s.fuel += SITES[site].fuel;
  // Zhodené zásoby sa neskúmajú a vysielač neskôr nájde ďalšie.
  if (isDrop(site)) s.sites[site] = 'hidden';
  else s.samples.push(site);
  v.site = null;
  v.mode = 'idle';
}

/** Najbližší prílet, alebo null, keď vrtuľník nelieta. */
export function flight(s: Station): number | null {
  const left = RULES.supplyEvery - (s.time % RULES.supplyEvery);
  if (upgraded(s, 'pad', 'lights')) return left;
  const { winter, left: days } = season(s);
  return winter || left >= days ? null : left;
}

function weather(s: Station) {
  if (s.time < s.stormAt) return;
  if (s.time - STEP < s.stormAt) {
    // Búrka zasiahne len pár budov, aby väčšia stanica neznamenala viac opravovania.
    const targets = s.buildings.filter((b) => b.type !== 'hq' && b.built >= 1);
    for (let hits = 0; hits < RULES.stormHits && targets.length > 0; hits++) {
      const [b] = targets.splice(Math.floor(random(s) * targets.length), 1) as [Building];
      b.wear = Math.min(
        1,
        b.wear + (0.35 + 0.65 * random(s)) * RULES.stormWear * (s.perks.radio ? 0.65 : 1),
      );
    }
  }
  if (s.time < s.stormAt + RULES.stormLength) return;
  s.stormAt = s.time + between(s, season(s).winter ? RULES.calmWinter : RULES.calmSummer);
}

/** V zime pristane vrtuľník len na osvetlenom heliporte. */
export const flies = (s: Station) => !season(s).winter || upgraded(s, 'pad', 'lights');

/** Čo vrtuľník naozaj privezie: záleží na stave heliportu a na tom, či nás ústav trestá. */
export function freight(s: Station, cargo: Cargo) {
  // Na pokazený heliport sa dá vyložiť len polovica; nulou by sa hra mohla zaseknúť.
  const cut = s.order !== null && s.order !== 'pretend';
  const share =
    (ready(s, 'pad') ? 1 : 0.5) * (cut ? 0.5 : 1) * (upgraded(s, 'pad', 'bigger') ? 1.4 : 1);
  return { material: CARGO[cargo].material * share, fuel: CARGO[cargo].fuel * share };
}

function supplies(s: Station, before: number) {
  const landed = Math.floor(s.time / RULES.supplyEvery) > Math.floor(before / RULES.supplyEvery);
  if (landed && flies(s)) {
    const { material, fuel } = freight(s, s.cargo);
    s.material += material;
    s.fuel += fuel;
  }
  for (const p of s.parcels) {
    if (s.time < p.at) continue;
    s.material += p.material;
    s.fuel += p.fuel;
  }
  s.parcels = s.parcels.filter((p) => s.time < p.at);
}

/** Prvý balíček: všetky ponuky a len niekoľko náhodných príhod, ktoré zastavia hru. */
function firstDeck(s: Station): CardId[] {
  const stops = EVENTS.filter((id) => !OFFERS.includes(id));
  while (stops.length > RULES.stops) stops.splice(Math.floor(random(s) * stops.length), 1);
  return [...OFFERS, ...stops];
}

function events(s: Station) {
  if (s.offer && s.time >= s.offer.until) s.offer = null;
  // Pri zrýchlení ponuka čaká dlhšie; ďalšia príhoda ju nesmie nahradiť.
  if (s.offer || s.time < s.eventAt || solved(s)) return;
  const guests = talks(s);
  if (guests.length > 0) {
    s.cards.push(guests[Math.floor(random(s) * guests.length)]!);
    s.eventAt = s.time + between(s, RULES.eventGap);
    return;
  }
  const fits = (id: CardId) => FITS[id as (typeof EVENTS)[number]]?.(s) ?? true;
  // Čo hru zastaví, príde najviac raz; opakovať sa smú len ponuky pri okraji.
  if (!s.deck.some(fits)) s.deck = s.dealt ? [...OFFERS] : firstDeck(s);
  s.dealt = true;
  const fitting = s.deck.filter(fits);
  const card = fitting[Math.floor(random(s) * fitting.length)];
  s.deck = s.deck.filter((id) => id !== card);
  if (card && OFFERS.includes(card)) s.offer = { id: card, until: s.time + RULES.offerTime };
  else if (card) s.cards.push(card);
  s.eventAt = s.time + between(s, RULES.eventGap);
}

/** Čo vysielač práve hľadá: najprv signály, potom zhodené zásoby. */
export function searching(s: Station): SiteId | undefined {
  const known = SIGNALS.slice(0, s.layer > 0 ? SIGNALS.length : WAVE);
  const signal = known.find((id) => s.sites[id] === 'hidden');
  if (signal) return signal;
  // Zo zásob najprv to, čoho má stanica menej.
  const drops = s.fuel < s.material ? [...DROPS].reverse() : DROPS;
  return drops.find((id) => s.sites[id] === 'hidden');
}

function research(s: Station, speed: number) {
  const target = searching(s);
  if (target && !storm(s)) {
    const length = isDrop(target) ? RULES.scanSalvage + RULES.scanSparse * s.drops : RULES.scan;
    s.scan +=
      (Math.min(1, ready(s, 'mast')) *
        speed *
        (s.perks.maps ? 1.6 : 1) *
        (upgraded(s, 'mast', 'reach') ? 1.6 : 1) *
        STEP) /
      length;
    if (s.scan >= 1) {
      s.scan = 0;
      s.sites[target] = 'found';
      if (isDrop(target)) s.drops++;
    }
  }
  const sample = s.samples[0];
  if (!sample) return;
  s.analysis +=
    (Math.min(1, ready(s, 'lab')) *
      speed *
      (s.perks.sample ? 1.4 : 1) *
      (upgraded(s, 'lab', 'optics') ? 1.6 : 1) *
      STEP) /
    RULES.analyse;
  if (s.analysis < 1) return;
  s.analysis = 0;
  s.samples.shift();
  s.diary.push(sample);
  s.cards.push(sample);
  // Prvé tri rozbory ukážu, kde vŕtať, druhé tri, ako sa dostať cez kov.
  const done = SIGNALS.filter((id) => s.diary.includes(id)).length;
  if (done === WAVE) {
    s.sites.anomaly = 'found';
    s.diary.push('anomaly');
    s.cards.push('anomaly');
  } else if (done === SIGNALS.length) {
    s.perks.plan = true;
    s.cards.push('plan');
  }
}

/** Prečo vrt stojí, alebo null, ak má ísť. */
export function drillStop(s: Station): 'plan' | 'melter' | null {
  if (s.layer !== 1) return null;
  if (!s.perks.plan) return 'plan';
  return ready(s, 'melter') ? null : 'melter';
}

/** Kto je pripravený, nemusí čakať, kým sa dvere začnú zatvárať samy. */
export function openDoor(s: Station) {
  if (s.doorUntil !== null) s.doorUntil = s.time;
}

/** Rýchlosť vrtu podľa režimu a druhej zmeny. */
const drillRate = (s: Station) =>
  (s.drilling === 'full' ? RULES.fullSpeed : 1) * (s.time < s.shiftUntil ? RULES.shift.speed : 1);

/** Druhá zmena skracuje čakanie, no nesmie hru skrátiť pod `least`. */
export function canShift(s: Station, seconds: number = RULES.shift.seconds): boolean {
  if (s.drilled >= 1 || ready(s, 'drill') <= 0 || drillStop(s) || s.time < s.shiftUntil)
    return false;
  const rest = ((1 - s.drilled) * RULES.drill) / (pace(s) * drillRate(s));
  return s.time + rest - seconds > RULES.shift.least;
}
/** Skôr než v poslednej vrstve sa ponúkne len tomu, kto má materiálu nadbytok; inak by si minul na stavanie. */
export const offerShift = (s: Station) =>
  canShift(s) && s.material >= (s.layer < LAYERS - 1 ? RULES.shift.rich : RULES.shift.material);
export function startShift(s: Station): boolean {
  if (!canShift(s) || s.material < RULES.shift.material) return false;
  s.material -= RULES.shift.material;
  s.shiftUntil = s.time + RULES.shift.seconds;
  return true;
}

/** Prebytok ľudí v poslednej vrstve môže pomôcť s vrtom, inak tam nemajú čo robiť. */
export const offerHands = (s: Station) =>
  s.layer === LAYERS - 1 && crew(s).free >= RULES.hands.free && canShift(s, RULES.hands.seconds);
export function startHands(s: Station): boolean {
  if (!offerHands(s)) return false;
  const { people, seconds } = RULES.hands;
  rest(people, seconds)(s);
  s.shiftUntil = s.time + seconds;
  return true;
}

/** Cesta k ďalšiemu nálezu vo vrte: kde je a o koľko sekúnd tam pri tejto rýchlosti budeme. */
export function nextFind(s: Station): { progress: number; left: number } {
  const from = Math.floor(s.drilled / RULES.tremorEvery) * RULES.tremorEvery;
  const start = Math.max(from, s.layer / LAYERS);
  const end = Math.min(from + RULES.tremorEvery, (s.layer + 1) / LAYERS);
  const rate = pace(s) * drillRate(s);
  return {
    progress: (s.drilled - start) / (end - start),
    left: ((end - s.drilled) * RULES.drill) / rate,
  };
}

/** Čo vŕtanie práve spotrebuje za sekundu. */
export const wearOut = (s: Station) => ({
  bits: s.layer > 0 ? RULES.bits : 0,
  melting: s.layer === 1 ? RULES.melting : 0,
});

function drill(s: Station, speed: number) {
  if (drillStop(s)) return;
  const before = s.drilled;
  const end = (s.layer + 1) / LAYERS;
  const { bits, melting } = wearOut(s);
  const rate =
    drillRate(s) * (s.material < bits * STEP || s.fuel < melting * STEP ? RULES.starved : 1);
  s.material = Math.max(0, s.material - bits * STEP);
  s.fuel = Math.max(0, s.fuel - melting * STEP);
  s.drilled = Math.min(
    end,
    before + (Math.min(1, ready(s, 'drill')) * speed * rate * STEP) / RULES.drill,
  );
  if (s.drilling === 'full') s.strain += (s.drilled - before) / RULES.tremorEvery;
  // Druhá podmienka chráni staršie uložené hry, kde dvojíc bolo viac.
  if (RULES.strays.some((at) => before < at && s.drilled >= at) && s.strays < RULES.strays.length) {
    s.strays++;
    s.cards.push('stray');
  }
  if (s.drilled >= end) {
    s.cards.push((['metal', 'hollow', 'final'] as const)[s.layer]!);
    if (s.layer === 1) s.cards.push('cold');
    if (s.layer < LAYERS - 1) s.layer++;
    return;
  }
  const step = Math.floor(s.drilled / RULES.tremorEvery);
  if (step > Math.floor(before / RULES.tremorEvery)) {
    tremor(s);
    const find = STORY[step - 1]!;
    s.diary.push(find);
    s.cards.push(find);
  }
  const half = Math.floor((s.drilled * 2) / RULES.tremorEvery);
  if (half === Math.floor((before * 2) / RULES.tremorEvery)) return;
  const twist = PLOT[half as keyof typeof PLOT];
  if (twist) s.cards.push(twist);
}

/** Čo sa do skladu nezmestí, prepadne. */
export function fill(s: Station) {
  s.material = Math.min(RULES.store, s.material);
  s.fuel = Math.min(RULES.store, s.fuel);
}

/** Jeden krok simulácie dlhý `STEP`. Kým čaká rozhodnutie, čas stojí. */
export function tick(s: Station) {
  if (s.over || s.trek || s.cards.length > 0) return;
  const before = s.time;
  s.time += STEP;
  weather(s);
  supplies(s, before);

  const { efficiency } = power(s);
  const speed = pace(s);
  fill(s);
  s.fuel = Math.max(0, s.fuel - fuelUse(s) * STEP);
  s.warmth = Math.min(
    100,
    s.warmth +
      (efficiency < 1
        ? -(1 - efficiency) * RULES.cooling * (upgraded(s, 'hq', 'insulated') ? 0.5 : 1)
        : RULES.warming) *
        STEP,
  );
  if (s.warmth <= 0) {
    s.warmth = 0;
    s.over = 'lost';
    return;
  }

  if (efficiency < 1 && s.warmth < RULES.freezing && s.time >= s.freezeAt) {
    s.freezeAt = s.time + RULES.freezeRest;
    s.cards.push('freeze');
  }

  for (const b of s.buildings) {
    if (b.built < 1) b.built = Math.min(1, b.built + STEP / SPECS[b.type].build);
    // Dielňa udržiava len to, čo ešte funguje; pokazené treba opraviť za materiál.
    else if (b.wear > 0 && b.wear < 1)
      b.wear = Math.max(
        0,
        b.wear -
          (Math.min(1, ready(s, 'workshop')) + (s.relics.includes('robot') ? 1 : 0)) *
            RULES.workshop *
            speed *
            STEP,
      );
  }

  const wanted = 1 + ready(s, 'garage') + (s.perks.vehicle ? 1 : 0);
  while (s.vehicles.length < wanted) s.vehicles.push(vehicle(s.vehicles.length));
  if (s.vehicles.length > wanted && s.vehicles.at(-1)!.mode === 'idle') s.vehicles.pop();
  for (const v of s.vehicles) drive(s, v);

  research(s, speed);
  if (s.drilled < 1) drill(s, speed);
  events(s);
  // Bez vrtnej veže nejde výťah, hráč by sa k nim nemal ako dostať.
  if (s.strayUntil !== null && ready(s, 'drill') <= 0) s.strayUntil += STEP;
  if (s.strayUntil !== null && s.time >= s.strayUntil) {
    s.strayUntil = null;
    s.cards.push('late');
  }
  if (s.doorUntil !== null && s.time >= s.doorUntil) {
    s.doorUntil = null;
    s.cards.push('final');
  }
}
