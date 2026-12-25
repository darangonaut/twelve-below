import { RANGE, columnOf, createMap, findPath, neighbours, passable } from './map';
import { random } from './random';
import {
  RULES,
  type Action,
  type EventId,
  type HeroId,
  type OptionId,
  type State,
  type Weather,
} from './rules';

export const maxFood = (s: State) => RULES.food + (s.hero === 'emil' ? 3 : 0);
export const maxDogs = (s: State) => RULES.dogs + (s.hero === 'runa' ? 2 : 0);

/** Slabší ťah pre ľadovec, horolezkyňa ho má ako sneh. */
export const dogCost = (s: State, tile: number) =>
  s.tiles[tile]!.kind === 'glacier' && s.hero !== 'tonka' ? 2 : 1;

export const coldToday = (s: State) =>
  s.weather === 'blizzard' ? RULES.blizzardCold : s.weather === 'wind' ? RULES.windCold : 0;

export type MoveProblem = 'far' | 'blocked' | 'tired' | 'cold';
export function moveProblem(s: State, to: number): MoveProblem | null {
  if (!neighbours(s.at).includes(to)) return 'far';
  if (!passable(s.tiles[to]!.kind)) return 'blocked';
  if (s.dogs < dogCost(s, to)) return 'tired';
  const hunger = s.food === 0 ? RULES.hungerCold : 0;
  if (to !== s.base && s.warmth <= coldToday(s) + hunger) return 'cold';
  return null;
}

/** Koľko dní je to domov po známych políčkach vrátane oddychu psov. */
export function daysHome(s: State, from = s.at, dogs = s.dogs): number | null {
  const path = findPath(from, s.base, (t) => s.tiles[t]!.seen && passable(s.tiles[t]!.kind));
  if (!path) return null;
  const effort = path.reduce((sum, t) => sum + dogCost(s, t), 0);
  return path.length + Math.ceil(Math.max(0, effort - dogs) / maxDogs(s));
}

function rollWeather(s: State, today: Weather): Weather {
  const roll = random(s);
  if (roll < 0.14 && today !== 'blizzard') return 'blizzard';
  return roll < 0.4 ? 'wind' : 'sun';
}

function look(s: State) {
  let ring = [s.at];
  for (let i = 0; i < (s.hero === 'olav' ? 3 : 2); i++) {
    for (const t of ring) s.tiles[t]!.seen = true;
    ring = ring.flatMap(neighbours);
  }
}

export function newGame(seed: number, hero: HeroId): State {
  const rng = { rng: seed };
  const { tiles, base, pole } = createMap(rng);
  const s: State = {
    version: 1,
    seed,
    rng: rng.rng,
    hero,
    tiles,
    base,
    pole,
    at: base,
    day: 1,
    food: 0,
    warmth: RULES.warmth,
    dogs: 0,
    weather: 'sun',
    tomorrow: 'sun',
    poleReached: false,
    found: [],
    card: null,
    result: null,
  };
  s.food = maxFood(s);
  s.dogs = maxDogs(s);
  s.tiles[pole]!.seen = true;
  // Pohorie je na mape od začiatku, aby sa dalo plánovať, ktorým priechodom ísť.
  tiles.forEach((tile, i) => {
    if (columnOf(i) === RANGE) tile.seen = true;
  });
  look(s);
  return s;
}

/** Koniec dňa: jedlo, hlad, počasie. Základňa všetko doplní. */
function endDay(s: State) {
  if (s.food > 0) s.food--;
  else s.warmth -= RULES.hungerCold;
  s.day++;
  s.weather = s.tomorrow;
  s.tomorrow = rollWeather(s, s.weather);
  if (s.at === s.base) {
    s.food = maxFood(s);
    s.warmth = RULES.warmth;
    s.dogs = maxDogs(s);
    if (s.poleReached) s.result = 'home';
    return;
  }
  if (s.warmth <= 0) {
    s.warmth = 0;
    s.result = 'cold';
  } else if (s.day > RULES.days) s.result = 'night';
}

