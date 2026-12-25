import { BASE_RADIUS, CENTRE, DIG_RADIUS, MAP, SITES } from './data';

function hash(x: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise(x: number, z: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const fx = ease(x - x0);
  const fz = ease(z - z0);
  const near = hash(x0, z0) * (1 - fx) + hash(x0 + 1, z0) * fx;
  const far = hash(x0, z0 + 1) * (1 - fx) + hash(x0 + 1, z0 + 1) * fx;
  return near * (1 - fz) + far * fz;
}

export const distance = (ax: number, az: number, bx: number, bz: number) =>
  Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));

/** Vzdialenosť od úsečky základňa → miesto; po nej vedie zjazdná dolina. */
function fromTrail(x: number, z: number, site: { x: number; z: number }): number {
  const dx = site.x - CENTRE.x;
  const dz = site.z - CENTRE.z;
  const t = Math.min(
    1,
    Math.max(0, ((x - CENTRE.x) * dx + (z - CENTRE.z) * dz) / (dx * dx + dz * dz)),
  );
  return distance(x, z, CENTRE.x + dx * t, CENTRE.z + dz * t);
}

/** Je bod na rovine, kde sa dá stavať? */
export const buildable = (x: number, z: number) =>
  distance(x, z, CENTRE.x, CENTRE.z) <= BASE_RADIUS ||
  distance(x, z, SITES.anomaly.x, SITES.anomaly.z) <= DIG_RADIUS;

/** Výška terénu: rovina na základni, v dolinách a pri nálezoch, inde kopce. */
export function height(x: number, z: number): number {
  let away = distance(x, z, CENTRE.x, CENTRE.z) - BASE_RADIUS;
  away = Math.min(away, distance(x, z, SITES.anomaly.x, SITES.anomaly.z) - DIG_RADIUS);
  for (const site of Object.values(SITES)) {
    away = Math.min(away, fromTrail(x, z, site) - 2, distance(x, z, site.x, site.z) - 3);
  }
  const t = Math.min(1, Math.max(0, away / 5));
  if (t === 0) return 0;
  const ridge = 1 - Math.abs(2 * noise(x * 0.17 + 9, z * 0.17 + 4) - 1);
  return t * t * (3 - 2 * t) * (0.8 + 5.5 * ridge * ridge + 1.6 * noise(x * 0.5, z * 0.5));
}

/** Zjazdné políčka sa nemenia, stačí ich spočítať raz. */
const flat = Array.from(
  { length: MAP * MAP },
  (_, i) => height((i % MAP) + 0.5, Math.floor(i / MAP) + 0.5) < 0.6,
);
export const driveable = (x: number, z: number) =>
  x >= 0 && z >= 0 && x < MAP && z < MAP && flat[z * MAP + x]!;
