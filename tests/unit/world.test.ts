import { describe, expect, it } from 'vitest';
import { gameData } from '@/data';
import { findPath, knownPassable } from '@/engine/pathfinding';
import { TERRAINS, generateWorld, knownWorld, tileX, tileY } from '@/engine';

const { balance } = gameData;

describe('svet', () => {
  it('rovnaký seed dá rovnaký svet, iný seed iný', () => {
    expect(generateWorld(balance, 1911)).toEqual(generateWorld(balance, 1911));
    expect(generateWorld(balance, 1911).terrain).not.toEqual(generateWorld(balance, 1912).terrain);
  });

  it('má 64 × 64 políčok, všetky štyri terény a dosiahnuteľný pól z každého pristátia', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const world = generateWorld(balance, seed);
      expect(world.terrain).toHaveLength(64 * 64);
      expect(new Set(world.terrain).size).toBe(TERRAINS.length);
      world.explored.fill(1);
      for (const site of world.sites) {
        expect(world.passable[site]).toBe(1);
        expect(findPath(world, balance, site, world.pole), `seed ${seed}`).not.toBeNull();
      }
    }
  });
});

describe('hľadanie trasy', () => {
  it('nevedie nepriechodným terénom ani cez zovretý roh', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const world = generateWorld(balance, seed);
      world.explored.fill(1);
      const { path } = findPath(world, balance, world.sites[0]!, world.pole)!;
      let from = world.sites[0]!;
      for (const to of path) {
        const dx = tileX(world, to) - tileX(world, from);
        const dy = tileY(world, to) - tileY(world, from);
        expect(Math.max(Math.abs(dx), Math.abs(dy))).toBe(1);
        expect(world.passable[to]).toBe(1);
        if (dx !== 0 && dy !== 0)
          expect(world.passable[from + dx] || world.passable[from + dy * world.width]).toBeTruthy();
        from = to;
      }
    }
  });

  it('nepozná prekážky, ktoré výprava ešte nevidela', () => {
    const world = generateWorld(balance, 5);
    const hidden = world.passable.findIndex((p, i) => p === 0 && world.explored[i] === 0);
    expect(knownPassable(world, hidden)).toBe(true);
    world.explored[hidden] = 1;
    expect(knownPassable(world, hidden)).toBe(false);
  });
});

it('na začiatku je zakreslené pohorie, ale nie osamelé štíty ani ľadovce', () => {
  const world = knownWorld(gameData, 1, 1);
  const count = (terrain: string, explored: number) =>
    world.terrain.filter((t, i) => TERRAINS[t] === terrain && world.explored[i] === explored)
      .length;
  expect(count('mountain', 1)).toBeGreaterThan(150);
  expect(count('mountain', 0)).toBeGreaterThan(0);
  expect(count('glacier', 1)).toBe(0);
});
