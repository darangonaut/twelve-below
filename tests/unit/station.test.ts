import {
  CARDS as CARD_TEXTS,
  clock,
  deadly,
  ending,
  say,
  threat,
  trustNow,
  doubt,
} from '@/ui/texts';
import { describe, expect, it } from 'vitest';
import {
  CARDS,
  affordable,
  doorless,
  strayTime,
  gainTrust,
  below,
  decide,
  OFFERS,
  TALKS,
  talks,
  openOffer,
  tremor,
  type CardId,
  places,
} from '@/game/cards';
import {
  CARGO,
  CENTRE,
  EXPEDITION,
  MAP,
  SUSPECTS,
  TRAITS,
  PARKING,
  RULES,
  SIGNALS,
  SITES,
  SPECS,
  STEP,
  UPGRADE_COST,
  type BuildingType,
  type Suspect,
  type UpgradeId,
} from '@/game/data';
import { buildable, driveable, height } from '@/game/ground';
import {
  buildingAt,
  canRemove,
  crew,
  drillStop,
  fuelUse,
  improve,
  winterExtra,
  stormExtra,
  flight,
  newStation,
  nextFind,
  canShift,
  offerShift,
  offerHands,
  startHands,
  startShift,
  freight,
  output,
  pace,
  place,
  placeProblem,
  snap,
  power,
  ready,
  remove,
  repair,
  repairCost,
  route,
  saveEnergy,
  searching,
  season,
  send,
  storm,
  tick,
  toggle,
  clues,
  type Station,
} from '@/game/station';
import { targets, type Trek } from '@/game/trek';
import { build, play, run } from '../bot';

/** Pokojná stanica bez príhod a búrok, aby sa dalo merať jedno pravidlo. */
const calm = (change: (s: Station) => void = () => {}) => {
  const s = newStation(1);
  s.eventAt = s.stormAt = 1e9;
  s.material = 100;
  s.fuel = 100;
  change(s);
  return s;
};

describe('terén', () => {
  it('základňa aj miesta nálezov sú rovné, okolo sú kopce', () => {
    expect(height(CENTRE.x, CENTRE.z)).toBe(0);
    for (const { x, z } of Object.values(SITES)) expect(driveable(x, z)).toBe(true);
    expect(height(2, 2)).toBeGreaterThan(0.6);
    expect(buildable(2, 2)).toBe(false);
  });
});

describe('stavanie', () => {
  it('berie materiál a ľudí, prekryť budovu ani parkovisko sa nedá', () => {
    const s = newStation(1);
    expect(placeProblem(s, 'mast', 20, 20)).toBe('taken');
    expect(placeProblem(s, 'mast', PARKING.x, PARKING.z)).toBe('taken');
    expect(placeProblem(s, 'mast', 1, 1)).toBe('terrain');
    expect(build(s, 'mast')).toBe(true);
    expect([s.material, crew(s).free]).toEqual([RULES.material - 20, 2]);
    s.material = 10;
    expect(build(s, 'lab')).toBe(false);
    s.material = 500;
    build(s, 'lab');
    build(s, 'mast');
    expect(placeProblem(s, 'generator', 15, 15)).toBe('crew');
    expect(place(s, 'hq', 14, 24)).toBe(false);
  });

  it('zbúranie vráti polovicu, obývaná ubytovňa ostane', () => {
    const s = calm((x) => (x.material = 200));
    build(s, 'habitat');
    run(s, SPECS.habitat.build + 1);
    const id = s.buildings.at(-1)!.id;
    expect(crew(s).total).toBe(8);
    for (const type of ['lab', 'mast', 'mast', 'mast'] as const) build(s, type);
    expect(canRemove(s, id)).toBe(false);
    run(s, SPECS.mast.build + 3);
    const before = s.material;
    expect(remove(s, s.buildings.at(-1)!.id)).toBe(true);
    expect(s.material).toBe(before + SPECS.mast.cost / 2);
    expect(remove(s, 1)).toBe(false);
  });

  it('vypnutá budova uvoľní ľudí aj energiu, zapnúť sa dá len s ľuďmi', () => {
    const s = calm();
    build(s, 'lab');
    run(s, SPECS.lab.build + 1);
    const lab = s.buildings.at(-1)!;
    const before = [crew(s).free, power(s).used];
    expect(toggle(s, lab.id)).toBe(true);
    expect([crew(s).free, power(s).used]).toEqual([before[0]! + SPECS.lab.staff, before[1]! - 2]);
    for (let i = 0; i < 3; i++) build(s, 'mast');
    expect(toggle(s, lab.id)).toBe(false);
    expect(toggle(s, 1)).toBe(false);
  });
});

