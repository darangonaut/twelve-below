import type { GameData } from '@/data';
import { setRoute, navigation } from './movement';
import { clamp, random } from './random';
import {
  addLog,
  alive,
  atBase,
  cooldown,
  isIncapacitated,
  sledCapacity,
  skillOf,
  storeWeight,
} from './state';
import { CARGO, type CargoStore, type EventId, type GameState, type OptionId } from './types';

/** Možnosť s odhadom následkov. Šanca a čas sú to, s čím engine naozaj počíta. */
export interface EventOption {
  id: OptionId;
  enabled: boolean;
  hours?: number;
  chance?: number;
  parts?: number;
  fuel?: number;
  health?: number;
  morale?: number;
  losesCargo?: boolean;
  dogs?: number;
}

const HOUR = 6;

function open(state: GameState, id: EventId, extra: Partial<GameState['pending'] & object> = {}) {
  state.pending = { id, ...extra };
}

/** Podiel nákladu, o ktorý možno prísť. */
function shareOfCargo(state: GameState, min: number, max: number): CargoStore {
  const share = min + random(state) * (max - min);
  return Object.fromEntries(CARGO.map((c) => [c, state.sled.store[c] * share])) as CargoStore;
}

/** Vznik kritických udalostí. Každá vychádza zo stavu výpravy a sveta, nie z holej náhody. */
export function checkEvents(state: GameState, data: GameData, km: number): void {
  const e = data.balance.events;
  const { sled, plan, weather, world } = state;
  if (weather.storm < data.balance.weather.blizzardOver) delete state.cooldowns['blizzard'];
  if (state.pending || atBase(state)) return;
  const marching = km > 0;
  const pace = data.balance.movement.pace[plan.pace];

  if (marching) {
    const risk = sled.leg
      ? (world.risk[sled.leg.from]! + world.risk[sled.leg.to]!) / 2
      : world.risk[sled.tile]!;
    const scouting = state.crew.some((m) => m.role === 'scout' && m.duty === 'scout' && m.alive);
    const caution = 1 - skillOf(state, 'scout') * (scouting ? 0.55 : 0.2);
    const blind = 1 + (1 - weather.visibility) * 1.5;
    if (random(state) < km * e.crevassePerKm * risk * pace.risk * caution * blind) {
      const crew = alive(state);
      const victim = crew[Math.floor(random(state) * crew.length)]!;
      return open(state, 'crevasse', {
        memberId: victim.id,
        cargo: shareOfCargo(state, 0.12, 0.3),
      });
    }
    const loose = (1.6 - state.equipment.sleds / 100) * pace.risk * blind;
    if (storeWeight(sled.store) > 50 && random(state) < km * e.lostPerKm * loose)
      return open(state, 'lost_supplies', { cargo: shareOfCargo(state, 0.05, 0.12) });
  }

  if (
    marching &&
    weather.storm >= data.balance.weather.blizzard &&
    state.cooldowns['blizzard'] === undefined
  ) {
    state.cooldowns['blizzard'] = state.tick;
    return open(state, 'blizzard');
  }
  if (!marching) return;
  if (state.equipment.sleds < e.sledBroken && cooldown(state, 'sled_broken', 288))
    return open(state, 'sled_broken');
  const frozen = alive(state).find((m) => m.warmth < e.frostbiteWarmth);
  if (frozen && cooldown(state, 'frostbite', 288))
    return open(state, 'frostbite', { memberId: frozen.id });
  const critical = alive(state).find((m) => m.health < e.criticalHealth);
  if (critical && cooldown(state, `critical_${critical.id}`, 720))
    return open(state, 'critical_condition', { memberId: critical.id });
  if (
    sled.dogs > 0 &&
    sled.dogCondition < e.dogsExhausted &&
    cooldown(state, 'dogs_exhausted', 432)
  )
    return open(state, 'dogs_exhausted');
}

const culled = (state: GameState) => Math.ceil(state.sled.dogs / 4);

export function eventOptions(state: GameState): EventOption[] {
  const pending = state.pending;
  if (!pending) return [];
  const parts = state.sled.store.parts;
  switch (pending.id) {
    case 'blizzard':
      return [
        { id: 'shelter', enabled: true },
        { id: 'push_on', enabled: true, morale: -8 },
      ];
    case 'crevasse':
      return [
        {
          id: 'rescue',
          enabled: true,
          hours: 5,
          chance: clamp(
            0.5 + 0.25 * skillOf(state, 'scout') + 0.2 * skillOf(state, 'mechanic'),
            0,
            0.95,
          ),
        },
        { id: 'cut_loose', enabled: true, hours: 1, losesCargo: true, morale: -6 },
      ];
    case 'sled_broken':
      return [
        { id: 'repair_parts', enabled: parts >= 8, hours: 4, parts: 8 },
        { id: 'improvise', enabled: true, hours: 8, morale: -5 },
        { id: 'push_on', enabled: true },
      ];
    case 'frostbite':
      return [
        { id: 'warm_up', enabled: true, hours: 14, fuel: Math.min(2, state.sled.store.fuel) },
        { id: 'push_on', enabled: true, health: -15, morale: -5 },
      ];
    case 'lost_supplies':
      return [
        {
          id: 'search',
          enabled: true,
          hours: 4,
          chance: clamp(0.25 + 0.4 * state.weather.visibility + 0.25 * navigation(state), 0, 0.95),
        },
        { id: 'leave', enabled: true, losesCargo: true },
      ];
    case 'critical_condition':
      return [
        {
          id: 'treat',
          enabled: true,
          hours: 36,
          health: Math.round(6 + 14 * skillOf(state, 'doctor')),
        },
        { id: 'push_on', enabled: true, health: -5, morale: -8 },
      ];
    case 'dogs_exhausted':
      return [
        // Bez krmiva by oddych psom len ubral sily.
        { id: 'rest_dogs', enabled: state.sled.store.feed > state.sled.dogs, hours: 36 },
        { id: 'cull_dogs', enabled: true, dogs: -culled(state), morale: -8 },
        { id: 'push_on', enabled: true },
      ];
    case 'route_blocked':
      return [
        { id: 'detour', enabled: state.plan.path.length > 0 },
        { id: 'return', enabled: true },
        { id: 'stay', enabled: true },
      ];
  }
}

