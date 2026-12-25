import {
  BUILDABLE,
  HABITAT_CREW,
  MAP,
  PARKING,
  RULES,
  SIGNALS,
  SITES,
  SPECS,
  STEP,
  type BuildingType,
  type SiteId,
} from './data';
import { buildable, distance, driveable } from './ground';

export interface Building {
  id: number;
  type: BuildingType;
  /** Ľavý horný roh v políčkach. */
  x: number;
  z: number;
  /** 0–1, hotové pri 1. */
  built: number;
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

export interface Station {
  version: 3;
  time: number;
  material: number;
  buildings: Building[];
  vehicles: Vehicle[];
  sites: Record<SiteId, 'hidden' | 'found' | 'busy' | 'done'>;
  scan: number;
  /** Vzorky, ktoré čakajú na laboratórium; prvá sa práve skúma. */
  samples: SiteId[];
  analysis: number;
  diary: SiteId[];
  drilled: number;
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

export function newStation(): Station {
  return {
    version: 3,
    time: 0,
    material: RULES.material,
    buildings: [
      { id: 1, type: 'hq', x: 20, z: 20, built: 1 },
      { id: 2, type: 'pad', x: 26, z: 20, built: 1 },
      { id: 3, type: 'generator', x: 16, z: 22, built: 1 },
    ],
    vehicles: [vehicle(0)],
    sites: { cache: 'hidden', wreck: 'hidden', shard: 'hidden', anomaly: 'hidden' },
    scan: 0,
    samples: [],
    analysis: 0,
    diary: [],
    drilled: 0,
    nextId: 4,
  };
}

export const ready = (s: Station, type: BuildingType) =>
  s.buildings.filter((b) => b.type === type && b.built >= 1).length;

export function power(s: Station) {
  let made = 0;
  let used = 0;
  for (const b of s.buildings) {
    if (b.built < 1) continue;
    const p = SPECS[b.type].power;
    if (p > 0) made += p;
    else used -= p;
  }
  /** Pri nedostatku energie všetko pracuje pomalšie, nič sa nevypne. */
  return { made, used, efficiency: used > made ? made / used : 1 };
}

export function crew(s: Station) {
  const total = RULES.crew + ready(s, 'habitat') * HABITAT_CREW;
  const busy = s.buildings.reduce((sum, b) => sum + SPECS[b.type].staff, 0);
  return { total, free: total - busy };
}

export const storm = (s: Station) => s.time % RULES.stormEvery > RULES.stormEvery - RULES.storm;
export const solved = (s: Station) => s.drilled >= 1;

const inside = (b: { x: number; z: number; w: number; d: number }, x: number, z: number) =>
  x >= b.x && x < b.x + b.w && z >= b.z && z < b.z + b.d;

export const buildingAt = (s: Station, x: number, z: number) =>
  s.buildings.find((b) => {
    const { w, d } = SPECS[b.type];
    return x >= b.x && x < b.x + w && z >= b.z && z < b.z + d;
  });

export type PlaceProblem = 'material' | 'crew' | 'taken' | 'terrain' | 'anomaly';

export function placeProblem(
  s: Station,
  type: BuildingType,
  x: number,
  z: number,
): PlaceProblem | null {
  const { w, d, cost, staff } = SPECS[type];
  if (s.material < cost) return 'material';
  if (crew(s).free < staff) return 'crew';
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < d; j++) {
      if (!buildable(x + i + 0.5, z + j + 0.5)) return 'terrain';
      if (buildingAt(s, x + i, z + j) || inside(PARKING, x + i, z + j)) return 'taken';
    }
  }
  const away = distance(x + w / 2, z + d / 2, SITES.anomaly.x, SITES.anomaly.z);
  if (type === 'drill' && (s.sites.anomaly === 'hidden' || away > RULES.drillMax)) return 'anomaly';
  if (away < RULES.drillMin) return 'taken';
  return null;
}

export function place(s: Station, type: BuildingType, x: number, z: number): boolean {
  if (!BUILDABLE.some((t) => t === type) || placeProblem(s, type, x, z)) return false;
  s.material -= SPECS[type].cost;
  s.buildings.push({ id: s.nextId++, type, x, z, built: 0 });
  return true;
}

export function canRemove(s: Station, id: number): boolean {
  const b = s.buildings.find((one) => one.id === id);
  if (!b || b.type === 'hq' || b.type === 'pad') return false;
  if (b.built < 1) return true;
  if (b.type === 'habitat') return crew(s).free >= HABITAT_CREW;
  return b.type !== 'garage' || s.vehicles.at(-1)!.mode === 'idle';
}

/** Zbúranie vráti polovicu materiálu, nedokončená stavba celý. */
export function remove(s: Station, id: number): boolean {
  if (!canRemove(s, id)) return false;
  const b = s.buildings.find((one) => one.id === id)!;
  s.material += b.built < 1 ? SPECS[b.type].cost : Math.floor(SPECS[b.type].cost / 2);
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
    const move = RULES.speed * (storm(s) ? 0.5 : 1) * STEP;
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
  s.material += SITES[v.site!].loot;
  s.samples.push(v.site!);
  v.site = null;
  v.mode = 'idle';
}

/** Jeden krok simulácie dlhý `STEP`. */
export function tick(s: Station) {
  const before = Math.floor(s.time / RULES.supplyEvery);
  s.time += STEP;
  if (Math.floor(s.time / RULES.supplyEvery) > before) s.material += RULES.supply;

  const { efficiency } = power(s);
  for (const b of s.buildings)
    if (b.built < 1) b.built = Math.min(1, b.built + STEP / SPECS[b.type].build);

  const wanted = 1 + ready(s, 'garage');
  while (s.vehicles.length < wanted) s.vehicles.push(vehicle(s.vehicles.length));
  if (s.vehicles.length > wanted && s.vehicles.at(-1)!.mode === 'idle') s.vehicles.pop();
  for (const v of s.vehicles) drive(s, v);

  const signal = SIGNALS.find((id) => s.sites[id] === 'hidden');
  if (signal && !storm(s)) {
    s.scan += (ready(s, 'mast') * efficiency * STEP) / RULES.scan;
    if (s.scan >= 1) {
      s.scan = 0;
      s.sites[signal] = 'found';
    }
  }

  if (s.samples.length > 0) {
    s.analysis += (ready(s, 'lab') * efficiency * STEP) / RULES.analyse;
    if (s.analysis >= 1) {
      s.analysis = 0;
      s.diary.push(s.samples.shift()!);
      // Až tri rozbory dokopy ukážu, odkiaľ signál vychádza.
      if (s.diary.length === SIGNALS.length) {
        s.sites.anomaly = 'found';
        s.diary.push('anomaly');
      }
    }
  }

  if (s.drilled < 1)
    s.drilled = Math.min(1, s.drilled + (ready(s, 'drill') * efficiency * STEP) / RULES.drill);
}
