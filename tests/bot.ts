import { DROPS, SIGNALS, SPECS, UPGRADES, type BuildingType } from '@/game/data';
import { CARDS, affordable, decide } from '@/game/cards';
import { STEP } from '@/game/data';
import { closeTrek, step, stepCost, wayBack, type Trek } from '@/game/trek';
import {
  canSwitch,
  crew,
  drillStop,
  improve,
  newStation,
  place,
  placeProblem,
  power,
  repair,
  season,
  send,
  tick,
  toggle,
  unlocked,
  type Station,
} from '@/game/station';

export const run = (s: Station, seconds: number) => {
  for (let i = 0; i < seconds / STEP; i++) tick(s);
};
/** Postaví budovu na prvom voľnom mieste. */
export function build(s: Station, type: BuildingType): boolean {
  if (!unlocked(s, type) || ['material', 'crew'].includes(placeProblem(s, type, 14, 14) ?? ''))
    return false;
  for (let z = 10; z < 42; z++)
    for (let x = 10; x < 44; x++) if (!placeProblem(s, type, x, z)) return place(s, type, x, z);
  return false;
}

export type Style = 'careful' | 'average' | 'greedy' | 'full' | 'lean';
/** `careful` sa stará o stanicu, `greedy` len stavia a vŕta, `full` je `careful` s vrtom naplno,
 * `average` si problém všimne až po chvíli a nepotrebné budovy nevypína. */
export function play(seed: number, style: Style, limit = 4000): Station {
  const s = newStation(seed);
  const plan: BuildingType[] =
    style === 'greedy'
      ? ['mast', 'lab', 'habitat', 'generator', 'drill', 'melter']
      : [
          'mast',
          'lab',
          'habitat',
          'generator',
          'turbine',
          'drill',
          'habitat',
          'workshop',
          'turbine',
          'generator',
          'turbine',
          'melter',
          'turbine',
        ];
  // `lean` má jedinú ubytovňu a namiesto ďalších ľudí stavia automatiku.
  if (style === 'lean') plan.splice(6, 1);
  if (style === 'full' || style === 'greedy') s.drilling = 'full';
  while (!s.over && s.time < limit) {
    while (s.cards.length > 0)
      decide(
        s,
        CARDS[s.cards[0]!].findIndex((o) => affordable(s, o)),
      );
    if (s.over) break;
    const awake = style !== 'average' || Math.floor(s.time) % 25 === 0;
    if (style !== 'greedy' && awake) {
      const soon = !season(s).winter && season(s).left < 130;
      s.cargo = s.fuel < (soon ? 75 : 25) ? 'fuel' : 'material';
      for (const b of [...s.buildings]) if (b.wear > 0.7) repair(s, b.id);
      // Čo nemá prácu, to len žerie energiu.
      const idle = (type: BuildingType) =>
        (type === 'lab' && s.samples.length === 0) ||
        (type === 'drill' && drillStop(s) !== null) ||
        (type === 'melter' && s.layer !== 1);
      for (const b of style === 'average' ? [] : s.buildings) {
        const short = power(s).efficiency < 1 && b.type === 'drill' && s.warmth < 50;
        if (b.on === (idle(b.type) || short) && canSwitch(s, b)) toggle(s, b.id);
      }
    }
    if (style === 'lean') {
      const target = s.buildings.find((b) => b.built >= 1 && !b.upgrade && SPECS[b.type].staff > 0);
      const [first, second] = target ? UPGRADES[target.type] : [];
      if (target && s.material > 45) improve(s, target.id, first === 'auto' ? first : second!);
    } else if (style === 'careful' || style === 'full') {
      // Vylepšuje, čo príde, striedavo jedným aj druhým spôsobom.
      const b = s.buildings.find((one) => one.built >= 1 && !one.upgrade);
      if (b && s.material > 100) improve(s, b.id, UPGRADES[b.type][(seed + b.id) % 2]!);
    }
    if (plan[0] && build(s, plan[0])) plan.shift();
    // Prebytok ide do energie na ďalšiu zimu; `average` naň myslí, až keď má plný sklad.
    else if (style !== 'greedy' && s.material > (style === 'average' ? 160 : 90)) {
      const { made, used } = power(s);
      if (made < used + 14) build(s, 'turbine');
    }
    for (const id of [...SIGNALS, ...DROPS]) send(s, id);
    run(s, 1);
  }
  return s;
}

/** Človek pri prvej hre: stavia to, čo mu hra práve povie, naraz spraví jednu vec za pár sekúnd,
 * opravuje až pokazené, nič nevypína a na zimu myslí až po upozornení. */
export function novice(seed: number, limit = 4000): Station {
  const s = newStation(seed);
  const has = (type: BuildingType) => s.buildings.some((b) => b.type === type);
  while (!s.over && s.time < limit) {
    while (s.cards.length > 0) {
      const options = CARDS[s.cards[0]!];
      const pick = (seed + Math.floor(s.time)) % options.length;
      decide(s, affordable(s, options[pick]!) ? pick : options.findIndex((o) => affordable(s, o)));
    }
    if (s.over) break;
    const { winter, left } = season(s);
    s.cargo = s.fuel < 15 || (!winter && left < 120 && s.fuel < 60) ? 'fuel' : 'material';
    const act = () => {
      const broken = s.buildings.find((b) => b.wear >= 1);
      if (broken && repair(s, broken.id)) return;
      for (const id of [...SIGNALS, ...DROPS]) if (send(s, id)) return;
      const { made, used } = power(s);
      if (used > made) return void (build(s, 'turbine') || build(s, 'generator'));
      const next = (['mast', 'lab', 'drill', 'melter'] as const).find(
        (type) => !has(type) && unlocked(s, type),
      );
      if (next) {
        if (!build(s, next) && crew(s).free < 3) build(s, 'habitat');
      } else if (!has('workshop')) build(s, 'workshop');
      else if (s.material > 120) build(s, 'turbine');
    };
    act();
    run(s, 8);
  }
  return s;
}

/** Prejde zostup: ide k cieľu, kým mu ostáva teplo na návrat, a na zlom mieste sa otočí. */
export function explore(s: Station, spare: number) {
  const t = s.trek!;
  while (!t.done) {
    const links = t.rooms[t.at]!.links;
    const last = t.rooms.length - 1;
    const safe = links
      .filter((id) => !t.rooms[id]!.visited)
      .filter(
        (id) =>
          t.heat - stepCost(t, id) - spare >
          Math.min(wayBack(t), 9) + (t.rooms[id]!.kind === 'gap' ? 3 : 0),
      );
    const value = (id: number) => {
      const room = t.rooms[id]!;
      const gain = { warm: 5, crates: 3, barrels: 3, rubble: 2, gap: 2, voice: 1 } as Record<
        string,
        number
      >;
      return (id === last ? 20 : 0) + (t.hasRelic ? 0 : room.col * 3) + (gain[room.kind] ?? 0);
    };
    const next = safe.sort((a, b) => value(b) - value(a))[0];
    if (next !== undefined && !(t.hasRelic && t.heat - wayBack(t) < 4)) {
      step(s, next);
      continue;
    }
    // Späť najkratšou známou cestou.
    const back = links
      .filter((id) => t.rooms[id]!.visited)
      .sort((a, b) => home(t, a) - home(t, b))[0]!;
    step(s, back);
  }
  const { done, hasRelic } = t;
  closeTrek(s);
  return { done, hasRelic };
}
const home = (t: Trek, from: number) => wayBack({ ...t, at: from });
