import type { GameData } from '@/data';
import { clamp } from './random';
import { pullPower, sledWeight } from './movement';
import {
  addLog,
  alive,
  atBase,
  average,
  cooldown,
  draw,
  isIncapacitated,
  skillOf,
  tickOfDay,
} from './state';
import type { CrewMember, GameState, Task } from './types';

const REPAIRABLE = ['sleds', 'tents', 'clothing', 'navigation'] as const;

/** Čo treba opraviť najviac (null = nič alebo niet z čoho). */
function repairTarget(state: GameState, data: GameData) {
  const parts = state.sled.store.parts + (atBase(state) ? state.base.store.parts : 0);
  if (parts <= 0) return null;
  const worst = REPAIRABLE.reduce((a, b) => (state.equipment[b] < state.equipment[a] ? b : a));
  return state.equipment[worst] < data.balance.equipment.repairBelow ? worst : null;
}

function hasFood(state: GameState) {
  return state.sled.store.food + (atBase(state) ? state.base.store.food : 0) > 0;
}

/** Úloha člena v tábore: ohrozenie → základné potreby → pridelená práca. */
function campTask(state: GameState, data: GameData, member: CrewMember): Task {
  const s = data.balance.survival;
  if (state.campPitched < 100) return isIncapacitated(data, member) ? 'rest' : 'camp';
  const target = s.rationTarget[state.plan.rations];
  const canEat = hasFood(state) && member.nourishment < target;
  const canDrink = state.sled.water > 0 && member.hydration < 85;
  if ((canEat && member.nourishment < 25) || (canDrink && member.hydration < 30)) return 'eat';
  if (member.health < 35 || member.warmth < 20 || member.energy < 15) return 'rest';
  // Raz začaté jedlo sa doje; nezačína sa pre pár bodov.
  const margin = member.task === 'eat' ? 0 : 14;
  if (
    (canEat && member.nourishment < target - margin) ||
    (canDrink && member.hydration < 85 - margin)
  )
    return 'eat';
  const time = tickOfDay(data, state.tick);
  const night = time >= data.balance.time.nightStart || time < data.balance.time.nightEnd;
  if (night || member.energy < 40) return 'rest';
  if (atBase(state) && state.base.progress < data.balance.base.workNeeded) return 'work';
  if (member.duty === 'repair' && repairTarget(state, data)) return 'repair';
  if (member.duty === 'care' && alive(state).some((m) => m.health < 85)) return 'care';
  return 'rest';
}

/** Rozhodne, čo výprava robí, a rozdelí úlohy. Vráti true, ak sa v tomto ticku pochoduje. */
export function planTasks(state: GameState, data: GameData): boolean {
  const { plan, sled } = state;
  const { balance } = data;
  const crew = alive(state);
  const setAll = (task: Task) => {
    for (const m of crew) m.task = isIncapacitated(data, m) ? 'rest' : task;
  };

  if (plan.holdStorm && state.weather.storm < balance.weather.blizzardOver) {
    plan.holdStorm = false;
    addLog(state, 'routine', 'storm_over');
  }
  if (state.tick < plan.delayUntil) {
    setAll('work');
    return false;
  }

  const time = tickOfDay(data, state.tick);
  const window = balance.movement.pace[plan.pace].hours * 6;
  const ready =
    plan.order === 'march' &&
    (sled.leg !== null || plan.path.length > 0) &&
    state.base.progress >= balance.base.workNeeded &&
    !plan.holdStorm &&
    state.tick >= plan.holdUntil &&
    time >= balance.time.marchStart &&
    time < balance.time.marchStart + window &&
    crew.some((m) => !isIncapacitated(data, m));

  if (ready && average(crew, 'energy') < balance.movement.exhaustedEnergy) {
    // Do rána: inak by sa po hodine odpočinku tábor znova balil.
    plan.holdUntil = state.tick + (144 - time) + balance.time.marchStart;
    addLog(state, 'warning', 'exhausted');
  } else if (ready) {
    if (state.campPitched > 0 && !atBase(state)) {
      state.campPitched = Math.max(0, state.campPitched - 30);
      setAll('camp');
      return false;
    }
    state.campPitched = 0;
    setAll('march');
    return true;
  }

  if (atBase(state)) state.campPitched = 100;
  for (const m of crew) m.task = campTask(state, data, m);
  if (state.campPitched < 100) {
    const hands = crew.reduce(
      (sum, m) => sum + (m.task === 'camp' ? (m.duty === 'camp' ? 9 : 6) : 0),
      0,
    );
    // Aj keď nikto nevládze, stan sa nakoniec postaví, len to trvá.
    state.campPitched = Math.min(
      100,
      state.campPitched + Math.max(3, hands * (1 - Math.min(0.6, state.weather.wind / 40))),
    );
  }
  return false;
}

