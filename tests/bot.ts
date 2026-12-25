import { DROPS, SIGNALS, type BuildingType } from '@/game/data';
import { CARDS, affordable, decide } from '@/game/cards';
import { STEP } from '@/game/data';
import {
  canSwitch,
  drillStop,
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

export type Style = 'careful' | 'average' | 'greedy' | 'full';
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