describe('teplo, palivo a zima', () => {
  it('generátor páli palivo a bez neho stanica vychladne až po evakuáciu', () => {
    const s = calm((x) => (x.fuel = 1));
    run(s, 5);
    const use = fuelUse(s);
    expect(use).toBeGreaterThan(0);
    expect(use).toBeLessThan(RULES.burn);
    expect(s.fuel).toBeCloseTo(1 - 5 * use, 2);
    s.fuel = 0.01;
    // Zima, aby palivo nedoviezol vrtuľník.
    s.shift = RULES.summer;
    run(s, 5);
    expect([s.fuel, power(s).made]).toEqual([0, 0]);
    expect(s.warmth).toBeLessThan(100);
    run(s, 60);
    expect(s.cards).toEqual(['freeze']);
    decide(s, 2);
    run(s, 60);
    expect([s.warmth, s.over]).toEqual([0, 'lost']);
    const { time } = s;
    tick(s);
    expect(s.time).toBe(time);
  });

  it('v zime sa kúri viac a vrtuľník nelieta', () => {
    const s = calm((x) => (x.time = RULES.summer - 1));
    const [heating, material] = [output(s, 'hq'), s.material];
    expect(flight(s)).toBeNull();
    run(s, RULES.supplyEvery + 5);
    expect(season(s).winter).toBe(true);
    expect(output(s, 'hq')).toBe(heating - RULES.winterHeat);
    expect(s.material).toBe(material);
  });

  it('ďalšia zima je tuhšia', () => {
    const winter = (year: number) =>
      output(
        calm((x) => (x.time = (RULES.summer + RULES.winter) * year + RULES.summer + 5)),
        'hq',
      );
    expect(winter(1)).toBeLessThan(winter(0));
  });

  it('turbíny šetria palivo a nečinný generátor nepáli nič', () => {
    const s = calm();
    const before = fuelUse(s);
    const turbine = () =>
      s.buildings.push({
        id: s.nextId++,
        type: 'turbine',
        x: 0,
        z: 0,
        built: 1,
        wear: 0,
        on: true,
        upgrades: [],
      });
    turbine();
    expect(fuelUse(s)).toBeLessThan(before);
    for (let i = 0; i < 5; i++) turbine();
    expect(fuelUse(s)).toBe(0);
  });

  it('vysielač hľadá najprv zásoby, ktorých je menej', () => {
    const s = calm((x) => {
      for (const id of ['cache', 'wreck', 'shard'] as const) x.sites[id] = 'done';
      x.fuel = 10;
    });
    expect(searching(s)).toBe('dropEast');
    s.sites.dropEast = 'found';
    expect(searching(s)).toBe('dropWest');
  });

  it('vrtuľník privezie, čo sa objednalo; na pokazený heliport polovicu', () => {
    const delivered = (wear: number) => {
      const s = calm((x) => {
        x.cargo = 'fuel';
        x.buildings = x.buildings.filter((b) => b.type !== 'generator');
        x.buildings[1]!.wear = wear;
        x.time = RULES.supplyEvery - 0.5;
      });
      run(s, 1);
      return [s.material - 100, s.fuel - 100];
    };
    expect(delivered(0)).toEqual([0, CARGO.fuel.fuel]);
    expect(delivered(1)).toEqual([0, CARGO.fuel.fuel / 2]);
  });
});

