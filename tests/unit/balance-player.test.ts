import { expect, it } from 'vitest';
import { summary } from '../balance';

// Hra má trvať aspoň 20 minút aj bez času stráveného čítaním a premýšľaním.
it('kto hrá prvýkrát alebo reaguje neskoro, má stále dobrú šancu', { timeout: 60_000 }, () => {
  for (const style of ['novice', 'average'] as const) {
    const { wins, shortest } = summary(style);
    expect(wins, style).toBeGreaterThan(0.7);
    expect(shortest, style).toBeGreaterThan(20);
  }
});
