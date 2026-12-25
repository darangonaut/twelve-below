import type { GameData } from '@/data';
import { eventOptions, resolveEvent } from './events';
import { setRoute } from './movement';
import { addLog, atBase, depotAt, emptyStore, sledCapacity, storeWeight } from './state';
import {
  CARGO,
  DUTIES,
  ORDERS,
  PACES,
  RATIONS,
  type Command,
  type CommandError,
  type CommandResult,
  type GameState,
} from './types';
import { finish } from './outcome';

const fail = (error: CommandError): CommandResult => ({ ok: false, error });
const OK: CommandResult = { ok: true };

/** Overí celý príkaz ešte pred zmenou stavu, takže neplatný príkaz nič nezmení. */
export function execute(state: GameState, data: GameData, command: Command): CommandResult {
  if (state.result) return fail('game_over');
  if (state.pending && command.type !== 'RESOLVE_EVENT') return fail('event_pending');
  const { plan, sled } = state;

  switch (command.type) {
    case 'SET_ROUTE': {
      const valid = command.waypoints.every(
        (t) => Number.isInteger(t) && t >= 0 && t < state.world.terrain.length,
      );
      if (!valid || command.waypoints.length === 0) return fail('invalid');
      if (command.waypoints.some((t) => state.world.explored[t] && !state.world.passable[t]))
        return fail('impassable');
      if (!sled.leg && command.waypoints.every((t) => t === sled.tile)) return fail('invalid');
      return setRoute(state, data, command.waypoints) ? OK : fail('no_route');
    }
    case 'SET_ORDER':
      if (!ORDERS.includes(command.order)) return fail('invalid');
      if (command.order === 'march' && !sled.leg && plan.path.length === 0) return fail('no_route');
      plan.order = command.order;
      return OK;
    case 'SET_PACE':
      if (!PACES.includes(command.pace)) return fail('invalid');
      plan.pace = command.pace;
      return OK;
    case 'SET_RATIONS':
      if (!RATIONS.includes(command.rations)) return fail('invalid');
      plan.rations = command.rations;
      return OK;
    case 'SET_DUTY': {
      const member = state.crew.find((m) => m.id === command.memberId);
      if (!member?.alive || !DUTIES.includes(command.duty)) return fail('invalid');
      member.duty = command.duty;
      return OK;
    }
    case 'STOP_AT_NEXT':
      if (!sled.leg) return fail('invalid');
      plan.path = [];
      plan.waypoints = [sled.leg.to];
      return OK;
    case 'BUILD_DEPOT': {
      if (sled.leg) return fail('moving');
      if (atBase(state)) return fail('at_base');
      if (depotAt(state, sled.tile)) return fail('depot_exists');
      const { materials, buildTicks } = data.balance.depot;
      if (sled.store.materials < materials) return fail('no_materials');
      sled.store.materials -= materials;
      state.depotCounter++;
      const id = `S${state.depotCounter}`;
      state.depots.push({ id, tile: sled.tile, store: emptyStore() });
      plan.delayUntil = Math.max(plan.delayUntil, state.tick) + buildTicks;
      addLog(state, 'milestone', 'depot_built', { depot: id });
      return OK;
    }
    case 'TRANSFER': {
      if (sled.leg) return fail('moving');
      const place =
        command.place === 'base'
          ? atBase(state) && state.base
          : depotAt(state, sled.tile)?.id === command.place && depotAt(state, sled.tile);
      if (!place) return fail('not_at_place');
      const amounts = CARGO.map((c) => ({ c, amount: command.amounts[c] ?? 0 }));
      if (amounts.some(({ amount }) => !Number.isFinite(amount))) return fail('invalid');
      if (amounts.some(({ c, amount }) => amount > sled.store[c] || -amount > place.store[c]))
        return fail('not_enough');
      const change = amounts.reduce((sum, { amount }) => sum - amount, 0);
      if (change > 0 && storeWeight(sled.store) + change > sledCapacity(state, data) + 1e-6)
        return fail('over_capacity');
      for (const { c, amount } of amounts) {
        sled.store[c] -= amount;
        place.store[c] += amount;
      }
      const name = command.place;
      const stored = amounts.reduce((sum, { amount }) => sum + Math.max(0, amount), 0);
      const taken = amounts.reduce((sum, { amount }) => sum + Math.max(0, -amount), 0);
      if (stored >= 0.5)
        addLog(state, 'routine', 'stored', { kg: Math.round(stored), depot: name });
      if (taken >= 0.5) addLog(state, 'routine', 'taken', { kg: Math.round(taken), depot: name });
      return OK;
    }
    case 'RESOLVE_EVENT': {
      if (!state.pending) return fail('no_event');
      const option = eventOptions(state).find((o) => o.id === command.option);
      if (!option?.enabled) return fail('option_unavailable');
      resolveEvent(state, data, option);
      return OK;
    }
    case 'END_EXPEDITION':
      if (!atBase(state)) return fail('not_at_base');
      finish(state);
      return OK;
  }
}