const EVENTS: EventId[] = ['lostDog', 'sled', 'fog'];

function move(s: State, to: number) {
  s.dogs -= dogCost(s, to);
  s.warmth -= coldToday(s);
  s.at = to;
  look(s);
  endDay(s);
  if (s.result || to === s.base) return;
  const tile = s.tiles[to]!;
  if (to === s.pole && !s.poleReached) {
    s.poleReached = true;
    s.card = { type: 'pole' };
  } else if (tile.find) {
    s.card = { type: 'find', id: tile.find };
    s.found.push(tile.find);
    if (tile.find === 'fishing') s.food = Math.min(maxFood(s), s.food + RULES.fishing);
    if (tile.find === 'crate') s.food = Math.min(maxFood(s), s.food + RULES.crate);
    if (tile.find === 'cave') s.warmth = RULES.warmth;
    if (tile.find === 'penguins') s.dogs = maxDogs(s);
    tile.find = null;
  } else if (tile.kind === 'crevasse' && s.hero !== 'tonka')
    s.card = { type: 'event', id: 'crevasse' };
  else if (s.day > RULES.calmDays && random(s) < RULES.eventChance)
    s.card = { type: 'event', id: EVENTS[Math.floor(random(s) * EVENTS.length)]! };
}

function choose(s: State, option: OptionId) {
  if (s.card?.type !== 'event') return;
  s.card = null;
  // „careful“ a „wait“ stoja deň navyše, „hurry“ sily psov.
  if (option === 'careful' || option === 'wait') endDay(s);
  else if (option === 'hurry') s.dogs = Math.max(0, s.dogs - 2);
  else {
    const ok = random(s) < RULES.jumpChance;
    if (!ok) s.food = Math.max(0, s.food - RULES.jumpLoss);
    s.card = { type: 'jump', ok };
  }
}

export const canCamp = (s: State) => s.at !== s.base;
export const canStore = (s: State) => s.at !== s.base && s.at !== s.pole && s.food > RULES.store;
export const canTake = (s: State) => (s.tiles[s.at]!.depot ?? 0) > 0 && s.food < maxFood(s);

/** Jediný vstup do hry. Neplatný ťah vráti pôvodný stav. */
export function act(state: State, action: Action): State {
  if (state.result) return state;
  if (state.card ? action.type !== 'choose' && action.type !== 'close' : false) return state;
  const s = structuredClone(state);
  const here = s.tiles[s.at]!;
  switch (action.type) {
    case 'move':
      if (moveProblem(s, action.to)) return state;
      move(s, action.to);
      return s;
    case 'camp':
      if (!canCamp(s)) return state;
      s.dogs = maxDogs(s);
      // Vo vánici sa v stane len drží teplo, nepribúda.
      if (s.weather !== 'blizzard' && s.food > 0)
        s.warmth = Math.min(RULES.warmth, s.warmth + RULES.campWarmth);
      endDay(s);
      return s;
    case 'store':
      if (!canStore(s)) return state;
      s.food -= RULES.store;
      here.depot = (here.depot ?? 0) + RULES.store;
      return s;
    case 'take': {
      if (!canTake(s)) return state;
      const taken = Math.min(here.depot!, maxFood(s) - s.food);
      s.food += taken;
      here.depot! -= taken;
      return s;
    }
    case 'choose': {
      const card = s.card;
      const allowed: OptionId[] =
        card?.type !== 'event'
          ? []
          : card.id === 'crevasse'
            ? ['careful', 'jump']
            : ['wait', 'hurry'];
      if (!allowed.includes(action.option)) return state;
      choose(s, action.option);
      return s;
    }
    case 'close':
      if (!s.card || s.card.type === 'event') return state;
      s.card = null;
      return s;
  }
}

/** Hviezdičky: pól, návrat domov, dosť objavov. */
export const stars = (s: State) => ({
  pole: s.poleReached,
  home: s.result === 'home',
  finds: s.found.length >= RULES.findsForStar,
});
