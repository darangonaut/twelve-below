import { describe, expect, it } from 'vitest';
import { CENTRE, PARKING, SIGNALS, SITES, SPECS, STEP, type BuildingType } from '@/game/data';
import { buildable, driveable, height } from '@/game/ground';
import {
  buildingAt,
  canRemove,
  crew,
  newStation,
  place,
  placeProblem,
  power,
  ready,
  remove,
  route,
  send,
  solved,
  tick,
  type Station,
} from '@/game/station';

const run = (s: Station, seconds: number) => {
  for (let i = 0; i < seconds / STEP; i++) tick(s);
};
/** Prvé miesto, kde sa budova dá postaviť. */
function spot(s: Station, type: BuildingType): [number, number] | null {
  for (let z = 0; z < 44; z++)
    for (let x = 0; x < 44; x++) if (!placeProblem(s, type, x, z)) return [x, z];
  return null;
}
const build = (s: Station, type: BuildingType) => {
  const at = spot(s, type);
  return at !== null && place(s, type, ...at);
};

describe('terén', () => {
  it('základňa aj miesta nálezov sú rovné, okolo sú kopce', () => {
    expect(height(CENTRE.x, CENTRE.z)).toBe(0);
    for (const { x, z } of Object.values(SITES))
      expect(driveable(Math.floor(x), Math.floor(z))).toBe(true);
    expect(height(2, 2)).toBeGreaterThan(0.6);
    expect(buildable(2, 2)).toBe(false);
  });
});

describe('stavanie', () => {
  it('berie materiál a ľudí, prekryť budovu ani parkovisko sa nedá', () => {
    const s = newStation();
    expect(placeProblem(s, 'mast', 20, 20)).toBe('taken');
    expect(placeProblem(s, 'mast', PARKING.x, PARKING.z)).toBe('taken');
    expect(placeProblem(s, 'mast', 1, 1)).toBe('terrain');
    expect(build(s, 'mast')).toBe(true);
    expect([s.material, crew(s).free]).toEqual([40, 2]);
    s.material = 10;
    expect(build(s, 'lab')).toBe(false);
    s.material = 500;
    build(s, 'lab');
    expect(placeProblem(s, 'generator', 15, 15)).toBe('crew');
  });

  it('veliteľstvo sa nepostaví druhýkrát', () => {
    expect(place(newStation(), 'hq', 14, 24)).toBe(false);
  });

  it('pri nedostatku energie stanica spomalí, ale nezastaví sa', () => {
    const s = newStation();
    s.buildings.push(
      { id: 90, type: 'drill', x: 0, z: 0, built: 1 },
      { id: 91, type: 'lab', x: 0, z: 0, built: 1 },
    );
    expect(power(s)).toMatchObject({ made: 6, used: 7 });
    expect(power(s).efficiency).toBeCloseTo(6 / 7);
  });

  it('zbúranie vráti polovicu, obývaná ubytovňa ostane', () => {
    const s = newStation();
    s.material = 500;
    build(s, 'habitat');
    run(s, SPECS.habitat.build + 1);
    const id = s.buildings.at(-1)!.id;
    expect(crew(s).total).toBe(8);
    for (const type of ['lab', 'mast', 'mast'] as const) build(s, type);
    expect(canRemove(s, id)).toBe(false);
    const mast = s.buildings.at(-1)!.id;
    const before = s.material;
    run(s, SPECS.mast.build + 1);
    expect(remove(s, mast)).toBe(true);
    expect(s.material).toBe(before + SPECS.mast.cost / 2);
    expect(remove(s, 1)).toBe(false);
  });
});

describe('vozidlá', () => {
  it('cesta k nálezom vedie po rovine a mimo budov', () => {
    const s = newStation();
    const from: [number, number] = [s.vehicles[0]!.x, s.vehicles[0]!.z];
    for (const id of SIGNALS) {
      let at = from;
      for (const to of route(s, from, [SITES[id].x, SITES[id].z])) {
        for (let i = 0; i <= 20; i++) {
          const x = at[0] + ((to[0] - at[0]) * i) / 20;
          const z = at[1] + ((to[1] - at[1]) * i) / 20;
          expect(buildingAt(s, Math.floor(x), Math.floor(z))).toBeUndefined();
          expect(driveable(Math.floor(x), Math.floor(z))).toBe(true);
        }
        at = to;
      }
      expect(at).toEqual([SITES[id].x, SITES[id].z]);
    }
  });

  it('skrytý signál, ani druhý naraz s jedným vozidlom sa navštíviť nedá', () => {
    const s = newStation();
    expect(send(s, 'cache')).toBe(false);
    s.sites.cache = s.sites.wreck = 'found';
    expect(send(s, 'cache')).toBe(true);
    expect(send(s, 'wreck')).toBe(false);
  });
});

describe('celá ukážka', () => {
  it('dá sa dohrať z počiatočných zásob za 3 až 12 minút', () => {
    const s = newStation();
    const plan: BuildingType[] = ['mast', 'lab', 'habitat', 'generator', 'drill'];
    while (!solved(s) && s.time < 1500) {
      if (plan[0] && build(s, plan[0])) plan.shift();
      for (const id of SIGNALS) send(s, id);
      run(s, 1);
    }
    if (process.env.BALANCE)
      console.log('dohraté za', Math.round(s.time), 's, materiál', s.material);
    expect(solved(s)).toBe(true);
    expect(s.diary).toEqual(['cache', 'wreck', 'shard', 'anomaly']);
    expect(ready(s, 'drill')).toBe(1);
    expect(s.time).toBeGreaterThan(180);
    expect(s.time).toBeLessThan(720);
  });
});
