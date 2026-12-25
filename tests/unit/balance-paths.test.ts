import { expect, it } from 'vitest';
import { summary } from '../balance';

it('s jednou ubytovňou a automatikou sa dá vyhrať, samým vŕtaním nie', { timeout: 60_000 }, () => {
  const lean = summary('lean');
  expect(lean.wins).toBeGreaterThan(0.7);
  expect(lean.shortest).toBeGreaterThan(20);
  expect(summary('greedy').wins).toBeLessThan(0.35);
});
