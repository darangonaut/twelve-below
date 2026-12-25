import { expect, it } from 'vitest';
import { summary } from '../balance';

it('kto sa o stanicu stará, vyhrá, aj keď vŕta naplno', { timeout: 60_000 }, () => {
  for (const style of ['careful', 'full'] as const) {
    const { wins, shortest } = summary(style);
    expect(wins, style).toBeGreaterThan(0.7);
    expect(shortest, style).toBeGreaterThan(20);
  }
});
