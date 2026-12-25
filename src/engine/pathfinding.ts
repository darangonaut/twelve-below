import type { Balance } from '@/data';
import type { World } from './types';
import { neighbours, tileDistance } from './world';

/** Hráč (a teda aj plánovač) vie len to, čo je preskúmané. */
export const knownPassable = (world: World, tile: number) =>
  world.explored[tile] === 0 || world.passable[tile] === 1;

export const legKm = (balance: Balance, diagonal: boolean) =>
  balance.map.kmPerTile * (diagonal ? Math.SQRT2 : 1);

/** Náročnosť kroku podľa skutočného terénu vrátane stúpania. Delí sa ňou rýchlosť. */
export function legDifficulty(world: World, balance: Balance, from: number, to: number): number {
  const climb = Math.max(0, world.elevation[to]! - world.elevation[from]!);
  const average = (world.difficulty[from]! + world.difficulty[to]!) / 2;
  return average + (climb / 1000) * balance.pathfinding.climbPerKm;
}

/** Odhad náročnosti kroku len z toho, čo výprava pozná. */
export function knownLegDifficulty(
  world: World,
  balance: Balance,
  from: number,
  to: number,
): number {
  const p = balance.pathfinding;
  if (world.explored[from] && world.explored[to]) return legDifficulty(world, balance, from, to);
  const one = (tile: number) =>
    world.explored[tile] ? world.difficulty[tile]! : p.unknownDifficulty;
  return (one(from) + one(to)) / 2;
}

const knownRisk = (world: World, balance: Balance, tile: number) =>
  world.explored[tile] ? world.risk[tile]! : balance.pathfinding.unknownRisk;

/** Binárna halda s poradím podľa ceny a potom indexu, aby bol výsledok vždy rovnaký. */
class Heap {
  private items: { tile: number; score: number }[] = [];
  get size() {
    return this.items.length;
  }
  private less(a: number, b: number) {
    const x = this.items[a]!;
    const y = this.items[b]!;
    return x.score < y.score || (x.score === y.score && x.tile < y.tile);
  }
  private swap(a: number, b: number) {
    [this.items[a], this.items[b]] = [this.items[b]!, this.items[a]!];
  }
  push(tile: number, score: number) {
    this.items.push({ tile, score });
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.less(i, parent)) break;
      this.swap(i, parent);
      i = parent;
    }
  }
  pop(): number {
    const top = this.items[0]!.tile;
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      let i = 0;
      for (;;) {
        let smallest = i;
        for (const child of [2 * i + 1, 2 * i + 2]) {
          if (child < this.items.length && this.less(child, smallest)) smallest = child;
        }
        if (smallest === i) break;
        this.swap(i, smallest);
        i = smallest;
      }
    }
    return top;
  }
}

/** A* nad známou mapou. Vráti políčka bez štartu, alebo null, ak cesta neexistuje. */
export function findPath(
  world: World,
  balance: Balance,
  start: number,
  goal: number,
): { path: number[]; cost: number } | null {
  if (start === goal) return { path: [], cost: 0 };
  if (!knownPassable(world, goal)) return null;
  const { riskWeight } = balance.pathfinding;
  const cost = new Float64Array(world.terrain.length).fill(Infinity);
  const previous = new Int32Array(world.terrain.length).fill(-1);
  const closed = new Uint8Array(world.terrain.length);
  const heuristic = (tile: number) =>
    tileDistance(world, tile, goal) * balance.map.kmPerTile * 0.95;
  const open = new Heap();
  cost[start] = 0;
  open.push(start, heuristic(start));
  while (open.size > 0) {
    const current = open.pop();
    if (closed[current]) continue;
    closed[current] = 1;
    if (current === goal) {
      const path: number[] = [];
      for (let t = goal; t !== start; t = previous[t]!) path.push(t);
      return { path: path.reverse(), cost: cost[goal]! };
    }
    for (const n of neighbours(world, current, (t) => knownPassable(world, t))) {
      if (closed[n.tile]) continue;
      const step =
        legKm(balance, n.diagonal) *
        knownLegDifficulty(world, balance, current, n.tile) *
        (1 + knownRisk(world, balance, n.tile) * riskWeight);
      const total = cost[current]! + step;
      if (total < cost[n.tile]!) {
        cost[n.tile] = total;
        previous[n.tile] = current;
        open.push(n.tile, total + heuristic(n.tile));
      }
    }
  }
  return null;
}

/** Trasa cez všetky body po poradí. */
export function planRoute(
  world: World,
  balance: Balance,
  start: number,
  waypoints: number[],
): { path: number[]; cost: number } | null {
  const path: number[] = [];
  let cost = 0;
  let from = start;
  for (const waypoint of waypoints) {
    const part = findPath(world, balance, from, waypoint);
    if (!part) return null;
    path.push(...part.path);
    cost += part.cost;
    from = waypoint;
  }
  return { path, cost };
}