describe('opotrebenie', () => {
  it('búrka poškodí budovy, spomalí turbínu a oprava stojí materiál', () => {
    const s = calm((x) => (x.stormAt = 1));
    build(s, 'turbine');
    s.buildings.at(-1)!.built = 1;
    run(s, 3);
    expect(storm(s)).toBe(true);
    expect(output(s, 'turbine')).toBe(SPECS.turbine.power / 2);
    const b = s.buildings.at(-1)!;
    expect(b.wear).toBeGreaterThan(0.1);
    const [cost, before] = [repairCost(s, b), s.material];
    expect(repair(s, b.id)).toBe(true);
    expect([b.wear, s.material]).toEqual([0, before - cost]);
    run(s, RULES.stormLength);
    expect(storm(s)).toBe(false);
  });

  it('pokazená budova nepracuje, dielňa opravuje len funkčné', () => {
    const s = calm();
    s.buildings[1]!.wear = 0.5;
    s.buildings.push({
      id: 90,
      type: 'workshop',
      x: 0,
      z: 0,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
    s.buildings.push({
      id: 91,
      type: 'lab',
      x: 0,
      z: 0,
      built: 1,
      wear: 1,
      on: true,
      upgrades: [],
    });
    run(s, 10);
    expect(s.buildings[1]!.wear).toBeLessThan(0.45);
    expect([ready(s, 'lab'), s.buildings.at(-1)!.wear]).toEqual([0, 1]);
  });

  it('vŕtanie naplno je rýchlejšie a po každej desatine príde otras', () => {
    const drill = (drilling: Station['drilling']) => {
      const s = calm((x) => {
        x.drilling = drilling;
        x.drilled = 0.05;
        x.buildings.push({
          id: 90,
          type: 'drill',
          x: 0,
          z: 0,
          built: 1,
          wear: 0,
          on: true,
          upgrades: [],
        });
        x.buildings.push({
          id: 91,
          type: 'generator',
          x: 0,
          z: 0,
          built: 1,
          wear: 0,
          on: true,
          upgrades: [],
        });
        x.buildings.push({
          id: 92,
          type: 'habitat',
          x: 0,
          z: 0,
          built: 1,
          wear: 0,
          on: true,
          upgrades: [],
        });
      });
      expect(pace(s)).toBe(1);
      run(s, 4);
      return s;
    };
    const [careful, full] = [drill('careful'), drill('full')];
    expect((full.drilled - 0.05) / (careful.drilled - 0.05)).toBeCloseTo(RULES.fullSpeed);
    // Nález po otrase zastaví čas, preto až po zmeraní rýchlosti.
    careful.drilled = 0.0995;
    run(careful, 4);
    expect(careful.cards).toEqual(['glove']);
    expect([careful.tremors, careful.buildings.at(-1)!.wear]).toEqual([1, expect.any(Number)]);
    expect(careful.buildings.at(-1)!.wear).toBeGreaterThan(0);
  });
});

describe('rozhodnutia', () => {
  it('čas stojí, kým sa nerozhodne, a každá karta má voľbu aj s prázdnym skladom', () => {
    const poor = calm((x) => (x.material = x.fuel = 0));
    for (const id of Object.keys(CARDS) as CardId[])
      expect(
        CARDS[id].some((option) => affordable(poor, option)),
        id,
      ).toBe(true);
    const s = calm((x) => (x.cards = ['pipe']));
    tick(s);
    expect(s.time).toBe(0);
    s.material = 5;
    expect(decide(s, 0)).toBe(false);
    expect(decide(s, 9)).toBe(false);
    expect(decide(s, 1)).toBe(true);
    expect([s.fuel, s.cards]).toEqual([82, []]);
    expect(decide(s, 0)).toBe(false);
  });

  it('voľby majú sľúbené následky', () => {
    const after = (id: CardId, option: number) => {
      const s = calm((x) => (x.cards = [id]));
      expect(decide(s, option)).toBe(true);
      return s;
    };
    expect(after('ministry', 0).material).toBe(135);
    expect(season(after('ministry', 0)).left).toBe(RULES.summer - 45);
    expect(crew(after('flu', 0)).total).toBe(2);
    expect(after('flu', 1).warmth).toBe(70);
    expect(power(after('shard', 0)).made).toBe(10);
    expect(after('trader', 1)).toMatchObject({ material: 130, fuel: 80 });
    expect(after('final', 2).over).toBe('seal');
    const repaid = after('neighbour', 0);
    repaid.time = 58;
    run(repaid, 4);
    expect(repaid.material).toBe(145);
    const wreck = after('wreck', 0);
    run(wreck, 1);
    expect(wreck.vehicles).toHaveLength(2);
  });
});

describe('upozornenie na zimu', () => {
  it('povie, koľko energie a paliva chýba, a zmizne, keď je všetko pripravené', () => {
    const s = calm((x) => {
      x.time = RULES.summer - 100;
      x.fuel = 10;
      x.shift = 0;
      for (let i = 0; i < 2; i++)
        x.buildings.push({
          id: x.nextId++,
          type: 'habitat',
          x: 0,
          z: 0,
          built: 1,
          wear: 0,
          on: true,
          upgrades: [],
        });
    });
    expect(threat(s)?.text).toMatch(/energia \+\d+.*palivo \+\d+/);
    s.fuel = 500;
    for (let i = 0; i < 6; i++)
      s.buildings.push({
        id: s.nextId++,
        type: 'turbine',
        x: 0,
        z: 0,
        built: 1,
        wear: 0,
        on: true,
        upgrades: [],
      });
    expect(threat(s)).toBeNull();
  });
});

describe('vylepšenia', () => {
  const upgradedStation = (type: BuildingType, upgrade: UpgradeId) => {
    const s = calm((x) => {
      if (!x.buildings.some((b) => b.type === type))
        x.buildings.push({ id: 50, type, x: 0, z: 0, built: 1, wear: 0, on: true, upgrades: [] });
    });
    const b = s.buildings.find((one) => one.type === type)!;
    const before = { crew: crew(s), power: power(s), fuel: fuelUse(s), material: s.material };
    expect(improve(s, b.id, upgrade)).toBe(true);
    expect(s.material).toBe(before.material - UPGRADE_COST[upgrade]);
    return { s, b, before };
  };

  it('budova sa dá vylepšiť raz a len svojím vylepšením', () => {
    const { s, b } = upgradedStation('generator', 'eco');
    expect(improve(s, b.id, 'turbo')).toBe(false);
    expect(improve(s, 1, 'eco')).toBe(false);
    s.material = 5;
    expect(improve(s, 1, 'command')).toBe(false);
  });

  it('menia ľudí, energiu aj palivo tak, ako sľubujú', () => {
    const auto = upgradedStation('lab', 'auto');
    expect(crew(auto.s).free).toBe(auto.before.crew.free + SPECS.lab.staff);
    const floor = upgradedStation('habitat', 'floor');
    expect(crew(floor.s).total).toBe(floor.before.crew.total + 2);
    const eco = upgradedStation('generator', 'eco');
    expect(fuelUse(eco.s)).toBeCloseTo(eco.before.fuel / 2);
    const turbo = upgradedStation('generator', 'turbo');
    expect(power(turbo.s).made).toBe(turbo.before.power.made + 3);
    expect(fuelUse(turbo.s)).toBeCloseTo(turbo.before.fuel);
    const wind = upgradedStation('turbine', 'stormproof');
    wind.s.stormAt = 0;
    expect(output(wind.s, 'turbine', wind.b.upgrades)).toBeGreaterThan(0);
    const warm = upgradedStation('habitat', 'warm');
    expect(winterExtra(warm.s)).toBe(RULES.winterHeat);
  });

  it('druhé vylepšenie ide pridať až od prvého nálezu vo vrte a stojí dvojnásobok', () => {
    const { s, b } = upgradedStation('lab', 'auto');
    s.material = 150;
    expect(improve(s, b.id, 'optics')).toBe(false);
    s.drilled = RULES.tremorEvery;
    expect(improve(s, b.id, 'auto')).toBe(false);
    expect(improve(s, b.id, 'optics')).toBe(true);
    expect([s.material, b.upgrades]).toEqual([150 - 2 * UPGRADE_COST.optics, ['auto', 'optics']]);
  });

  it('osvetlený heliport prijme náklad aj v zime', () => {
    const { s } = upgradedStation('pad', 'lights');
    s.shift = RULES.summer;
    s.time = RULES.supplyEvery - 0.5;
    const before = s.material;
    expect(flight(s)).not.toBeNull();
    run(s, 1);
    expect(s.material).toBe(before + CARGO.material.material);
  });
});

describe('príbeh', () => {
  const digging = (layer: number, drilled: number, plan: boolean) =>
    calm((x) => {
      Object.assign(x, { layer, drilled });
      x.perks.plan = plan;
      const add = (type: 'drill' | 'melter' | 'habitat' | 'generator') =>
        x.buildings.push({
          id: x.nextId++,
          type,
          x: 0,
          z: 0,
          built: 1,
          wear: 0,
          on: true,
          upgrades: [],
        });
      add('drill');
      for (let i = 0; i < 2; i++) {
        add('habitat');
        add('generator');
      }
    });

  it('prvá vrstva končí na kove a ozve sa druhá trojica signálov', () => {
    const s = digging(0, 1 / 3 - 0.0001, false);
    for (const id of ['cache', 'wreck', 'shard'] as const) s.sites[id] = 'done';
    expect(searching(s)).toBe('dropWest');
    run(s, 2);
    expect([s.cards, s.layer]).toEqual([['metal'], 1]);
    expect(searching(s)).toBe('camp');
    decide(s, 1);
    run(s, 5);
    expect([drillStop(s), s.drilled]).toEqual(['plan', 1 / 3]);
  });

  it('každá desatina vrtu prinesie nález a dôvera rozhodne, koľko ľudí vyjde von', () => {
    const s = digging(0, 0.3999, true);
    s.layer = 1;
    s.buildings.push({
      id: 99,
      type: 'melter',
      x: 0,
      z: 0,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
    const { left } = nextFind(s);
    run(s, left + 1);
    expect([s.cards, s.diary]).toEqual([['knock'], ['knock']]);
    s.perks.eva = true;
    decide(s, 0);
    expect(s.trust).toBe(4);
    for (const id of ['slow', 'list', 'photo', 'cable', 'door', 'steps', 'lamp'] as const) {
      s.cards = [id];
      decide(s, 0);
    }
    expect(s.trust).toBe(EXPEDITION);
    // Po prosbe výpravy stojí vŕtanie naplno pri otrase dôveru.
    s.strain = 1;
    tremor(s);
    expect(s.trust).toBe(EXPEDITION - 1);
    // Vyjde len toľko ľudí, pre koľkých je na stanici miesto.
    expect(places(s)).toBeLessThan(EXPEDITION - 1);
    s.gone = -20;
    s.cards = ['final'];
    decide(s, 0);
    expect(s.cards).toEqual(['hold']);
    expect(decide(s, 2)).toBe(false);
    // Klin je drahý, bez úspor sa zakliniť nedá.
    s.material = RULES.wedge - 1;
    expect(decide(s, 0)).toBe(false);
    s.material = RULES.wedge;
    expect(decide(s, 0)).toBe(true);
    expect([s.over, s.saved, ending(s).title]).toEqual(['home', 10, 'Jeden ostal vo dverách']);
  });

  it('druhá zmena zdvojnásobí vŕtanie, nie však v rýchlej hre a skôr len pri nadbytku', () => {
    const s = digging(2, 0.71, true);
    s.time = 1300;
    s.material = RULES.shift.material - 1;
    expect(startShift(s)).toBe(false);
    s.material = RULES.shift.material;
    const { left } = nextFind(s);
    expect(startShift(s)).toBe(true);
    expect(s.material).toBe(0);
    expect(nextFind(s).left).toBeCloseTo(left / RULES.shift.speed);
    expect(canShift(s)).toBe(false);
    expect(canShift({ ...s, shiftUntil: 0 })).toBe(true);
    const early = { ...s, shiftUntil: 0, layer: 0, material: RULES.shift.rich };
    expect(offerShift(early)).toBe(true);
    expect(offerShift({ ...early, material: RULES.shift.rich - 1 })).toBe(false);
    expect(canShift({ ...s, shiftUntil: 0, time: 700 })).toBe(false);
  });

  it('dve stopy ukážu práve na jedného a správne obvinenie ho odhalí', () => {
    for (const [index, traitor] of SUSPECTS.entries()) {
      const both = SUSPECTS.filter((one) => TRAITS[traitor].every((t) => TRAITS[one].includes(t)));
      expect(both).toEqual([traitor]);
      const s = calm((x) => {
        x.traitor = traitor;
        x.cards = ['search', 'search', 'accuse'];
      });
      for (const choice of [0, 0, 0, 0]) decide(s, choice);
      expect([s.traces, s.diary]).toEqual([2, ['trace1', 'trace2']]);
      expect(s.cards).toEqual(['accuse']);
      // Pátrači sa vrátia do práce.
      s.sick.until = 0;
      const wrong = structuredClone(s);
      decide(s, index);
      expect([s.exposed, s.cards, crew(s).total]).toEqual([true, ['brother'], 4]);
      decide(wrong, (index + 1) % 3);
      expect([wrong.exposed, wrong.cards, crew(wrong).total]).toEqual([false, ['wrong'], 3]);
    }
  });

  it('koniec závisí od skorších rozhodnutí, voľná cesta je vždy', () => {
    const hold = (change: (s: Station) => void) =>
      calm((x) => {
        x.cards = ['hold'];
        x.trust = 9;
        x.gone = -20;
        x.perks.shard = true;
        change(x);
      });
    const alone = hold(() => {});
    expect([0, 1, 2].map((i) => decide(alone, i))).toEqual([false, false, false]);
    expect(decide(alone, 3)).toBe(true);
    expect([alone.saved, alone.twelfth]).toEqual([4, 'lost']);
    const ally = hold((x) => (x.perks.ally = true));
    expect(decide(ally, 1)).toBe(true);
    expect([ally.saved, ally.twelfth]).toEqual([9, 'swapped']);
  });

  it('odhalený spojenec opraví stanicu, neodhalený zradca ju rozbije a prezradí nás', () => {
    const raid = (change: (s: Station) => void) => {
      const s = calm((x) => {
        x.cards = ['raid'];
        x.order = 'pretend';
        for (const b of x.buildings) b.wear = 0.5;
        change(x);
      });
      decide(s, 0);
      return s;
    };
    const ally = raid((x) => (x.exposed = x.perks.ally = true));
    expect(ally.buildings.every((b) => b.wear === 0)).toBe(true);
    const hidden = raid(() => {});
    expect([hidden.order, ready(hidden, 'generator')]).toEqual(['caught', 0]);
  });

  it('zatúlaná dvojica: vykúpi ju materiál, inak treba stihnúť zostup', () => {
    const s = digging(1, RULES.strays[0] - 0.0001, true);
    s.buildings.push({
      id: 99,
      type: 'melter',
      x: 0,
      z: 0,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
    s.trust = 5;
    run(s, 3);
    expect(s.cards).toEqual(['stray']);
    const paid = structuredClone(s);
    const { free } = crew(paid);
    decide(paid, 1);
    expect([paid.asleep, crew(paid).free]).toEqual([2, free - 2]);
    decide(s, 0);
    expect(targets(s)[0]).toBe('people');
    // Vrt stojí, aby do toho neprišiel ďalší nález.
    s.buildings.find((b) => b.type === 'melter')!.on = false;
    run(s, RULES.strayTime + 1);
    expect(s.cards).toEqual(['late']);
    decide(s, 0);
    expect([s.trust, s.asleep, targets(s).includes('people')]).toEqual([4, 0, false]);
  });

  it('spiaci sa rátajú medzi zachránených aj bez dôvery', () => {
    const s = calm((x) => Object.assign(x, { asleep: 6, trust: 3, gone: -20, cards: ['hold'] }));
    decide(s, 0);
    expect(s.saved).toBe(9);
  });

  it('otras počíta, ako sa vŕtalo, nie to, čo je zapnuté práve teraz', () => {
    const wear = (strain: number) => {
      const s = calm((x) => (x.strain = strain));
      s.drilling = 'careful';
      tremor(s);
      return s.buildings[1]!.wear;
    };
    expect(wear(1)).toBeGreaterThan(wear(0));
  });

  it('prvá stopa neprezradí zradcu ani tomu, kto hru už hral', () => {
    const first = new Map<string, Set<string>>();
    for (let seed = 1; seed <= 60; seed++) {
      const s = newStation(seed);
      const [clue] = clues(s);
      first.set(clue, (first.get(clue) ?? new Set()).add(s.traitor));
    }
    for (const who of first.values()) expect(who.size).toBe(2);
  });

  it('nastražená stopa ukazuje na vlastnosť, ktorú zradca nemá', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const s = newStation(seed);
      const [first, second] = clues(s);
      const fits = (one: (typeof SUSPECTS)[number]) =>
        TRAITS[one].includes(first) && TRAITS[one].includes(second) !== s.planted;
      expect(SUSPECTS.filter(fits)).toEqual([s.traitor]);
    }
  });

  it('dôvera neklesne pod nulu', () => {
    const s = calm((x) => (x.cards = ['photo']));
    decide(s, 1);
    expect(s.trust).toBe(0);
  });

  it('druhá vrstva chce plán aj tavič, posledná je bez neho', () => {
    const s = digging(1, 0.5, true);
    expect(placeProblem(digging(1, 0.5, false), 'melter', 30, 32)).toBe('anomaly');
    run(s, 3);
    expect([drillStop(s), s.drilled]).toEqual(['melter', 0.5]);
    s.buildings.push({
      id: 99,
      type: 'melter',
      x: 0,
      z: 0,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
    run(s, 3);
    expect(s.drilled).toBeGreaterThan(0.5);
    expect(drillStop(digging(2, 0.7, true))).toBeNull();
  });

  it('zhodené zásoby sa len privezú a neskôr sa nájdu ďalšie', () => {
    const s = calm((x) => (x.sites.dropWest = 'found'));
    s.material = 50;
    expect(send(s, 'dropWest')).toBe(true);
    run(s, 60);
    expect([s.samples, s.sites.dropWest, s.vehicles[0]!.mode]).toEqual([[], 'hidden', 'idle']);
    expect(s.material).toBe(50 + SITES.dropWest.material + CARGO.material.material);
  });
});

describe('sklad', () => {
  it('čo sa nezmestí, prepadne', () => {
    const s = calm((x) => (x.material = x.fuel = 900));
    tick(s);
    expect(s.material).toBe(RULES.store);
    expect(s.fuel).toBeLessThanOrEqual(RULES.store);
  });
});

describe('vozidlá', () => {
  it('cesta k nálezom vedie po rovine a mimo budov', () => {
    const s = newStation(1);
    const from: [number, number] = [s.vehicles[0]!.x, s.vehicles[0]!.z];
    for (const id of SIGNALS) {
      let at = from;
      for (const to of route(s, from, [SITES[id].x, SITES[id].z])) {
        for (let i = 0; i <= 20; i++) {
          const x = Math.floor(at[0] + ((to[0] - at[0]) * i) / 20);
          const z = Math.floor(at[1] + ((to[1] - at[1]) * i) / 20);
          expect(buildingAt(s, x, z)).toBeUndefined();
          expect(driveable(x, z)).toBe(true);
        }
        at = to;
      }
      expect(at).toEqual([SITES[id].x, SITES[id].z]);
    }
  });

  it('skrytý signál, ani druhý naraz s jedným vozidlom sa navštíviť nedá', () => {
    const s = newStation(1);
    expect(send(s, 'cache')).toBe(false);
    s.sites.cache = s.sites.wreck = 'found';
    expect(send(s, 'cache')).toBe(true);
    expect(send(s, 'wreck')).toBe(false);
  });
});

it('rovnaké číslo a rovnaké kroky dajú rovnakú hru', () => {
  expect(play(3, 'careful')).toEqual(play(3, 'careful'));
  expect(STEP).toBeGreaterThan(0);
});

describe('čakanie pri dverách', () => {
  it('dá sa raz, čas beží ďalej a potom sa treba rozhodnúť', () => {
    const s = newStation(5);
    Object.assign(s, { cards: ['final'], drilled: 1, layer: 2, fuel: 150, material: 100 });
    expect(decide(s, 3)).toBe(true);
    expect([s.over, s.cards.length]).toEqual([null, 0]);
    for (let i = 0; i < (RULES.doorWait + 5) / STEP; i++) {
      if (s.cards[0] && s.cards[0] !== 'final')
        CARDS[s.cards[0]].some((_, index) => decide(s, index));
      tick(s);
    }
    expect(s.cards).toContain('final');
    s.cards = ['final'];
    expect(decide(s, 3)).toBe(false);
    expect(decide(s, 2)).toBe(true);
    expect(s.over).toBe('seal');
  });
});

describe('tvrdá cesta', () => {
  it('bez dôvery sa ozve vlastná posádka, tvrdá voľba teda nie je zadarmo', () => {
    const s = newStation(5);
    Object.assign(s, { trust: 1, cards: ['photo'] });
    decide(s, 1);
    expect([s.trust, s.sick.people]).toEqual([0, 0]);
    s.cards = ['stray'];
    decide(s, 2);
    expect([s.trust, s.sick.people]).toEqual([0, 1]);
  });

  it('záver hovorí o tom, čo sme naozaj urobili', () => {
    const s = newStation(5);
    Object.assign(s, { over: 'seal', strays: 4, asleep: 2 });
    expect(ending(s).text).toContain('je tam len skala');
    expect(ending(s).text).toContain('Šiestich');
    s.choices.photo = 1;
    expect(ending(s).text).not.toContain('je tam len skala');
  });

  it('ubytovňa sa dá postaviť, aj keď ľudia chýbajú', () => {
    const s = newStation(5);
    s.material = 100;
    s.gone = 30;
    expect(crew(s).free).toBeLessThan(0);
    const spot = [...Array(40 * 40).keys()].map((i) => [i % 40, Math.floor(i / 40)] as const);
    expect(spot.some(([x, z]) => placeProblem(s, 'habitat', x, z) === null)).toBe(true);
    expect(spot.some(([x, z]) => placeProblem(s, 'lab', x, z) === null)).toBe(false);
  });
});

describe('prichytenie budovy', () => {
  it('z obsadeného miesta skočí na najbližšie voľné, z voľného sa nehne', () => {
    const s = newStation(5);
    s.material = 100;
    const hq = s.buildings.find((b) => b.type === 'hq')!;
    const [x, z] = snap(s, 'turbine', hq.x, hq.z);
    expect([x, z]).not.toEqual([hq.x, hq.z]);
    expect(placeProblem(s, 'turbine', x, z)).toBeNull();
    expect(snap(s, 'turbine', x, z)).toEqual([x, z]);
  });
  it('bez materiálu nikam neskáče, aby bolo vidno dôvod', () => {
    const s = newStation(5);
    s.material = 0;
    expect(snap(s, 'turbine', 23, 23)).toEqual([23, 23]);
  });
});

it('kto má dôveru všetkých, dostane za ďalšiu pomoc slabší otras', () => {
  const wear = (calm: number) => {
    const s = newStation(5);
    Object.assign(s, { trust: 11, calm });
    tremor(s);
    expect(s.calm).toBe(0);
    return s.buildings.reduce((sum, b) => sum + b.wear, 0);
  };
  expect(wear(1)).toBeCloseTo(wear(0) * 0.4);
  const s = newStation(5);
  Object.assign(s, { trust: 11, cards: ['photo'] });
  decide(s, 0);
  expect([s.trust, s.calm]).toEqual([11, 1]);
});

describe('drobné ponuky', () => {
  it('nezastavia čas, dajú sa otvoriť a inak samy zmiznú', () => {
    const s = newStation(5);
    s.eventAt = Infinity;
    s.offer = { id: 'trader', until: s.time + 1 };
    const before = s.time;
    for (let i = 0; i < 2 / STEP; i++) tick(s);
    expect(s.time).toBeGreaterThan(before + 1);
    expect([s.offer, s.cards.length]).toEqual([null, 0]);
    s.offer = { id: 'trader', until: s.time + 1 };
    openOffer(s);
    expect([s.offer, s.cards]).toEqual([null, ['trader']]);
  });
  it('ďalšia príhoda počká, kým ponuka nezmizne', () => {
    const s = newStation(5);
    s.eventAt = 0;
    s.offer = { id: 'trader', until: s.time + 100 };
    for (let i = 0; i < 50 / STEP; i++) tick(s);
    expect([s.offer?.id, s.cards.length]).toEqual(['trader', 0]);
  });
  it('každá ponuka sa dá odmietnuť bez následkov, zmiznutie teda nikoho nepoškodí', () => {
    for (const id of OFFERS) expect(CARDS[id].some((o) => Object.keys(o).length === 0)).toBe(true);
  });
});

describe('poplach pri mrznutí', () => {
  const cold = () => {
    const s = newStation(5);
    s.eventAt = Infinity;
    s.stormAt = Infinity;
    for (const type of ['lab', 'workshop', 'garage', 'drill'] as const)
      s.buildings.push({
        ...{ id: s.nextId++, type, x: 5, z: 5, built: 1 },
        ...{ wear: 0, on: true, upgrades: [] },
      });
    s.fuel = 0;
    s.warmth = RULES.freezing - 1;
    tick(s);
    return s;
  };
  it('ozve sa raz a potom chvíľu mlčí', () => {
    const s = cold();
    expect(s.cards).toEqual(['freeze']);
    decide(s, 2);
    for (let i = 0; i < 5 / STEP; i++) tick(s);
    expect(s.cards).toEqual([]);
  });
  it('vypínanie začne pohodlím a vrt nechá na koniec', () => {
    const s = cold();
    decide(s, 1);
    const on = (type: BuildingType) => s.buildings.find((b) => b.type === type)!.on;
    expect(on('workshop')).toBe(false);
    if (on('drill')) expect(power(s).used).toBeLessThanOrEqual(power(s).made);
  });
  it('nafta z nádrže stanicu zohreje', () => {
    const s = cold();
    s.fuel = 50;
    const before = s.warmth;
    decide(s, 0);
    expect([s.fuel, s.warmth]).toEqual([10, before + 40]);
  });
});

it('kov zo siete sa dá odpojiť a predpoveď záchrany vie, či má dvere kto podržať', () => {
  const s = newStation(3);
  Object.assign(s, { trust: 6, cards: ['hinge'] });
  s.perks.shard = true;
  decide(s, 0);
  expect(doorless(s)).toBe(true);
  expect(trustNow(s) + doubt(s)).toContain('zachránime 3 z 11, dvere nemá kto podržať');
  s.cards = ['hinge'];
  const before = power(s).made;
  expect(decide(s, 1)).toBe(true);
  expect([doorless(s), power(s).made]).toEqual([false, before - 4]);
  // Kto kov nezapojil, nemá čo odpájať.
  s.cards = ['hinge'];
  expect(decide(s, 1)).toBe(false);
});

it('dvojica ponechaná v ľade sa už nedá zarátať medzi zachránených', () => {
  const s = newStation(3);
  Object.assign(s, { trust: 11, strays: 1, cards: ['stray'] });
  expect(below(s)).toBe(11);
  decide(s, 2);
  expect([below(s), s.trust]).toEqual([9, 9]);
  gainTrust(s, 5);
  expect(s.trust).toBe(9);
  // Druhú dvojicu ešte možno zachrániť, kým beží čas.
  Object.assign(s, { strays: 2, cards: ['stray'] });
  decide(s, 0);
  expect(below(s)).toBe(9);
  s.cards = ['late'];
  s.strayUntil = null;
  decide(s, 0);
  expect([below(s), s.trust]).toEqual([7, 7]);
});

it('vrtuľník ukazuje náklad, ktorý naozaj privezie', () => {
  const s = newStation(3);
  expect(freight(s, 'fuel')).toEqual(CARGO.fuel);
  s.order = 'refuse';
  expect(freight(s, 'fuel').fuel).toBe(CARGO.fuel.fuel / 2);
  s.buildings.find((b) => b.type === 'pad')!.wear = 1;
  expect(freight(s, 'fuel').fuel).toBe(CARGO.fuel.fuel / 4);
});

it('čas na záchranu ráta s oddychom tých, čo majú ísť', () => {
  const s = newStation(3);
  expect(strayTime(s)).toBe(RULES.strayTime);
  for (const one of ['eva', 'karol', 'nina', 'oskar'] as const) s.restUntil[one] = s.time + 150;
  Object.assign(s, { strays: 1, cards: ['stray'] });
  decide(s, 0);
  expect(s.strayUntil).toBe(s.time + 150 + RULES.strayTime);
});

it('hru zastaví najviac päť príhod a každá hra má iné', () => {
  const stops = [1, 2, 3, 4].map((seed) => {
    const s = newStation(seed);
    s.eventAt = 0;
    run(s, 1);
    const drawn = s.offer ? [] : s.cards;
    return [...s.deck, ...drawn].filter((id) => !OFFERS.includes(id)).sort();
  });
  for (const one of stops) expect(one.length).toBe(RULES.stops);
  expect(new Set(stops.map(String)).size).toBeGreaterThan(1);
});

it('záver povie, kto naozaj prešiel dverami', () => {
  const text = (saved: number, asleep: number, strays: number) => {
    const s = newStation(3);
    Object.assign(s, { over: 'home', twelfth: 'lost', saved, asleep, strays });
    return ending(s).text;
  };
  expect(text(1, 0, 3)).toContain('len Anton');
  expect(text(6, 6, 3)).toContain('Dverami nevyšiel nikto');
  expect(text(2, 2, 1)).toContain('Dverami nevyšiel nikto');
  expect(text(8, 6, 3)).toContain('Anton vyšiel prvý');
});

it('kto zíde dole, dozvie sa aj o tých hore', () => {
  const s = newStation(3);
  Object.assign(s, { over: 'stay', asleep: 4, strays: 2 });
  expect(ending(s).text).toContain('zobudili bez nás');
  expect(ending(s).text).not.toContain('nechali v ľade');
  s.asleep = 0;
  expect(ending(s).text).not.toContain('zobudili bez nás');
  expect(ending(s).text).toContain('nechali v ľade');
});

it('pred obvinením príde každý z podozrivých raz a o rodine mlčí len zradca', () => {
  const s = newStation(7);
  expect(talks(s)).toEqual([]);
  s.diary.push('crew');
  s.stormAt = s.time + 100;
  expect(talks(s)).toHaveLength(3);
  const said = (id: 'talkKarol' | 'talkNina' | 'talkOskar') => say(s, CARD_TEXTS[id].text);
  for (const [one, id] of Object.entries(TALKS)) {
    s.traitor = one as Suspect;
    const shut = said(id);
    s.traitor = one === 'nina' ? 'karol' : 'nina';
    expect(said(id)).not.toBe(shut);
  }
  s.choices.talkNina = 0;
  expect(talks(s)).not.toContain('talkNina');
  s.choices.accuse = 3;
  expect(talks(s)).toEqual([]);
});

it('voľní ľudia pomôžu s vrtom len v poslednej vrstve a len z prebytku', () => {
  const s = calm((x) => {
    x.buildings.push({
      id: 90,
      type: 'drill',
      x: 0,
      z: 0,
      built: 1,
      wear: 0,
      on: true,
      upgrades: [],
    });
  });
  Object.assign(s, { layer: 2, drilled: 0.7, time: 1200 });
  s.gone = 0;
  s.gone = crew(s).free - RULES.hands.free;
  expect(crew(s).free).toBe(RULES.hands.free);
  expect(offerHands({ ...s, layer: 1 })).toBe(false);
  expect(offerHands({ ...s, gone: s.gone + 1 })).toBe(false);
  expect(startHands(s)).toBe(true);
  expect(crew(s).free).toBe(RULES.hands.free - RULES.hands.people);
  expect(offerHands(s)).toBe(false);
});

it('vystrašená výprava a nedôvera sa hráčovi vysvetlia', () => {
  const s = newStation(3);
  s.perks.warned = true;
  Object.assign(s, { trust: 3, strain: 1 });
  tremor(s);
  expect(s.scared).toBe(true);
  expect(s.trust).toBe(2);
  tremor(s);
  expect(s.scared).toBe(false);
  Object.assign(s, { over: 'home', twelfth: 'out', trust: 3, saved: 3, order: 'pretend' });
  expect(ending(s).text).toContain('Ôsmi nám neverili');
  expect(ending(s).text).toContain('ústavu sľúbili');
});

it('výprava v poslednej vrstve stráca dôveru, kým ju nehrejeme, a teplo berie energiu', () => {
  const s = calm((x) => {
    Object.assign(x, { layer: 2, drilled: 0.7, trust: 5, cards: ['cold'] });
  });
  const { used } = power(s);
  decide(s, 1);
  tremor(s);
  expect([s.trust, s.chilled]).toEqual([4, true]);
  s.airing = true;
  expect(power(s).used).toBe(used + RULES.airing);
  tremor(s);
  expect([s.trust, s.chilled]).toEqual([4, false]);
  s.drilled = 1;
  expect(power(s).used).toBe(used);
});

it('núdzové vypnutie zastaví nečinný tavič a hriatie dutiny skôr než vrt', () => {
  const s = calm((x) => {
    Object.assign(x, { layer: 2, drilled: 0.7, airing: true });
    for (const type of ['drill', 'melter'] as const)
      x.buildings.push({
        id: x.nextId++,
        type,
        x: 0,
        z: 0,
        built: 1,
        wear: 0,
        on: true,
        upgrades: [],
      });
    x.relics.push('reactor');
  });
  saveEnergy(s);
  const on = (type: BuildingType) => s.buildings.some((b) => b.type === type && b.on);
  expect([on('melter'), s.airing, on('drill')]).toEqual([false, false, true]);
});

it('záver prehry hovorí, čo sa naozaj stalo, a čas nikdy nie je nezmysel', () => {
  const s = newStation(3);
  Object.assign(s, { over: 'lost', fuel: 0, drilled: 0.8, asleep: 2, trust: 4 });
  s.diary.push('knock');
  expect(ending(s).text).toContain('spali hore');
  expect(ending(s).text).toContain('180 metrov');
  expect(ending({ ...s, diary: [], asleep: 0 }).text).toContain('nedozvedeli');
  expect(clock(Infinity)).not.toMatch(/NaN|Infinity/);
});

it('pri otvorených dverách bez klina aj bez pomocníka predpoveď nesľubuje všetkých', () => {
  const s = calm((x) => {
    Object.assign(x, { layer: 2, drilled: 1, trust: 4, material: RULES.wedge - 1 });
    x.diary.push('knock');
  });
  s.gone = 0;
  s.gone = crew(s).free - 8;
  expect(trustNow(s)).toContain('zachránime 2 z');
  expect(trustNow({ ...s, material: RULES.wedge })).toContain('zachránime 4 z');
  s.perks.adam = true;
  expect(trustNow(s)).toContain('zachránime 4 z');
});

it('odhad pred búrkou sedí s tým, čo búrka naozaj vezme', () => {
  const s = newStation(3);
  const add = (type: BuildingType, upgrades: UpgradeId[] = []) =>
    s.buildings.push({ id: s.nextId++, type, x: 0, z: 0, built: 1, wear: 0, on: true, upgrades });
  add('turbine');
  add('turbine', ['stormproof']);
  add('turbine', ['blades']);
  add('habitat');
  add('habitat', ['warm']);
  const lack = () => power(s).used - power(s).made;
  const [calm, extra] = [lack(), stormExtra(s)];
  s.stormAt = s.time;
  expect(lack() - calm).toBeCloseTo(extra);
  expect(extra).toBeGreaterThan(0);
});

it('každé zelené políčko sa dá naozaj použiť na stavbu', () => {
  const s = newStation(3);
  for (const type of ['mast', 'lab', 'habitat'] as const) {
    const { w, d } = SPECS[type];
    for (let x = 0; x < MAP; x++)
      for (let z = 0; z < MAP; z++) {
        if (placeProblem(s, type, x, z)) continue;
        for (let i = 0; i < w; i++)
          for (let j = 0; j < d; j++) {
            const corner = [Math.round(x + i + 0.5 - w / 2), Math.round(z + j + 0.5 - d / 2)];
            const at = snap(s, type, corner[0]!, corner[1]!);
            expect(placeProblem(s, type, ...at)).toBeNull();
          }
      }
  }
});

it('trhlina varuje, keď by po páde nebolo dosť tepla na návrat', () => {
  const room = (kind: 'entrance' | 'hall' | 'gap', visited: boolean, links: number[]) => ({
    col: 0,
    row: 0,
    kind,
    seen: true,
    visited,
    links,
  });
  const trek = (heat: number) =>
    ({
      team: ['eva', 'oskar'],
      heat,
      at: 1,
      rooms: [room('entrance', true, [1]), room('hall', true, [0, 2]), room('gap', false, [1])],
    }) as unknown as Trek;
  // Krok stojí 1, pád 3 a späť sú to 2.
  expect(deadly(trek(6), 2)).toBe(false);
  expect(deadly(trek(5), 2)).toBe(true);
  expect(deadly(trek(5), 0)).toBe(false);
});

it('varovanie pred zimou spomenie búrku, len keď v nej bude energia chýbať', () => {
  const s = newStation(3);
  const add = (type: BuildingType, count: number) => {
    for (let i = 0; i < count; i++)
      s.buildings.push({
        id: s.nextId++,
        type,
        x: 0,
        z: 0,
        built: 1,
        wear: 0,
        on: true,
        upgrades: [],
      });
  };
  s.time = RULES.summer - 60 - s.shift;
  s.stormAt = Infinity;
  s.fuel = 60;
  const text = () => threat(s)?.text ?? '';
  add('habitat', 2);
  expect(text()).toContain('V búrke bude chýbať energia');
  // Energie je dosť, chýba už len palivo.
  add('generator', 3);
  s.fuel = 25;
  expect(text()).toContain('palivo');
  expect(text()).not.toContain('V búrke bude chýbať');
});
