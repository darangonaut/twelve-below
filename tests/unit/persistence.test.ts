import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { SaveService } from '@/persistence/saves';
import { SaveError, parseState } from '@/persistence/schema';
import { newState } from '../helpers/game';

it('uloží, načíta a vypíše pozíciu', async () => {
  const service = new SaveService('test-1');
  const state = newState();
  await service.save('slot-1', state, '2026-01-01T00:00:00Z');
  expect(await service.load('slot-1')).toEqual(state);
  expect(await service.load('slot-2')).toBeNull();
  expect(await service.list()).toMatchObject([{ id: 'slot-1', tick: 0, alive: 5 }]);
  await service.remove('slot-1');
  expect(await service.list()).toEqual([]);
});

it('neplatný stav neprepíše dobré uloženie', async () => {
  const service = new SaveService('test-2');
  const good = newState();
  await service.save('auto', good, 'x');
  const bad = newState();
  bad.sled.store.food = -1;
  await expect(service.save('auto', bad, 'y')).rejects.toBeInstanceOf(SaveError);
  expect(await service.load('auto')).toEqual(good);
});

it('odmietne novšiu verziu, neznámu starú verziu a poškodené dáta', () => {
  const state = newState();
  expect(() => parseState({ ...state, schemaVersion: 99 })).toThrow(SaveError);
  expect(() => parseState({ ...state, schemaVersion: 0 })).toThrow(/migrácia/);
  expect(() => parseState({ ...state, crew: [] })).toThrow(SaveError);
  expect(() => parseState(null)).toThrow(SaveError);
});
