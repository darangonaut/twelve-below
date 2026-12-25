import { describe, expect, it } from 'vitest';
import { gameData } from '@/data';
import {
  CARGO,
  createEngine,
  createExpedition,
  sledCapacity,
  storeWeight,
  validateSetup,
  type Command,
  type GameState,
} from '@/engine';
import { random } from '@/engine/random';
import { REFERENCE_SETUP } from '../helpers/bot';
import { marching, newState, run } from '../helpers/game';

const totals = (s: Readonly<GameState>) =>
  CARGO.map(
    (c) => s.sled.store[c] + s.base.store[c] + s.depots.reduce((sum, d) => sum + d.store[c], 0),
  );

describe('príprava', () => {
  const setup = { ...REFERENCE_SETUP, seed: 1 };
  it('referenčná výbava sa zmestí do rozpočtu', () => {
    expect(validateSetup(gameData, setup)).toBeNull();
  });
  it('odmietne neúplnú posádku, prečerpanie aj záporné množstvo', () => {
    expect(validateSetup(gameData, { ...setup, crew: setup.crew.slice(1) })).toBe('crew');
    expect(validateSetup(gameData, { ...setup, dogs: 40, sleds: 5 })).toBe('budget');
    const cargo = { ...setup.cargo, food: -5 };
    expect(validateSetup(gameData, { ...setup, cargo })).toBe('amounts');
    expect(() => createExpedition(gameData, { ...setup, cargo })).toThrow();
  });
});

describe('presun zásob', () => {
  it('náhodné presuny medzi základňou, saňami a skladom zachovajú každé množstvo', () => {
    const state = newState();
    const depotTile = state.base.tile - state.world.width;
    state.sled.store.materials = 20;
    state.depots.push({
      id: 'S1',
      tile: depotTile,
      store: { food: 50, fuel: 5, feed: 9, parts: 1, materials: 0 },
    });
    const engine = createEngine(gameData, state);
    const before = totals(engine.state);
    const rng = { rng: 99 };
    let accepted = 0;
    for (let i = 0; i < 3000; i++) {
      (engine.state as GameState).sled.tile = i % 2 ? depotTile : state.base.tile;
      const amounts = Object.fromEntries(CARGO.map((c) => [c, (random(rng) - 0.5) * 60]));
      const snapshot = i % 100 === 0 ? engine.serialize() : null;
      const result = engine.execute({ type: 'TRANSFER', place: i % 2 ? 'S1' : 'base', amounts });
      if (result.ok) accepted++;
      else if (snapshot) expect(engine.serialize()).toEqual(snapshot);
      expect(storeWeight(engine.state.sled.store)).toBeLessThanOrEqual(
        sledCapacity(state, gameData) + 1e-3,
      );
      for (const c of CARGO) expect(engine.state.sled.store[c]).toBeGreaterThanOrEqual(0);
    }
    expect(accepted).toBeGreaterThan(100);
    totals(engine.state).forEach((value, i) => expect(value).toBeCloseTo(before[i]!, 6));
  });

  it('nedovolí preťažiť sane ani siahnuť na vzdialený sklad', () => {
    const engine = createEngine(gameData, newState());
    expect(engine.execute({ type: 'TRANSFER', place: 'base', amounts: { feed: -961 } })).toEqual({
      ok: false,
      error: 'over_capacity',
    });
    expect(engine.execute({ type: 'TRANSFER', place: 'base', amounts: { feed: -5000 } })).toEqual({
      ok: false,
      error: 'not_enough',
    });
    expect(engine.execute({ type: 'TRANSFER', place: 'base', amounts: { feed: NaN } })).toEqual({
      ok: false,
      error: 'invalid',
    });
    expect(engine.execute({ type: 'TRANSFER', place: 'S1', amounts: { food: 1 } })).toEqual({
      ok: false,
      error: 'not_at_place',
    });
  });

  it('sklad stojí materiál a nedá sa postaviť za pochodu ani na základni', () => {
    const engine = marching();
    expect(engine.execute({ type: 'BUILD_DEPOT' })).toEqual({ ok: false, error: 'at_base' });
    run(engine, 5);
    expect(engine.state.sled.leg).not.toBeNull();
    expect(engine.execute({ type: 'BUILD_DEPOT' })).toEqual({ ok: false, error: 'moving' });
    expect(engine.execute({ type: 'STOP_AT_NEXT' }).ok).toBe(true);
    for (let i = 0; i < 400 && engine.state.sled.leg; i++) engine.tick();
    const { materials } = engine.state.sled.store;
    expect(engine.execute({ type: 'BUILD_DEPOT' }).ok).toBe(true);
    expect(engine.state.sled.store.materials).toBe(materials - gameData.balance.depot.materials);
    expect(engine.execute({ type: 'BUILD_DEPOT' })).toEqual({ ok: false, error: 'depot_exists' });
  });
});

describe('trasa', () => {
  it('odmietne známy nepriechodný cieľ a neplatné políčko', () => {
    const engine = createEngine(gameData, newState());
    const { world } = engine.state;
    const sea = world.passable.findIndex((p, i) => p === 0 && world.explored[i] === 1);
    expect(engine.execute({ type: 'SET_ROUTE', waypoints: [sea] })).toEqual({
      ok: false,
      error: 'impassable',
    });
    expect(engine.execute({ type: 'SET_ROUTE', waypoints: [99999] })).toEqual({
      ok: false,
      error: 'invalid',
    });
  });

  it('otočenie uprostred políčka nepreskočí ani kilometer', () => {
    const engine = marching();
    run(engine, 5);
    const { km, totalKm, from, to } = engine.state.sled.leg!;
    expect(engine.execute({ type: 'SET_ROUTE', waypoints: [engine.state.base.tile] }).ok).toBe(
      true,
    );
    const leg = engine.state.sled.leg!;
    expect([leg.from, leg.to]).toEqual([to, from]);
    expect(leg.km).toBeCloseTo(totalKm - km);
  });
});

it('počas čakajúcej udalosti prejde len jej vyriešenie', () => {
  const engine = marching(7, (s) => void (s.pending = { id: 'blizzard' }));
  const commands: Command[] = [
    { type: 'SET_PACE', pace: 'forced' },
    { type: 'SET_ORDER', order: 'camp' },
    { type: 'END_EXPEDITION' },
  ];
  for (const c of commands)
    expect(engine.execute(c)).toEqual({ ok: false, error: 'event_pending' });
  expect(engine.execute({ type: 'RESOLVE_EVENT', option: 'rescue' })).toEqual({
    ok: false,
    error: 'option_unavailable',
  });
  expect(engine.execute({ type: 'RESOLVE_EVENT', option: 'shelter' }).ok).toBe(true);
});
