import type { Balance } from '@/data';
import { clamp, hash2, noise2 } from './random';
import { TERRAINS, type Terrain, type World } from './types';

const T = Object.fromEntries(TERRAINS.map((t, i) => [t, i])) as Record<Terrain, number>;

export const terrainAt = (world: World, tile: number): Terrain => TERRAINS[world.terrain[tile]!]!;
export const tileX = (world: World, tile: number) => tile % world.width;
export const tileY = (world: World, tile: number) => Math.floor(tile / world.width);

/** Vzdušná vzdialenosť v políčkach. */
export function tileDistance(world: World, a: number, b: number): number {
  const dx = tileX(world, a) - tileX(world, b);
  const dy = tileY(world, a) - tileY(world, b);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Susedia vrátane uhlopriečok; medzi dvoma nepriechodnými rohmi sa prejsť nedá. */
export function neighbours(
  world: World,
  tile: number,
  open: (tile: number) => boolean,
): { tile: number; diagonal: boolean }[] {
  const { width, height } = world;
  const x = tile % width;
  const y = Math.floor(tile / width);
  const result: { tile: number; diagonal: boolean }[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      if (!open(next)) continue;
      const diagonal = dx !== 0 && dy !== 0;
      if (diagonal && !open(y * width + nx) && !open(ny * width + x)) continue;
      result.push({ tile: next, diagonal });
    }
  }
  return result;
}

function connected(world: World): boolean {
  const seen = new Uint8Array(world.terrain.length);
  const queue = [world.pole];
  seen[world.pole] = 1;
  for (let i = 0; i < queue.length; i++) {
    for (const n of neighbours(world, queue[i]!, (t) => world.passable[t] === 1)) {
      if (!seen[n.tile]) {
        seen[n.tile] = 1;
        queue.push(n.tile);
      }
    }
  }
  return world.sites.every((site) => seen[site]);
}

/**
 * Pobrežie dole, ľadová plošina, naprieč pohorie s tromi ľadovcami ako jedinými
 * priechodmi, za ním náhorná plošina s pólom.
 */
function build(balance: Balance, seed: number): World {
  const size = balance.map.size;
  const count = size * size;
  const world: World = {
    width: size,
    height: size,
    terrain: new Array<number>(count).fill(T.ice),
    elevation: new Array<number>(count).fill(0),
    passable: new Array<number>(count).fill(1),
    difficulty: new Array<number>(count).fill(1),
    risk: new Array<number>(count).fill(0),
    explored: new Array<number>(count).fill(0),
    pole: 0,
    sites: [],
  };
  const round = (value: number, digits: number) => Number(value.toFixed(digits));
  const coastY = (x: number) => Math.round(55 + noise2(x, 0, 9, seed + 1) * 6);
  const rangeY = (x: number) =>
    30 + (noise2(x, 0, 12, seed + 2) - 0.5) * 9 + (x - 32) * (hash2(1, 1, seed) - 0.5) * 0.3;
  const rangeHalf = (x: number) => 2.6 + noise2(x, 7, 7, seed + 3) * 1.8;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const rough = noise2(x, y, 5, seed + 4);
      const fine = hash2(x, y, seed + 5);
      const offset = y - rangeY(x);
      const half = rangeHalf(x);
      if (y > coastY(x)) {
        world.terrain[i] = T.coast;
        world.passable[i] = 0;
      } else if (y > coastY(x) - 2) {
        world.terrain[i] = T.coast;
        world.elevation[i] = Math.round(5 + fine * 30);
        world.difficulty[i] = round(1.05 + rough * 0.3, 2);
        world.risk[i] = 0.03;
      } else if (Math.abs(offset) <= half) {
        const height = 1 - Math.abs(offset) / (half + 1);
        world.terrain[i] = T.mountain;
        world.elevation[i] = Math.round(1500 + height * 2200 + fine * 500);
        world.passable[i] = fine < 0.14 ? 1 : 0;
        world.difficulty[i] = round(3 + rough, 2);
        world.risk[i] = round(0.5 + fine * 0.3, 2);
      } else if (offset > half) {
        // Šelfový ľad pred pohorím; trhlinové polia tam, kde je šum najvyšší.
        const crevassed = clamp((noise2(x, y, 6, seed + 6) - 0.62) * 2.5, 0, 0.5);
        world.elevation[i] = Math.round(40 + rough * 90);
        world.difficulty[i] = round(0.95 + rough * 0.35 + crevassed * 0.6, 2);
        world.risk[i] = round(0.02 + crevassed, 2);
      } else {
        world.elevation[i] = Math.round(2300 + rough * 700);
        world.difficulty[i] = round(1.05 + rough * 0.45, 2);
        world.risk[i] = round(0.02 + clamp((rough - 0.75) * 0.6, 0, 0.15), 2);
      }
      // Osamelé skalné štíty (nunataky) mimo pohoria.
      if (
        world.terrain[i] === T.ice &&
        noise2(x, y, 3, seed + 8) > 0.86 &&
        y < coastY(x) - 4 &&
        y > 12
      ) {
        world.terrain[i] = T.mountain;
        world.passable[i] = 0;
        world.elevation[i] = world.elevation[i]! + 900;
        world.difficulty[i] = 3;
        world.risk[i] = 0.5;
      }
    }
  }

  // Ľadovce: každý inak strmý a rozpraskaný. Poradie vlastností sa mieša podľa seedu.
  const kinds = [
    { difficulty: 1.45, risk: 0.55 },
    { difficulty: 1.9, risk: 0.22 },
    { difficulty: 1.65, risk: 0.38 },
  ];
  const shift = Math.floor(hash2(2, 2, seed) * 3);
  [13, 32, 51].forEach((centre, g) => {
    const kind = kinds[(g + shift) % 3]!;
    let x = centre + Math.round((hash2(g, 3, seed) - 0.5) * 9);
    const bottom = Math.min(size - 1, Math.ceil(rangeY(x) + rangeHalf(x)) + 3);
    const top = Math.max(0, Math.floor(rangeY(x) - rangeHalf(x)) - 3);
    for (let y = bottom; y >= top; y--) {
      const progress = (bottom - y) / (bottom - top);
      for (let dx = 0; dx <= 1; dx++) {
        const i = y * size + clamp(x + dx, 0, size - 1);
        const fine = hash2(x + dx, y, seed + 9);
        world.terrain[i] = T.glacier;
        world.passable[i] = 1;
        world.elevation[i] = Math.round(120 + progress * 2300);
        world.difficulty[i] = round(kind.difficulty + (fine - 0.5) * 0.4, 2);
        world.risk[i] = round(clamp(kind.risk + (fine - 0.5) * 0.2, 0.05, 0.9), 2);
      }
      const turn = hash2(g, y, seed + 10);
      x = clamp(x + (turn < 0.28 ? -1 : turn > 0.72 ? 1 : 0), 2, size - 4);
    }
  });

  const poleX = 27 + Math.floor(hash2(4, 4, seed) * 11);
  const poleY = 7 + Math.floor(hash2(5, 5, seed) * 3);
  world.pole = poleY * size + poleX;
  world.passable[world.pole] = 1;

  world.sites = [12, 32, 52].map((centre, s) => {
    const x = centre + Math.round((hash2(s, 6, seed) - 0.5) * 8);
    return coastY(x) * size + x;
  });
  return world;
}

