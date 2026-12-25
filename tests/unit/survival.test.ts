import { describe, expect, it } from 'vitest';
import { gameData } from '@/data';
import { CARGO, TASKS, createEngine, loadFactor, supplyDays, dailyUse, type Task } from '@/engine';
import { marching, newState, run } from '../helpers/game';

describe('posádka', () => {
  it('za deň pochodu sama vystrieda pochod, stavbu tábora, jedlo aj odpočinok', () => {
    const engine = marching();
    const seen = new Set<Task>();
    for (let i = 0; i < 288; i++) {
      engine.tick();
      if (engine.state.pending) break;
      engine.state.crew.forEach((m) => seen.add(m.task));
    }
    for (const task of ['march', 'camp', 'eat', 'rest'] as const) expect(seen).toContain(task);
    for (const task of seen) expect(TASKS).toContain(task);
  });

  it('ohrozený člen v tábore odpočíva namiesto pridelenej práce', () => {
    const state = newState();
    state.base.progress = 100;
    state.equipment.sleds = 40;
    const mechanic = state.crew.find((m) => m.role === 'mechanic')!;
    const healthy = createEngine(gameData, state);
    healthy.tick();
    expect(healthy.state.crew.find((m) => m.role === 'mechanic')!.task).toBe('repair');
    mechanic.health = 30;
    const hurt = createEngine(gameData, state);
    hurt.tick();
    expect(hurt.state.crew.find((m) => m.role === 'mechanic')!.task).toBe('rest');
  });

  it('bez jedla a paliva chradne až do konca výpravy a zásoby neklesnú pod nulu', () => {
    const engine = marching(7, (s) => {
      s.sled.store = { food: 3, fuel: 1, feed: 5, parts: 0, materials: 0 };
    });
    for (let i = 0; i < 144 * 60 && !engine.state.result; i++) {
      if (engine.state.pending)
        engine.execute({
          type: 'RESOLVE_EVENT',
          option:
            engine.state.pending.id === 'dogs_exhausted'
              ? 'push_on'
              : engine.state.pending.id === 'blizzard'
                ? 'shelter'
                : engine.state.pending.id === 'crevasse'
                  ? 'cut_loose'
                  : engine.state.pending.id === 'route_blocked'
                    ? 'stay'
                    : engine.state.pending.id === 'lost_supplies'
                      ? 'leave'
                      : engine.state.pending.id === 'critical_condition'
                        ? 'treat'
                        : engine.state.pending.id === 'frostbite'
                          ? 'warm_up'
                          : 'push_on',
        });
      engine.tick();
      for (const c of CARGO) expect(engine.state.sled.store[c]).toBeGreaterThanOrEqual(0);
      expect(engine.state.sled.water).toBeGreaterThanOrEqual(0);
    }
    expect(engine.state.result?.outcome).toBe('defeat');
  });
});

describe('zásoby', () => {
  it('znížené dávky naozaj šetria jedlo', () => {
    const eaten = (rations: 'full' | 'reduced') => {
      const engine = marching(7, (s) => {
        s.plan.rations = rations;
        s.crew.forEach((m) => (m.nourishment = 60));
      });
      engine.execute({ type: 'SET_ORDER', order: 'camp' });
      engine.state.sled.tile -= engine.state.world.width;
      run(engine, 1440);
      return 300 - engine.state.sled.store.food;
    };
    expect(eaten('reduced')).toBeLessThan(eaten('full') * 0.75);
  });

  it('odhad dennej spotreby sedí so simuláciou do 20 %', () => {
    const engine = marching();
    let days = 0;
    const start = { ...engine.state.sled.store };
    while (days < 6) {
      run(engine, 144);
      if (engine.state.pending) engine.execute({ type: 'RESOLVE_EVENT', option: 'shelter' });
      days++;
    }
    expect(engine.state.tick).toBe(144 * 6);
    const use = dailyUse(engine.state, gameData);
    for (const c of ['food', 'fuel', 'feed'] as const) {
      const actual = (start[c] - engine.state.sled.store[c]) / days;
      expect(actual / use[c], c).toBeGreaterThan(0.8);
      expect(actual / use[c], c).toBeLessThan(1.2);
    }
    expect(supplyDays(engine.state, gameData, engine.state.sled.store).food).toBeGreaterThan(40);
  });
});

describe('záťaž', () => {
  it('ťažšie sane idú pomalšie', () => {
    const state = newState();
    expect(loadFactor(state, gameData, 900)).toBeLessThan(loadFactor(state, gameData, 300));
    const km = (food: number) => {
      const engine = marching(
        7,
        (s) => void (s.sled.store = { food, fuel: 20, feed: 60, parts: 0, materials: 0 }),
      );
      run(engine, 100);
      return engine.state.stats.km;
    };
    expect(km(800)).toBeLessThan(km(100) * 0.95);
  });
});