/** Spotreba jedla, vody, paliva a krmiva, práca v tábore a opotrebenie. */
export function consume(state: GameState, data: GameData): { stove: boolean } {
  const s = data.balance.survival;
  const { sled, today } = state;
  const crew = alive(state);
  const camped = state.campPitched >= 100;

  if (camped && sled.water < s.waterCarried) {
    const wanted = Math.min(s.waterMeltPerTick, s.waterCarried - sled.water);
    const fuel = draw(state, 'fuel', wanted * s.fuelPerWaterLitre);
    today.fuel += fuel;
    sled.water += fuel / s.fuelPerWaterLitre;
  }
  let stove = false;
  if (camped && crew.some((m) => m.warmth < 60)) {
    const fuel = draw(state, 'fuel', s.stoveFuelPerTick);
    today.fuel += fuel;
    stove = fuel > 0;
  }

  for (const m of crew) {
    const effort = m.task === 'march' || m.task === 'work' ? 1.4 : m.task === 'rest' ? 0.8 : 1;
    m.nourishment *= 1 - s.appetite * effort;
    m.hydration *= 1 - s.thirst * effort;
    if (m.task === 'eat') {
      const room = s.rationTarget[state.plan.rations] - m.nourishment;
      const wanted = clamp(Math.min(s.eatPoints, room), 0, 100) / s.foodPoints;
      const food = eatFrom(state, data, 'food', wanted);
      const fuel = draw(state, 'fuel', food * s.fuelPerFoodKg);
      const cooked = food > 0 ? fuel / (food * s.fuelPerFoodKg) : 0;
      m.nourishment += food * s.foodPoints * (s.coldMealFactor + (1 - s.coldMealFactor) * cooked);
      today.food += food;
      today.fuel += fuel;
      const litres = Math.min(
        sled.water,
        clamp(Math.min(s.drinkPoints, 90 - m.hydration), 0, 100) / s.waterPoints,
      );
      sled.water -= litres;
      m.hydration += litres * s.waterPoints;
    }
    if (m.task === 'work' && atBase(state)) {
      const before = state.base.progress;
      state.base.progress = Math.min(
        data.balance.base.workNeeded,
        before + data.balance.base.workPerTick,
      );
      if (
        before < data.balance.base.workNeeded &&
        state.base.progress >= data.balance.base.workNeeded
      )
        addLog(state, 'milestone', 'base_ready', {}, true);
    }
    if (m.task === 'repair') repair(state, data, m);
  }

  feedDogs(state, data);
  wearEquipment(state, data);
  return { stove };
}

/** Jedlo a krmivo: na základni časť pokryje lov, inde ide všetko zo saní. */
function eatFrom(state: GameState, data: GameData, cargo: 'food' | 'feed', amount: number) {
  const share = atBase(state) ? data.balance.base.supplyShare : 1;
  return draw(state, cargo, amount * share) / share;
}

function repair(state: GameState, data: GameData, member: CrewMember) {
  const e = data.balance.equipment;
  const target = repairTarget(state, data);
  if (!target) return;
  const ability = member.role === 'mechanic' ? 0.6 + member.skill / 100 : 0.5;
  const points = Math.min(e.repairPerTick * ability, 100 - state.equipment[target]);
  const parts = draw(state, 'parts', points * e.partsPerPoint);
  state.equipment[target] += parts / e.partsPerPoint;
  if (state.equipment[target] >= e.repairBelow && cooldown(state, `repaired_${target}`, 144 * 15))
    addLog(state, 'routine', 'repaired', { item: target });
}

function feedDogs(state: GameState, data: GameData) {
  const d = data.balance.dogs;
  const { sled, today } = state;
  if (sled.dogs === 0) return;
  const wanted = (sled.dogs * d.feedPerDay) / 144;
  const feed = eatFrom(state, data, 'feed', wanted);
  today.feed += feed;
  const fed = feed / wanted;
  const marching = state.campPitched === 0 && alive(state).some((m) => m.task === 'march');
  const effort = data.balance.movement.pace[state.plan.pace].energy;
  sled.dogCondition = clamp(
    sled.dogCondition +
      (marching ? -d.marchFatigue * effort : d.recovery * fed) -
      d.hunger * (1 - fed),
    0,
    100,
  );
  if (sled.dogCondition < d.deathCondition && cooldown(state, 'dog_died', d.deathInterval)) {
    sled.dogs--;
    addLog(state, 'warning', 'dog_died', { left: sled.dogs });
  }
}

