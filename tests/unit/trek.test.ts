import { beforeEach, describe, expect, it } from 'vitest';
import {
  TREK,
  closeTrek,
  startTrek,
  step,
  targets,
  trekProblem,
  wayBack,
  type Explorer,
  type RoomKind,
} from '@/game/trek';
import { newStation, tick, type Station } from '@/game/station';

let s: Station;
beforeEach(() => {
  s = newStation(5);
  s.buildings.push({ id: 90, type: 'drill', x: 0, z: 0, built: 1, wear: 0, on: true });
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
    expect(trekProblem(s)).toBe('rest');
  });

  it('bez tepla prídu o náklad a chvíľu chýbajú, nikto nezomrie', () => {
    go(['eva', 'karol'], 'crates');
    s.trek!.heat = 1;
    const before = s.material;
    step(s, 1);
    expect([s.trek!.done, s.material, s.sick?.people]).toEqual(['cold', before, TREK.lost.people]);
  });

  it('zradca prereže lano, nevinná dvojica sa vráti celá', () => {
    go(['eva', 'nina']);
    for (const id of middle().slice(0, 2)) step(s, id);
    expect(s.trek!.cut).toBe(true);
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