function lose(state: GameState, cargo: CargoStore) {
  for (const c of CARGO) state.sled.store[c] = Math.max(0, state.sled.store[c] - cargo[c]);
}

/** Vykoná rozhodnutie hráča. Volajúci už overil, že možnosť je dostupná. */
export function resolveEvent(state: GameState, data: GameData, option: EventOption): void {
  const pending = state.pending!;
  const { plan, sled } = state;
  const member = state.crew.find((m) => m.id === pending.memberId);
  const cargoKg = pending.cargo ? Math.round(storeWeight(pending.cargo)) : 0;
  state.pending = null;
  addLog(state, 'decision', 'resolved', { event: pending.id, option: option.id });

  const hours = option.hours ?? 0;
  const morale = option.morale ?? 0;
  for (const m of alive(state)) m.morale = clamp(m.morale + morale, 0, 100);
  if (option.parts) sled.store.parts -= option.parts;
  if (option.losesCargo && pending.cargo) lose(state, pending.cargo);
  // Zdravie z odhadu platí postihnutému; smrť vyhodnotí až najbližší tick.
  if (option.health && member) member.health = clamp(member.health + option.health, 0, 100);

  const succeeded = option.chance === undefined || random(state) < option.chance;
  switch (option.id) {
    case 'shelter':
      plan.holdStorm = true;
      break;
    case 'rescue':
      plan.delayUntil = state.tick + hours * HOUR;
      state.equipment.sleds = Math.max(0, state.equipment.sleds - 6);
      if (succeeded) addLog(state, 'routine', 'rescue_ok');
      else {
        lose(state, pending.cargo!);
        if (member) member.health = Math.max(0, member.health - 35);
        addLog(state, 'warning', 'rescue_failed', { kg: cargoKg, member: member?.id ?? '' });
      }
      break;
    case 'cut_loose':
    case 'leave':
      plan.delayUntil = state.tick + hours * HOUR;
      break;
    case 'repair_parts':
    case 'improvise':
      plan.delayUntil = state.tick + hours * HOUR;
      state.equipment.sleds = Math.min(100, state.equipment.sleds + (option.parts ? 45 : 18));
      break;
    case 'search':
      plan.delayUntil = state.tick + hours * HOUR;
      if (succeeded) addLog(state, 'routine', 'search_ok');
      else {
        lose(state, pending.cargo!);
        addLog(state, 'warning', 'search_failed', { kg: cargoKg });
      }
      break;
    case 'warm_up':
      plan.holdUntil = state.tick + hours * HOUR;
      sled.store.fuel -= option.fuel ?? 0;
      if (member) member.warmth = Math.max(member.warmth, 45);
      break;
    case 'treat':
    case 'rest_dogs':
      plan.holdUntil = state.tick + hours * HOUR;
      break;
    case 'cull_dogs': {
      const count = culled(state);
      sled.dogs -= count;
      sled.dogCondition = Math.min(100, sled.dogCondition + 12);
      const room = Math.max(0, sledCapacity(state, data) - storeWeight(sled.store));
      sled.store.feed += Math.min(room, count * data.balance.dogs.feedPerDog);
      break;
    }
    case 'return':
      plan.order = setRoute(state, data, [state.base.tile]) ? 'march' : 'camp';
      break;
    case 'stay':
      plan.order = 'camp';
      break;
    case 'detour':
    case 'push_on':
      break;
  }
}

/** Varovania, ktoré stoja za zastavenie času, ale nevyžadujú rozhodnutie. */
export function checkWarnings(
  state: GameState,
  data: GameData,
  days: Record<'food' | 'fuel' | 'feed', number>,
): void {
  const limit = data.balance.events.lowSupplyDays;
  if (!atBase(state)) {
    for (const c of ['food', 'fuel', 'feed'] as const) {
      if (days[c] < limit && cooldown(state, `low_${c}`, 144 * 6))
        addLog(state, 'warning', `low_${c}`, { days: Math.floor(days[c]) }, true);
    }
  }
  for (const m of alive(state)) {
    if (m.health < 50 && cooldown(state, `weak_${m.id}`, 144 * 10))
      addLog(
        state,
        'warning',
        'member_weak',
        { member: m.id, carried: isIncapacitated(data, m) ? 1 : 0 },
        true,
      );
  }
}
