import { expect, it } from 'vitest';
import { play, type Style } from '../bot';

const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
const summary = (style: Style) => {
  const games = SEEDS.map((seed) => play(seed, style));
  const won = games.filter((s) => s.over && s.over !== 'lost');
  const times = won.map((s) => Math.round(s.time)).sort((a, b) => a - b);
  if (process.env.BALANCE)
    console.log(
      style,
      `výhry ${won.length}/${SEEDS.length}`,
      'časy',
      times.join(' '),
      '| prehry',
      games
        .filter((s) => s.over === 'lost')
        .map((s) => `${Math.round(s.time)}s/${Math.round(s.drilled * 100)}%`)
        .join(' '),
      '| nedohraté',
      games.filter((s) => !s.over).length,
    );
  return won.length / SEEDS.length;
};

it(
  'kto sa o stanicu stará, väčšinou vyhrá; kto len vŕta, väčšinou nie',
  { timeout: 30_000 },
  () => {
    const [careful, greedy] = [summary('careful'), summary('greedy')];
    const average = summary('average');
    if (process.env.BALANCE) summary('full');
    expect(careful).toBeGreaterThan(0.7);
    expect(average).toBeGreaterThan(0.45);
    expect(average).toBeLessThan(0.95);
    expect(greedy).toBeLessThan(0.35);
  },
);
