import { expect, it } from 'vitest';
import { DROPS, SIGNALS, SPECS, UPGRADES, type BuildingType } from '@/game/data';
import { CARDS, openOffer, places, affordable, decide } from '@/game/cards';
import {
  drillStop,
  improve,
  newStation,
  power,
  repair,
  season,
  send,
  toggle,
  slots,
  canSwitch,
  crew,
  startShift,
} from '@/game/station';
import { TREK, available, startTrek, targets, trekProblem, type Explorer } from '@/game/trek';
import { build, explore, run } from '../bot';

/** Hráč s náhodným, ale stálym vkusom: iné poradie stavieb, iné voľby, iné vylepšenia. */
function taste(seed: number, treks: boolean, stats: { go: number; relic: number; cold: number }) {
  let r = seed * 7919 + 13;
  const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const s = newStation(seed);
  const wealth = 50 + rnd() * 100;
  const want: BuildingType[] = ['turbine', 'generator', 'habitat', 'workshop', 'garage'];
  const like = Object.fromEntries(want.map((t) => [t, rnd()])) as Record<string, number>;
  s.drilling = rnd() < 0.3 ? 'full' : 'careful';
  const log: Record<string, number> = {};
  while (!s.over && s.time < 5000) {
    if (rnd() < 0.3) openOffer(s);
    while (s.cards.length) {
      const id = s.cards[0]!;
      const can = CARDS[id].map((o, i) => (affordable(s, o) ? i : -1)).filter((i) => i >= 0);
      log[id] = can[Math.floor(rnd() * can.length)]!;
      decide(s, log[id]!);
    }
    if (s.over) break;
    const { made, used } = power(s);
    s.cargo = s.fuel < (season(s).left < 130 ? 75 : 25) ? 'fuel' : 'material';
    for (const b of [...s.buildings]) if (b.wear > 0.8) repair(s, b.id);
    for (const id of [...SIGNALS, ...DROPS]) send(s, id);
    const has = (t: BuildingType) => s.buildings.some((b) => b.type === t);
    const next = (['mast', 'lab', 'drill', 'melter'] as const).find((t) => !has(t));
    const pending = s.buildings.some((b) => b.built < 1);
    if (used + 4 > made && !pending)
      build(s, like.turbine! > like.generator! ? 'turbine' : 'generator');
    if (next && !build(s, next) && !pending && crew(s).free < SPECS[next].staff)
      build(s, 'habitat');
    if (s.material > 120) startShift(s);
    // Karta o závese povie, že klin do dverí niečo stojí; kto ho má, začne šetriť.
    const saving = s.choices.hinge !== undefined && !s.perks.shard;
    if (s.material > wealth && !pending && !saving) {
      if (rnd() < 0.5) {
        const free = s.buildings.filter((b) => b.built >= 1 && b.upgrades.length < slots(s));
        const b = free[Math.floor(rnd() * free.length)];
        if (b) improve(s, b.id, UPGRADES[b.type][rnd() < 0.5 ? 0 : 1]);
      } else build(s, want.sort((a, b) => like[b]! * rnd() - like[a]! * rnd())[0]!);
    }
    for (const b of s.buildings)
      if (b.type === 'drill' && b.on === (drillStop(s) !== null) && canSwitch(s, b))
        toggle(s, b.id);
    if (treks && !trekProblem(s) && s.fuel > TREK.fuel + TREK.stove && rnd() < 0.2) {
      const team = available(s)
        .sort(() => rnd() - 0.5)
        .slice(0, 2) as [Explorer, Explorer];
      const goals = targets(s);
      startTrek(
        s,
        team,
        goals.includes('people') ? 'people' : goals[Math.floor(rnd() * goals.length)]!,
        rnd() < 0.5,
      );
      const r = explore(s, Math.floor(rnd() * 3));
      stats.go++;
      if (r.done === 'cold') stats.cold++;
      else if (r.hasRelic) stats.relic++;
    }
    run(s, 4);
  }
  return s;
}
/** Pri ladení `REPORT=1` hrá viac hráčov: na štyridsiatich je rozdiel troch výhier len náhoda. */
const COUNT = process.env.REPORT ? 120 : 40;

/** Stráži, že hra nemá len jednu správnu cestu: vyhráva aj hráč, ktorý stavia a volí podľa nálady. */
for (const treks of [false, true])
  it(
    `rozmanití hráči vyhrávajú ${treks ? 'so zostupmi' : 'aj bez zostupov'}`,
    { timeout: process.env.REPORT ? 240_000 : 60_000 },
    () => {
      const stats = { go: 0, relic: 0, cold: 0 };
      const all = Array.from({ length: COUNT }, (_, i) => taste(i + 1, treks, stats));
      const won = all.filter((s) => s.over && s.over !== 'lost');
      const ends = new Set(won.map((s) => `${s.over} ${s.over === 'home' ? s.twelfth : ''}`));
      if (process.env.REPORT) {
        const times = won.map((s) => Math.round(s.time)).sort((a, b) => a - b);
        const mean = (f: (s: (typeof won)[number]) => number) =>
          Math.round(won.reduce((sum, s) => sum + f(s), 0) / won.length);
        console.log(
          `na konci materiál ${mean((s) => s.material)}, palivo ${mean((s) => s.fuel)}, dôvera ${mean((s) => s.trust)}, spiacich ${mean((s) => s.asleep)}, miesto ${mean(places)}`,
        );
        console.log(
          `prehry ${all
            .filter((s) => !won.includes(s))
            .map((s) => {
              const { made, used } = power(s);
              return `${s.over ?? 'zaseknuté'} ${Math.round(s.time)}s/${Math.round(s.drilled * 100)}% pal ${Math.round(s.fuel)} mat ${Math.round(s.material)} en ${Math.round(made - used)} ľud ${crew(s).free}`;
            })
            .join(' | ')}`,
        );
        const saved = won.filter((s) => s.over === 'home').map((s) => s.saved);
        console.log(
          `zostupy ${JSON.stringify(stats)}, výhry ${won.length}/${COUNT}, ${times[0]}–${times.at(-1)} s,`,
        );
        console.log(`konce ${[...ends].join(', ')}, zachránení ${saved.join(' ')}`);
      }
      expect(won.length).toBeGreaterThanOrEqual(COUNT * 0.6);
      // Bez zostupov sa ťažšie šetrí na drahší koniec, na 120 hráčoch ich je tiež päť.
      expect(ends.size).toBeGreaterThanOrEqual(treks ? 4 : 3);
      expect(Math.min(...won.map((s) => s.time))).toBeGreaterThanOrEqual(1200);
    },
  );