export function generateWorld(balance: Balance, seed: number): World {
  // Nunatak môže ojedinele zatarasiť priechod; vtedy sa skúsi odvodený seed.
  for (let attempt = 0; attempt < 50; attempt++) {
    const world = build(balance, seed + attempt * 7919);
    if (connected(world)) return world;
  }
  throw new Error(`Svet pre seed ${seed} sa nepodarilo vytvoriť`);
}

/** Odkryje okolie; vysoké štíty vidno o dve políčka ďalej. Vráti novoodkryté políčka. */
export function reveal(world: World, centre: number, radius: number): number[] {
  const found: number[] = [];
  const cx = tileX(world, centre);
  const cy = tileY(world, centre);
  const reach = Math.ceil(radius) + 2;
  for (let y = Math.max(0, cy - reach); y <= Math.min(world.height - 1, cy + reach); y++) {
    for (let x = Math.max(0, cx - reach); x <= Math.min(world.width - 1, cx + reach); x++) {
      const i = y * world.width + x;
      if (world.explored[i]) continue;
      const distance = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      const visibleFrom = terrainAt(world, i) === 'mountain' ? radius + 2 : radius;
      if (distance <= visibleFrom + 0.5) {
        world.explored[i] = 1;
        found.push(i);
      }
    }
  }
  return found;
}

/** Menšie skupiny štítov na mapách skorších výprav nie sú. */
const SKETCHED_RANGE_TILES = 25;

/** Zakreslí hlavné pohorie; osamelé štíty a ľadovce ostávajú neznáme. */
export function sketchRange(world: World): void {
  const isMountain = (tile: number) => terrainAt(world, tile) === 'mountain';
  const seen = new Uint8Array(world.terrain.length);
  for (let start = 0; start < world.terrain.length; start++) {
    if (seen[start] || !isMountain(start)) continue;
    seen[start] = 1;
    const range = [start];
    for (let i = 0; i < range.length; i++) {
      for (const { tile } of neighbours(world, range[i]!, isMountain)) {
        if (seen[tile]) continue;
        seen[tile] = 1;
        range.push(tile);
      }
    }
    if (range.length >= SKETCHED_RANGE_TILES) for (const tile of range) world.explored[tile] = 1;
  }
}
