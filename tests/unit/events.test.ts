import { describe, expect, it } from 'vitest';
import { gameData } from '@/data';
import { CARGO, EVENT_IDS, createEngine, eventOptions, type EventId } from '@/engine';
import { marching, run } from '../helpers/game';

const withEvent = (id: EventId) =>
  marching(7, (s) => {
    s.sled.tile -= s.world.width * 3;
    s.pending = {
      id,
      memberId: s.crew[1]!.id,
      cargo: { food: 30, fuel: 5, feed: 40, parts: 2, materials: 4 },
      amount: 75,
    };
  });

describe('kritické udalosti', () => {
  it.each(EVENT_IDS)('%s zastaví čas a každá možnosť sa dá vykonať', (id) => {
    const engine = withEvent(id);
    const before = engine.serialize();
    expect(engine.tick()).toBe(true);
    expect(engine.serialize()).toEqual(before);
    const options = eventOptions(engine.state);
    expect(options.filter((o) => o.enabled).length).toBeGreaterThanOrEqual(2);
    for (const option of options.filter((o) => o.enabled)) {
      const copy = createEngine(gameData, before);
      expect(copy.execute({ type: 'RESOLVE_EVENT', option: option.id }).ok).toBe(true);
      expect(copy.state.pending).toBeNull();
      copy.tick();
      expect(copy.state.tick).toBe(before.tick + 1);
      for (const c of CARGO) expect(copy.state.sled.store[c]).toBeGreaterThanOrEqual(0);
    }
  });

  it('oprava bez dielov nie je dostupná', () => {
    const engine = withEvent('sled_broken');
    engine.state.sled.store.parts = 2;
    expect(engine.execute({ type: 'RESOLVE_EVENT', option: 'repair_parts' })).toEqual({
      ok: false,
      error: 'option_unavailable',
    });
  });

  it('vánica vznikne len z búrlivého počasia', () => {
    const calm = marching(7, (s) => void (s.weather.storm = 0.1));
    run(calm, 30);
    expect(calm.state.pending).toBeNull();
    const stormy = marching(7, (s) => void (s.weather.storm = 0.95));
    run(stormy, 5);
    expect(stormy.state.pending?.id).toBe('blizzard');
  });
});