function wearEquipment(state: GameState, data: GameData) {
  const e = data.balance.equipment;
  const q = state.equipment;
  if (atBase(state)) return;
  if (state.campPitched > 0)
    q.tents = Math.max(0, q.tents - state.weather.storm * e.tentWearPerStormTick);
  else q.clothing = Math.max(0, q.clothing - e.clothingWearPerTick);
  q.navigation = Math.max(0, q.navigation - e.navigationWearPerTick);
}

/** Telesný stav: teplo, energia, zdravie, morálka, prípadne smrť. */
export function updateHealth(state: GameState, data: GameData, stove: boolean): void {
  const s = data.balance.survival;
  const { weather } = state;
  const crew = alive(state);
  const base = atBase(state);
  const sheltered = base || state.campPitched >= 100;
  const pace = data.balance.movement.pace[state.plan.pace];
  const strain = sledWeight(state, data) / Math.max(1, pullPower(state, data));
  const leadership = skillOf(state, 'leader');
  const carer = crew.find((m) => m.task === 'care');
  const caring = carer ? (carer.role === 'doctor' ? carer.skill / 100 : 0.3) : 0;

  const shelter = base ? s.baseShelter : state.quality.tents * (0.5 + state.equipment.tents / 200);
  const outside = weather.temperature - weather.wind * s.windChill;
  const inside = weather.temperature + shelter + (stove ? s.stoveWarmth : 0);

  for (const m of crew) {
    const active = m.task === 'march' || m.task === 'work' || m.task === 'camp';
    const felt = (sheltered ? inside : outside) + (active ? s.marchHeat : 0);
    const protection =
      state.quality.clothing * (0.5 + state.equipment.clothing / 200) + (m.hardiness - 60) * 0.12;
    const target = clamp(85 - Math.max(0, -felt - protection) * s.coldSensitivity, 0, 100);
    m.warmth = clamp(m.warmth + (target - m.warmth) * s.warmthRate, 0, 100);

    const staminaFactor = 1.3 - m.stamina / 200;
    if (m.task === 'march') {
      m.energy -= s.marchEnergy * pace.energy * staminaFactor * (0.7 + 0.3 * Math.min(2, strain));
    } else if (m.task === 'rest' || m.task === 'eat') {
      const comfort = sheltered ? 0.4 + 0.6 * Math.min(1, m.warmth / 60) : 0.25;
      m.energy += s.restEnergy * comfort * (0.3 + 0.7 * Math.min(1, m.nourishment / 75));
    } else {
      m.energy -= s.workEnergy * 0.4 * staminaFactor;
    }
    m.energy = clamp(m.energy, 0, 100);

    let change = 0;
    if (m.nourishment < 30) change -= ((30 - m.nourishment) / 30) * s.starvation;
    if (m.hydration < 30) change -= ((30 - m.hydration) / 30) * s.dehydration;
    if (m.warmth < s.freezingBelow)
      change -= ((s.freezingBelow - m.warmth) / s.freezingBelow) * s.freezing;
    if (m.energy < 8) change -= s.exhaustion;
    if (change === 0 && sheltered && m.nourishment > 50 && m.hydration > 40 && m.warmth > 40) {
      if (m.task === 'rest') change += s.healing;
      if (m !== carer) change += caring * s.careHealing;
    }
    // Vytrvalejší vydržia dlhšie, takže v núdzi neumierajú všetci naraz.
    if (change < 0) change *= 1.7 - m.stamina / 100;
    m.health = clamp(m.health + change, 0, 100);

    const mood =
      45 +
      leadership * 20 +
      (m.health - 70) * 0.3 +
      (m.warmth - 60) * 0.15 +
      (state.plan.rations === 'reduced' ? -12 : 0) -
      weather.storm * 12;
    m.morale = clamp(m.morale + (mood - m.morale) * s.moralePull, 0, 100);
  }

  for (const m of crew) {
    if (m.health > 0) continue;
    m.alive = false;
    m.task = 'rest';
    for (const other of alive(state)) other.morale = Math.max(0, other.morale - 20);
    addLog(state, 'warning', 'member_died', { member: m.id, cause: causeOf(m) }, true);
  }
}

function causeOf(m: CrewMember): string {
  if (m.hydration < 15) return 'thirst';
  if (m.nourishment < 20) return 'hunger';
  if (m.warmth < 20) return 'cold';
  return 'injury';
}
