import { CARGO, RULES, type FindId } from './data';
import { random } from './random';
import type { Station } from './station';

export const EVENTS = [
  'flu',
  'neighbour',
  'pipe',
  'ministry',
  'hum',
  'trader',
  'pilot',
  'birthday',
  'guest',
  'crack',
  'short',
  'tanker',
  'voice',
  'tired',
] as const;
export type CardId =
  | FindId
  | (typeof EVENTS)[number]
  /** Predely príbehu: prvá vrstva, plán tavenia, dutina a koniec. */
  | 'metal'
  | 'plan'
  | 'hollow'
  | 'final';

interface Option {
  material?: number;
  fuel?: number;
  apply?: (s: Station) => void;
}

const damage = (s: Station, amount: number) => {
  for (const b of s.buildings)
    if (b.type !== 'hq' && b.built >= 1) b.wear = Math.min(1, b.wear + amount * random(s));
};
const gain = (material: number, fuel: number) => (s: Station) => {
  s.material += material;
  s.fuel += fuel;
};
const rest = (people: number, seconds: number) => (s: Station) => {
  s.sick = { people, until: s.time + seconds };
};

/** `material` a `fuel` sú cena voľby. Každá karta má aspoň jednu voľbu zadarmo. */
export const CARDS: Record<CardId, Option[]> = {
  cache: [{ apply: gain(25, 0) }, { apply: (s) => void (s.perks.maps = true) }],
  wreck: [{ material: 20, apply: (s) => void (s.perks.vehicle = true) }, { apply: gain(0, 30) }],
  shard: [{ apply: (s) => void (s.perks.shard = true) }, {}],
  camp: [{ apply: (s) => void (s.perks.stoves = true) }, { apply: gain(0, 35) }],
  antenna: [{ apply: (s) => void (s.perks.radio = true) }, { apply: gain(40, 0) }],
  pod: [
    {
      apply: (s) => {
        s.material += 70;
        s.tremors++;
        damage(s, 0.6);
      },
    },
    {},
  ],
  anomaly: [{}],
  metal: [{ apply: (s) => void (s.perks.sample = true) }, { apply: gain(40, 0) }],
  plan: [{}],
  hollow: [{ material: 40, apply: (s) => void (s.perks.propped = true) }, {}],
  flu: [{ apply: rest(2, 45) }, { apply: (s) => void (s.warmth = Math.max(5, s.warmth - 30)) }],
  neighbour: [
    { fuel: 15, apply: (s) => void s.parcels.push({ at: s.time + 60, material: 45, fuel: 0 }) },
    {},
  ],
  pipe: [{ material: 15 }, { apply: (s) => void (s.fuel = Math.max(0, s.fuel - 18)) }],
  ministry: [
    {
      apply: (s) => {
        s.material += 35;
        s.shift += 45;
      },
    },
    {},
  ],
  hum: [
    { apply: rest(3, 30) },
    {
      apply: (s) => {
        if (random(s) < 0.6) {
          damage(s, 0.7);
          s.tremors++;
        }
      },
    },
  ],
  trader: [{ material: 20, apply: gain(0, 35) }, { fuel: 20, apply: gain(30, 0) }, {}],
  pilot: [
    {
      apply: (s) => {
        gain(CARGO[s.cargo].material, CARGO[s.cargo].fuel)(s);
        const pad = s.buildings.find((b) => b.type === 'pad')!;
        pad.wear = Math.min(1, pad.wear + 0.55);
      },
    },
    {},
  ],
  birthday: [
    {
      fuel: 8,
      apply: (s) => void (s.warmth = Math.min(100, s.warmth + 35)),
    },
    {},
  ],
  guest: [
    {
      apply: (s) => {
        s.material += 30;
        rest(2, 60)(s);
      },
    },
    {},
  ],
  crack: [
    { material: 20 },
    {
      apply: (s) => {
        const at = s.buildings.filter((b) => b.type !== 'hq' && b.built >= 1);
        at[Math.floor(random(s) * at.length)]!.wear = 1;
      },
    },
  ],
  short: [
    { apply: (s) => void (s.warmth = Math.max(5, s.warmth - 20)) },
    {
      apply: (s) => {
        if (random(s) < 0.5) for (const b of s.buildings) if (b.type === 'generator') b.wear = 1;
      },
    },
  ],
  tanker: [
    {
      apply: (s) => {
        s.fuel += 40;
        rest(2, 45)(s);
      },
    },
    {},
  ],
  voice: [
    {
      apply: (s) => {
        if (random(s) < 0.5) s.parcels.push({ at: s.time + 20, material: 45, fuel: 0 });
        else s.stormAt = Math.min(s.stormAt, s.time + 5);
      },
    },
    {},
  ],
  tired: [{ apply: rest(3, 40) }, { material: 25 }],
  final: [
    { apply: (s) => void (s.over = 'open') },
    { apply: (s) => void (s.over = 'seal') },
    { apply: (s) => void (s.over = 'report') },
  ],
};

export const affordable = (s: Station, option: Option) =>
  s.material >= (option.material ?? 0) && s.fuel >= (option.fuel ?? 0);

export function decide(s: Station, index: number): boolean {
  const id = s.cards[0];
  const option = id && CARDS[id][index];
  if (!option || !affordable(s, option)) return false;
  s.cards.shift();
  s.material -= option.material ?? 0;
  s.fuel -= option.fuel ?? 0;
  option.apply?.(s);
  return true;
}

/** Otras z vrtu poškodí všetko; kus kovu v sieti a nespevnená dutina ho zosilnia. */
export function tremor(s: Station) {
  s.tremors++;
  damage(
    s,
    RULES.tremorWear[s.drilling] *
      (s.perks.shard ? 1.5 : 1) *
      (s.layer === 2 && !s.perks.propped ? 1.4 : 1),
  );
}
export { damage };
