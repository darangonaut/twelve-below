import { help } from '@/ui/texts';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  TREK,
  nextPair,
  stockLeft,
  passage,
  warmth,
  depth,
  available,
  pathHome,
  closeTrek,
  startTrek,
  step,
  targets,
  trekProblem,
  wayBack,
  type Explorer,
  type RoomKind,
} from '@/game/trek';
import { NEWS } from '@/ui/texts';
import { newStation, tick, type Station } from '@/game/station';

let s: Station;
beforeEach(() => {
  s = newStation(5);
  s.buildings.push({
    id: 90,
    type: 'drill',
    x: 0,
    z: 0,
    built: 1,
    wear: 0,
    on: true,
    upgrades: [],
  });
  s.traitor = 'nina';
  s.diary.push('crew');
});
/** Všetky miestnosti budú rovnaké, aby výsledok nezávisel od náhody. */
const go = (team: [Explorer, Explorer], kind: RoomKind = 'hall') => {
  expect(startTrek(s, team, 'spring', false)).toBe(true);
  for (const room of s.trek!.rooms.slice(1, -1)) room.kind = kind;
};
/** Rovno stredom chodby až k cieľu. */
const middle = () =>
  s.trek!.rooms.flatMap((room, id) => (room.row === 1 && id > 0 ? [id] : [])).sort((a, b) => a - b);

describe('zostup', () => {
  it('bez vrtu, paliva alebo oddychu sa nejde', () => {
    expect(trekProblem(s)).toBeNull();
    s.fuel = TREK.fuel - 1;
    expect(trekProblem(s)).toBe('fuel');
    s.buildings.pop();
    expect(trekProblem(s)).toBe('drill');
    expect(startTrek(s, ['eva', 'karol'], 'spring', false)).toBe(false);
  });

  it('kto odišiel, nejde, a dvakrát ten istý tiež nie', () => {
    s.left.push('karol');
    expect(startTrek(s, ['eva', 'karol'], 'spring', false)).toBe(false);
    expect(startTrek(s, ['eva', 'eva'], 'spring', false)).toBe(false);
  });

  it('čas stanice počas zostupu stojí', () => {
    go(['eva', 'karol']);
    const before = s.time;
    tick(s);
    expect(s.time).toBe(before);
  });

  it('cieľ sa prinesie domov a druhý raz sa už neponúka', () => {
    go(['eva', 'karol'], 'warm');
    const path = middle();
    for (const id of path) expect(step(s, id)).toBe(true);
    expect(wayBack(s.trek!)).toBe(path.length);
    for (const id of [...path.slice(0, -1).reverse(), 0]) step(s, id);
    expect(s.trek!.done).toBe('home');
    expect(s.relics).toEqual(['spring']);
    expect(targets(s)).not.toContain('spring');
    closeTrek(s);
    // Druhá dvojica nemusí oddychovať, počká len na výťah.
    expect(available(s)).toEqual(['nina', 'oskar']);
    expect([trekProblem(s), nextPair(s)]).toEqual(['rest', TREK.lift]);
    s.time += TREK.lift;
    expect(trekProblem(s)).toBeNull();
    s.restUntil.nina = s.time + 10;
    expect(trekProblem(s)).toBe('rest');
  });

  it('bez tepla prídu o náklad a chvíľu chýbajú, nikto nezomrie', () => {
    go(['eva', 'karol'], 'crates');
    s.trek!.heat = 1;
    const before = s.material;
    step(s, 1);
    expect([s.trek!.done, s.material, s.sick?.people]).toEqual(['cold', before, TREK.lost.people]);
  });

  it('po prvom zostupe sa za cieľom niekedy zasype chodba, no iná cesta ostane vždy', () => {
    const fell = { first: 0, later: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      s.rng = seed;
      s.treks = seed % 2;
      s.trek = null;
      s.restUntil = {};
      s.fuel = 100;
      go(['eva', 'karol'], 'warm');
      for (const id of middle()) step(s, id);
      const t = s.trek!;
      if (t.news.includes('collapse')) {
        fell[s.treks > 0 ? 'later' : 'first']++;
        expect(wayBack(t)).toBe(Infinity);
      }
      expect(pathHome(t, false).at(-1)).toBe(0);
    }
    expect(fell.first).toBe(0);
    expect(fell.later).toBeGreaterThan(5);
    expect(fell.later).toBeLessThan(25);
  });

  it('chodby k zatúlaným dvojiciam sú také, ako hovorí karta', () => {
    const kinds = [1, 2].map((nth) => {
      s.trek = null;
      s.restUntil = {};
      s.fuel = 100;
      s.strays = nth;
      s.strayUntil = s.time + 100;
      startTrek(s, ['eva', 'karol'], 'people', false);
      const list = s.trek!.rooms.map((room) => room.kind);
      s.trek!.heat = 50;
      for (const room of s.trek!.rooms) if (room.kind !== 'relic') room.kind = 'hall';
      for (const id of middle()) step(s, id);
      return { list, fell: s.trek!.news.includes('collapse') };
    });
    expect(kinds.map(({ fell }) => fell)).toEqual([false, true]);
    expect(kinds[0]!.list.filter((kind) => kind === 'rubble')).toHaveLength(6);
    expect(kinds[1]!.list.filter((kind) => kind === 'gap')).toHaveLength(6);
  });

  it('zradca prereže lano, nevinná dvojica sa vráti celá', () => {
    const cuts = Array.from({ length: 30 }, (_, seed) => {
      s.rng = seed;
      s.trek = null;
      go(['eva', 'nina']);
      for (const id of middle().slice(0, 2)) step(s, id);
      s.fuel = 100;
      return s.trek!.cut;
    });
    // Neprezradí sa zakaždým, pokojný zostup teda nikoho neočistí.
    expect(new Set(cuts).size).toBe(2);
    s.trek = null;
    go(['eva', 'karol']);
    for (const id of middle().slice(0, 2)) step(s, id);
    expect(s.trek!.cut).toBe(false);
  });

  it('Karolovi závaly neberú teplo, hlasu rozumie len Eva', () => {
    go(['karol', 'nina'], 'rubble');
    let before = s.trek!.heat;
    step(s, 1);
    expect(before - s.trek!.heat).toBe(1);
    s.trek = null;
    go(['karol', 'oskar'], 'voice');
    step(s, 1);
    expect(s.trek!.trust).toBe(0);
    s.trek = null;
    go(['eva', 'oskar'], 'voice');
    before = s.trek!.trust;
    step(s, 1);
    expect(s.trek!.trust).toBe(before + 1);
  });
});

