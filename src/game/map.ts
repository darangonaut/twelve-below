import { random } from './random';
import { FINDS, RULES, type Kind, type Tile } from './rules';

const { columns, rows } = RULES;
/** Stĺpec, v ktorom stojí pohorie. */
export const RANGE = Math.floor(columns / 2);
export const columnOf = (tile: number) => tile % columns;
export const rowOf = (tile: number) => Math.floor(tile / columns);

/** Šesť susedov; nepárne rady sú posunuté o pol políčka doprava. */
export function neighbours(tile: number): number[] {
  const c = columnOf(tile);
  const r = rowOf(tile);
  const shift = r % 2;
  return [
    [c + 1, r],
    [c - 1, r],
    [c + shift, r - 1],
    [c + shift - 1, r - 1],
    [c + shift, r + 1],
    [c + shift - 1, r + 1],
  ]
    .filter(([x, y]) => x! >= 0 && x! < columns && y! >= 0 && y! < rows)
    .map(([x, y]) => y! * columns + x!);
}

export const passable = (kind: Kind) => kind !== 'mountain' && kind !== 'sea';

/** Najkratšia cesta cez políčka, ktoré `open` pustí; bez štartu. */
export function findPath(
  from: number,
  to: number,
  open: (tile: number) => boolean,
): number[] | null {
  const previous = new Map<number, number>([[from, from]]);
  const queue = [from];
  for (const tile of queue) {
    if (tile === to) {
      const path: number[] = [];
      for (let t = to; t !== from; t = previous.get(t)!) path.push(t);
      return path.reverse();
    }
    for (const next of neighbours(tile)) {
      if (previous.has(next) || !open(next)) continue;
      previous.set(next, tile);
      queue.push(next);
    }
  }
  return null;
}

/** More vľavo, uprostred pohorie s dvoma priechodmi, vpravo plošina s pólom. */
function build(rng: { rng: number }) {
  const int = (max: number) => Math.floor(random(rng) * max);
  const base = (3 + int(3)) * columns + 1;
  const pole = (1 + int(rows - 2)) * columns + columns - 2;
  const glacierPass = int(rows / 2);
  const crackPass = rows / 2 + int(rows / 2);
  const tiles = Array.from({ length: columns * rows }, (_, i): Tile => {
    const c = columnOf(i);
    const r = rowOf(i);
    const roll = random(rng);
    let kind: Kind =
      roll < 0.09 ? 'mountain' : roll < 0.2 ? 'crevasse' : roll < 0.3 ? 'glacier' : 'snow';
    if (c === 0) kind = 'sea';
    if (c === RANGE || (c === RANGE + 1 && roll < 0.35) || (c === RANGE - 1 && roll > 0.8)) {
      kind = 'mountain';
      if (Math.abs(r - glacierPass) < 1) kind = 'glacier';
      if (Math.abs(r - crackPass) < 1) kind = 'crevasse';
    }
    return { kind, seen: false, find: null, depot: null };
  });
  for (const tile of [base, pole, ...neighbours(base)]) {
    if (tiles[tile]!.kind !== 'sea') tiles[tile]!.kind = 'snow';
  }
  return { tiles, base, pole };
}

export function createMap(rng: { rng: number }) {
  for (;;) {
    const map = build(rng);
    const open = (tile: number) => passable(map.tiles[tile]!.kind);
    if (!findPath(map.base, map.pole, open)) continue;
    // Objavy len tam, kam sa dá dôjsť. Ryby a veľryba patria k pobrežiu.
    const free = map.tiles
      .map((_, i) => i)
      .filter(
        (i) =>
          map.tiles[i]!.kind === 'snow' &&
          i !== map.base &&
          i !== map.pole &&
          !neighbours(map.base).includes(i) &&
          findPath(map.base, i, open),
      );
    for (const find of FINDS) {
      const coastal = find === 'fishing' || find === 'whale' || find === 'penguins';
      const places = free.filter((i) => (coastal ? columnOf(i) < 5 : columnOf(i) > 3));
      if (places.length === 0) continue;
      const place = places[Math.floor(random(rng) * places.length)]!;
      map.tiles[place]!.find = find;
      free.splice(free.indexOf(place), 1);
    }
    return map;
  }
}
