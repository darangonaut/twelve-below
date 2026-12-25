import { describe, expect, it } from 'vitest';
import { CARGO } from '@/engine';
import { Bot, type Strategy } from '../helpers/bot';

const REFERENCE: Strategy = { depotTrips: [12], departDay: 45, cacheEvery: 9 };
const NO_DEPOTS: Strategy = { depotTrips: [], departDay: 45, cacheEvery: 9 };
const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);

const successes = (strategy: Strategy) =>
  SEEDS.filter((seed) => new Bot(seed, strategy).play().result?.outcome === 'full').length;

describe('celá výprava iba cez príkazy hráča', () => {
  it('referenčná stratégia so skladom dosiahne pól a vráti všetkých', () => {
    const state = new Bot(1, REFERENCE).play();
    expect(state.result?.outcome).toBe('full');
    expect(state.stats.poleTick).not.toBeNull();
    expect(state.sled.tile).toBe(state.base.tile);
  });

  it('výprava bez psov skončí zle', () => {
    const state = new Bot(1, { ...REFERENCE, setup: { dogs: 0 } }).play();
    expect(state.result?.outcome).toBe('defeat');
  });

  it('sklady rozhodujú: so skladom sa vráti väčšina výprav, bez neho menšina', () => {
    expect(successes(REFERENCE)).toBeGreaterThanOrEqual(12);
    expect(successes(NO_DEPOTS)).toBeLessThanOrEqual(8);
  });

  it('v každom ticku platia medze a výprava nestojí na nepriechodnom políčku', () => {
    const bot = new Bot(3, REFERENCE);
    const { engine } = bot;
    const { tick } = engine;
    let bad = 0;
    engine.tick = () => {
      const stop = tick();
      const s = engine.state;
      const stores = [s.sled.store, s.base.store, ...s.depots.map((d) => d.store)];
      if (stores.some((store) => CARGO.some((c) => !(store[c] >= 0)))) bad++;
      if (!s.world.passable[s.sled.tile]) bad++;
      if (
        s.crew.some((m) =>
          [m.health, m.energy, m.morale, m.warmth, m.nourishment, m.hydration].some(
            (v) => !(v >= 0 && v <= 100),
          ),
        )
      )
        bad++;
      return stop;
    };
    bot.play();
    expect(bad).toBe(0);
  });
});