it('zabudnutý sklad sa každou návštevou míňa', () => {
  const s = newStation(5);
  const yields = [0, 1, 2].map((stocks) => stockLeft({ ...s, stocks }).material);
  expect(yields).toEqual([TREK.stock.material, 25, 13]);
});

it('s človekom na rukách neberú zásoby a hra to ani netvrdí', () => {
  s.fuel = 100;
  expect(startTrek(s, ['eva', 'nina'], 'stock', false)).toBe(true);
  const t = s.trek!;
  t.target = 'people';
  t.hasRelic = true;
  const next = t.rooms[0]!.links[0]!;
  for (const kind of ['rubble', 'gap', 'crates', 'barrels'] as const) {
    Object.assign(t.rooms[next]!, { kind, visited: false });
    Object.assign(t, { at: 0, heat: 20 });
    step(s, next);
    expect([t.material, t.fuel]).toEqual([0, 0]);
    expect(t.news.map((one) => NEWS[one](t)).join(' ')).not.toMatch(/\d+ (materiálu|paliva)/);
  }
});

it('každý ďalší výver zohreje menej a neskoré chodby sa striedajú', () => {
  expect([0, 1, 2, 3].map(warmth)).toEqual([3, 2, 1, 1]);
  const s = newStation(5);
  expect([0, 2, 3, 4, 5].map((treks) => passage({ ...s, treks }))).toEqual([
    'calm',
    'calm',
    'rubble',
    'gaps',
    'calm',
  ]);
});

it('ohlásená cesta k cieľu sedí s tým, čo naozaj čaká', () => {
  s.fuel = 1000;
  for (const treks of [0, 2, 4, 9]) {
    Object.assign(s, { treks, trek: null, restUntil: {} });
    const steps = depth(s, 'spring');
    go(['eva', 'nina']);
    for (const room of s.trek!.rooms) room.visited = true;
    s.trek!.at = s.trek!.rooms.length - 1;
    expect(pathHome(s.trek!)).toHaveLength(steps);
  }
});

it('rada pri chýbajúcom teple nesľubuje viac, než pomôže', () => {
  expect(help(2, false, false)).toContain('alebo');
  expect(help(3, false, false)).toBe('Pomôžu kachle.');
  expect(help(4, false, false)).toContain('spolu');
  expect(help(4, true, false)).toContain('výver');
});
