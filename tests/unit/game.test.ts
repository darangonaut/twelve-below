import { describe, expect, it } from 'vitest';
import { act, dogCost, maxFood, moveProblem, newGame } from '@/game/game';
import { findPath, neighbours, passable } from '@/game/map';
import { RULES, type HeroId, type State } from '@/game/rules';
import { play } from '../bot';

const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);
const start = (change: (s: State) => void = () => {}, hero: HeroId = 'olav') => {
  const s = newGame(5, hero);
  change(s);
  return s;
};
const step = (s: State) => neighbours(s.at).find((t) => passable(s.tiles[t]!.kind))!;

describe('mapa', () => {
  it('rovnaké číslo dá rovnakú mapu a pól je vždy dosiahnuteľný', () => {
    expect(newGame(7, 'olav')).toEqual(newGame(7, 'olav'));
    for (const seed of SEEDS) {
      const s = newGame(seed, 'olav');
      expect(findPath(s.base, s.pole, (t) => passable(s.tiles[t]!.kind))).not.toBeNull();
      expect(s.tiles.filter((t) => t.find).length).toBeGreaterThanOrEqual(6);
    }
  });
});

describe('ťah', () => {
  it('presun stojí deň, jedlo a silu psov', () => {
    const s = start();
    const to = step(s);
    const next = act(s, { type: 'move', to });
    expect(next).toMatchObject({ at: to, day: 2, food: s.food - 1, dogs: s.dogs - dogCost(s, to) });
    expect(s.day).toBe(1);
  });

  it('do hôr, ďaleko, s unavenými psami ani na pokraji síl sa ísť nedá', () => {
    const s = start();
    const to = step(s);
    expect(moveProblem(s, s.pole)).toBe('far');
    expect(moveProblem({ ...s, dogs: 0 }, to)).toBe('tired');
    expect(moveProblem({ ...s, weather: 'blizzard', warmth: 3 }, to)).toBe('cold');
    const wall = start((x) => (x.tiles[to]!.kind = 'mountain'));
    expect(moveProblem(wall, to)).toBe('blocked');
    expect(act(wall, { type: 'move', to })).toBe(wall);
  });

  it('táborenie obnoví psy a zahreje', () => {
    const s = start((x) => {
      x.at = step(x);
      x.dogs = 0;
      x.warmth = 2;
    });
    expect(act(s, { type: 'camp' })).toMatchObject({ dogs: 8 - 2, warmth: 5, food: s.food - 1 });
  });

  it('sklad jedlo nevytvára ani nestráca', () => {
    let s = start((x) => (x.at = step(x)));
    const food = s.food;
    s = act(act(s, { type: 'store' }), { type: 'store' });
    expect([s.food, s.tiles[s.at]!.depot]).toEqual([food - 6, 6]);
    s = act({ ...s, food: maxFood(s) - 2 }, { type: 'take' });
    expect([s.food, s.tiles[s.at]!.depot]).toEqual([maxFood(s), 4]);
  });

  it('bez jedla ubúda teplo, až príde záchrana', () => {
    let s = start((x) => {
      x.at = step(x);
      x.food = 0;
    });
    for (let i = 0; i < 3; i++) s = act(s, { type: 'camp' });
    expect(s).toMatchObject({ result: 'cold', warmth: 0, food: 0 });
    expect(act(s, { type: 'camp' })).toBe(s);
  });

  it('po poslednom slnečnom dni príde záchrana, s pólom doma je výhra', () => {
    const late = start((x) => {
      x.at = step(x);
      x.day = RULES.days;
    });
    expect(act(late, { type: 'camp' }).result).toBe('night');
    const back = { ...late, day: 40, poleReached: true };
    expect(act(back, { type: 'move', to: back.base }).result).toBe('home');
  });

  it('karta čaká na rozhodnutie', () => {
    const s = start((x) => {
      x.at = step(x);
      x.card = { type: 'event', id: 'crevasse' };
    });
    expect(act(s, { type: 'camp' })).toBe(s);
    expect(act(s, { type: 'close' })).toBe(s);
    expect(act(s, { type: 'choose', option: 'wait' })).toBe(s);
    expect(act(s, { type: 'choose', option: 'careful' })).toMatchObject({ card: null, day: 2 });
    expect(act(s, { type: 'choose', option: 'jump' }).card?.type).toBe('jump');
  });
});

describe('obťažnosť', () => {
  const wins = (trips: number, hero?: HeroId) =>
    SEEDS.filter((seed) => play(seed, trips, hero).result === 'home').length / SEEDS.length;

  it('sklady pomáhajú: bez nich sa vyhrá málokedy, s dvoma väčšinou', { timeout: 20_000 }, () => {
    const table = [0, 1, 2].map((n) => wins(n));
    if (process.env.BALANCE) {
      const heroes = (['olav', 'runa', 'emil', 'tonka'] as const).map((h) => `${h} ${wins(2, h)}`);
      console.log('sklady 0–2:', table, heroes);
    }
    expect(table[0]).toBeLessThan(0.35);
    expect(table[2]).toBeGreaterThan(0.6);
  });

  it('každá hra sa skončí', () => {
    for (const seed of SEEDS) expect(play(seed, 1).result).not.toBeNull();
  });
});
