/** Všetky čísla hry na jednom mieste. */
export const RULES = {
  columns: 11,
  rows: 8,
  /** Koľko dní svieti slnko; potom príde záchranná výprava. */
  days: 52,
  food: 20,
  warmth: 6,
  dogs: 6,
  /** Koľko jedla sa naraz odloží do skladu. */
  store: 3,
  fishing: 5,
  crate: 5,
  windCold: 1,
  blizzardCold: 3,
  hungerCold: 2,
  campWarmth: 3,
  jumpLoss: 3,
  jumpChance: 0.5,
  eventChance: 0.09,
  /** Prvé dni sa hráč len učí ťahať. */
  calmDays: 3,
  findsForStar: 4,
};

export type Kind = 'snow' | 'glacier' | 'crevasse' | 'mountain' | 'sea';
export type Weather = 'sun' | 'wind' | 'blizzard';
export type HeroId = 'olav' | 'runa' | 'emil' | 'tonka';
export const FINDS = [
  'fishing',
  'crate',
  'penguins',
  'cave',
  'meteorite',
  'fossil',
  'aurora',
  'whale',
] as const;
export type FindId = (typeof FINDS)[number];
export type EventId = 'crevasse' | 'lostDog' | 'sled' | 'fog';
export type OptionId = 'careful' | 'jump' | 'wait' | 'hurry';

export interface Tile {
  kind: Kind;
  seen: boolean;
  find: FindId | null;
  /** Jedlo uložené v sklade; null = žiadny sklad. */
  depot: number | null;
}

export type Card =
  | { type: 'find'; id: FindId }
  | { type: 'event'; id: EventId }
  | { type: 'pole' }
  /** Ako dopadol skok cez trhlinu. */
  | { type: 'jump'; ok: boolean };

export interface State {
  version: 1;
  seed: number;
  rng: number;
  hero: HeroId;
  tiles: Tile[];
  base: number;
  pole: number;
  at: number;
  day: number;
  food: number;
  warmth: number;
  dogs: number;
  weather: Weather;
  tomorrow: Weather;
  poleReached: boolean;
  found: FindId[];
  card: Card | null;
  result: null | 'home' | 'cold' | 'night';
}

export type Action =
  | { type: 'move'; to: number }
  | { type: 'camp' }
  | { type: 'store' }
  | { type: 'take' }
  | { type: 'choose'; option: OptionId }
  | { type: 'close' };
