/**
 * Deterministická náhodnosť (Mulberry32, prevzaté z Civilis). Iba celočíselné operácie,
 * takže výsledok je rovnaký vo všetkých prehliadačoch. Stav PRNG žije v stave hry.
 */
export function normalizeSeed(seed: number): number {
  return Math.trunc(seed) >>> 0 || 1;
}

/** Posunie PRNG v `holder` a vráti číslo v [0, 1). */
export function random(holder: { rng: number }): number {
  holder.rng = (holder.rng + 0x6d2b79f5) >>> 0;
  let t = holder.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Bezstavový hash súradníc do [0, 1). */
export function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ normalizeSeed(seed);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Hladký šum v [0, 1) s danou veľkosťou bunky. */
export function noise2(x: number, y: number, cell: number, seed: number): number {
  const gx = x / cell;
  const gy = y / cell;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = hash2(ix, iy, seed) * (1 - sx) + hash2(ix + 1, iy, seed) * sx;
  const bottom = hash2(ix, iy + 1, seed) * (1 - sx) + hash2(ix + 1, iy + 1, seed) * sx;
  return top * (1 - sy) + bottom * sy;
}

export const clamp = (value: number, min: number, max: number) =>
  value < min ? min : value > max ? max : value;
