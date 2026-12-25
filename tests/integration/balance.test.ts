import { describe, it } from 'vitest';
import { gameData } from '@/data';
import { dayOf } from '@/engine';
import { Bot, type Strategy } from '../helpers/bot';

const strategies: Record<string, Strategy> = {
  'bez skladov': { depotTrips: [], departDay: 45 },
  'bez skladov, odkladá': { depotTrips: [], departDay: 45, cacheEvery: 9 },
  '1 sklad': { depotTrips: [12], departDay: 45, cacheEvery: 9 },
  '2 sklady': { depotTrips: [12, 12], departDay: 50, cacheEvery: 9 },
  '2 sklady, skoro': { depotTrips: [12, 12], departDay: 25, cacheEvery: 9 },
  '2 sklady, neskoro': { depotTrips: [12, 12], departDay: 90, cacheEvery: 9 },
  '2 sklady, nútené': { depotTrips: [12, 12], departDay: 50, cacheEvery: 9, pace: 'forced' },
  '2 sklady, pomaly': { depotTrips: [12, 12], departDay: 50, cacheEvery: 9, pace: 'easy' },
  'vždy ďalej': {
    depotTrips: [12, 12],
    departDay: 50,
    cacheEvery: 9,
    prefer: ['push_on', 'cut_loose', 'leave'],
  },
  'vlna namiesto kožušín': {
    depotTrips: [12, 12],
    departDay: 50,
    cacheEvery: 9,
    setup: { clothing: 'wool' },
  },
  '1 sklad, vlna': { depotTrips: [12], departDay: 45, cacheEvery: 9, setup: { clothing: 'wool' } },
  '1 sklad, nútené': { depotTrips: [12], departDay: 45, cacheEvery: 9, pace: 'forced' },
  '1 sklad, pomaly': { depotTrips: [12], departDay: 45, cacheEvery: 9, pace: 'easy' },
  '1 sklad, skoro': { depotTrips: [12], departDay: 15, cacheEvery: 9 },
  '3 sklady': { depotTrips: [8, 14, 14], departDay: 50, cacheEvery: 9 },
  '1 sklad, 10 psov': {
    depotTrips: [12],
    departDay: 45,
    cacheEvery: 9,
    setup: { dogs: 10, sleds: 3 },
  },
  'bez psov': { depotTrips: [12, 12], departDay: 50, cacheEvery: 9, setup: { dogs: 0 } },
};

// Nie je to test, ale merací prístroj: `npm run balance` vypíše výsledky stratégií.
describe.runIf(process.env.BALANCE)('balans', () => {
  it('porovná stratégie', { timeout: 600_000 }, () => {
    const seeds = Array.from({ length: 24 }, (_, i) => i + 1);
    // BALANCE=2/4 spustí len druhú štvrtinu stratégií, aby sa dali merať súbežne.
    const [part = 1, parts = 1] = process.env.BALANCE!.split('/').map(Number);
    const selected = Object.entries(strategies).filter((_, i) => i % parts === part - 1);
    for (const [name, strategy] of selected) {
      const count: Record<string, number> = {};
      let pole = 0,
        days = 0,
        alive = 0,
        km = 0,
        health = 0;
      const events: Record<string, number> = {};
      const causes: Record<string, number> = {};
      const poleDays: number[] = [];
      for (const seed of seeds) {
        const s = new Bot(seed, strategy).play();
        const outcome = s.result?.outcome ?? 'uviazla';
        count[outcome] = (count[outcome] ?? 0) + 1;
        if (s.stats.poleTick) {
          pole++;
          poleDays.push(dayOf(gameData, s.stats.poleTick));
        }
        days += dayOf(gameData, s.tick);
        km += s.stats.km;
        const live = s.crew.filter((m) => m.alive);
        alive += live.length;
        health += live.reduce((a, m) => a + m.health, 0);
        for (const l of s.log) {
          if (l.key === 'event') events[l.params.event!] = (events[l.params.event!] ?? 0) + 1;
          if (l.key === 'member_died') causes[l.params.cause!] = (causes[l.params.cause!] ?? 0) + 1;
        }
      }
      const n = seeds.length;
      console.log(
        `${name}: ${JSON.stringify(count)} pól ${pole}/${n} (deň ${Math.round(poleDays.reduce((a, b) => a + b, 0) / (poleDays.length || 1))}) dní ${Math.round(days / n)} km ${Math.round(km / n)} živí ${(alive / n).toFixed(1)} zdravie ${Math.round(health / Math.max(1, alive))} smrť ${JSON.stringify(causes)}\n   ${Object.entries(
          events,
        )
          .map(([k, v]) => `${k} ${(v / n).toFixed(1)}`)
          .join(', ')}`,
      );
    }
  });
});
