import { describe, expect, it } from 'vitest';
import { gameData } from '@/data';
import { createEngine, eventOptions, type Engine } from '@/engine';
import { parseState } from '@/persistence/schema';
import { marching } from '../helpers/game';

const answer = (engine: Engine) =>
  engine.execute({
    type: 'RESOLVE_EVENT',
    option: eventOptions(engine.state).find((o) => o.enabled)!.id,
  });

/** Odohrá do daného ticku; `batch` = koľko tickov naraz spraví jedna snímka. */
function play(engine: Engine, untilTick: number, batch: number) {
  while (engine.state.tick < untilTick && !engine.state.result) {
    for (let i = 0; i < batch && engine.state.tick < untilTick; i++) engine.tick();
    if (engine.state.pending) answer(engine);
  }
  return engine.serialize();
}

describe('determinizmus', () => {
  it('rýchlosť (počet tickov na snímku) nemení výsledok', () => {
    const slow = play(marching(11), 6000, 1);
    expect(slow.log.some((l) => l.key === 'event')).toBe(true);
    expect(play(marching(11), 6000, 4)).toEqual(slow);
    expect(play(marching(11), 6000, 144)).toEqual(slow);
  });

  it('uloženie uprostred hry nezmení ďalší vývoj', () => {
    const straight = play(marching(12), 5000, 1);
    const half = marching(12);
    play(half, 2345, 1);
    const saved = parseState(JSON.parse(JSON.stringify(half.serialize())));
    expect(play(createEngine(gameData, saved), 5000, 1)).toEqual(straight);
  });

  it('uloženie s čakajúcou udalosťou zachová udalosť aj jej následky', () => {
    const engine = marching(11);
    while (!engine.state.pending) engine.tick();
    const saved = parseState(JSON.parse(JSON.stringify(engine.serialize())));
    expect(saved.pending).toEqual(engine.state.pending);
    const loaded = createEngine(gameData, saved);
    answer(engine);
    answer(loaded);
    const target = engine.state.tick + 2000;
    expect(play(loaded, target, 3)).toEqual(play(engine, target, 1));
  });
});
