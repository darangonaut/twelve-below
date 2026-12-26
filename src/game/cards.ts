import { CARGO, EXPEDITION, PLOT, RULES, SUSPECTS, type NoteId, type Suspect } from './data';
import { random } from './random';
import { nextPair } from './trek';
import { crew, fill, saveEnergy, season, type Station } from './station';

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
  'penguin',
  'volunteers',
  'choir',
  'letters',
  'silent',
  'leak',
] as const;
/** Drobné ponuky hru neprerušia: čakajú pri okraji a kto ich nechá tak, akoby odmietol. */
export const OFFERS: readonly CardId[] = [
  'neighbour',
  'ministry',
  'trader',
  'pilot',
  'birthday',
  'guest',
  'tanker',
  'voice',
  'penguin',
  'volunteers',
  'choir',
  'letters',
];
/** Každý podozrivý príde raz sám za veliteľom; hráč ich má poznať skôr, než niekoho obviní. */
export const TALKS = { karol: 'talkKarol', nina: 'talkNina', oskar: 'talkOskar' } as const;
/** Kto by mohol prísť práve teraz. */
export const talks = (s: Station) =>
  !s.diary.includes('crew') || s.choices.accuse !== undefined
    ? []
    : SUSPECTS.map((one) => TALKS[one]).filter(
        (id) => s.choices[id] === undefined && (id !== 'talkOskar' || s.stormAt > s.time),
      );
/** Hráč si ponuku otvoril, odteraz je to bežná karta. */
export function openOffer(s: Station) {
  if (!s.offer) return;
  s.cards.unshift(s.offer.id);
  s.offer = null;
}
/** Kedy má príhoda zmysel; bez podmienky vždy. V poslednej vrstve sa už neobchoduje, patrí príbehu a šetreniu. */
export const FITS: Partial<Record<(typeof EVENTS)[number], (s: Station) => boolean>> = {
  neighbour: (s) => s.layer < 2 && s.material < 110 && s.fuel > 30,
  pipe: (s) => s.layer === 0,
  trader: (s) => s.layer < 2 && (s.material < 90 || s.fuel < 90),
  birthday: (s) => s.warmth < 75,
  volunteers: (s) => s.layer > 0 && s.choices.volunteers !== 0,
  guest: (s) => s.layer < 2 && s.material < 110 && !season(s).winter,
  voice: (s) => s.layer < 2 && s.choices.voice === undefined && s.material < 110,
  tanker: (s) => s.fuel < 110,
  pilot: (s) => s.material < 110 || s.fuel < 110,
  choir: (s) => s.choices.choir === undefined && s.diary.includes('knock') && s.trust < below(s),
  silent: (s) => s.layer < 2 && s.diary.includes('knock') && s.trust > 0,
  leak: (s) => s.fuel > 80,
  penguin: (s) =>
    s.buildings.some((b) => b.type === 'garage' && b.built >= 1) &&
    s.buildings.some((b) => b.wear > 0.3),
  letters: (s) =>
    s.choices.letters !== 0 && s.diary.includes('slow') && s.trust < below(s) && crew(s).free >= 4,
  ministry: (s) =>
    s.layer < 2 &&
    s.choices.ministry !== 0 &&
    !season(s).winter &&
    season(s).left > 60 &&
    s.material < 110,
  short: (s) => s.buildings.some((b) => b.type === 'generator' && b.built >= 1),
};
export type CardId =
  | NoteId
  | (typeof EVENTS)[number]
  /** Predely príbehu: prvá vrstva, plán tavenia, dutina a koniec. */
  | (typeof PLOT)[keyof typeof PLOT]
  | (typeof TALKS)[Suspect]
  | 'wrong'
  /** Dvojica z výpravy zaspala v pomalom ľade; `late` = nestihli sme to. */
  | 'stray'
  | 'late'
  /** Stanica mrzne, treba sa rozhodnúť hneď. */
  | 'freeze'
  | 'hold'
  | 'metal'
  | 'plan'
  | 'hollow'
  /** Dole mrznú: hriať ich, alebo nie. */
  | 'cold'
  | 'final';

interface Option {
  material?: number;
  fuel?: number;
  /** Podmienka z predošlých rozhodnutí. */
  need?: (s: Station) => boolean;
  apply?: (s: Station) => void;
  /** Keď neplatí `need`, voľba sa ani neukáže; inak ostane sivá aj s dôvodom. */
  hidden?: boolean;
}

const damage = (s: Station, amount: number) => {
  for (const b of s.buildings)
    if (b.type !== 'hq' && b.built >= 1) b.wear = Math.min(1, b.wear + amount * random(s));
};
const gain = (material: number, fuel: number) => (s: Station) => {
  s.material += material;
  s.fuel += fuel;
};
export const rest = (people: number, seconds: number) => (s: Station) => {
  // Výpadky sa sčítajú, nový nesmie skrátiť ten predošlý.
  const now = s.time < s.sick.until;
  s.sick = {
    people: people + (now ? s.sick.people : 0),
    until: Math.max(s.time + seconds, now ? s.sick.until : 0),
  };
};

/** Koľkí ostali spať v bočných chodbách, lebo sme po nich nešli alebo prišli neskoro. Von sa už nedostanú. */
export const frozen = (s: Station) => {
  const waiting = s.strayUntil !== null || s.cards.includes('stray') ? 1 : 0;
  return Math.max(0, (s.strays - waiting) * RULES.strayPair - s.asleep);
};
/** Koľkí sú ešte dole pri dverách a môžu vyjsť. */
export const below = (s: Station) => EXPEDITION - s.asleep - frozen(s);

/** Koľko ľudí z výpravy nám verí. Na konci vyjdú von len oni. */
export function gainTrust(s: Station, people: number) {
  // Komu už veria všetci, tomu výprava pomáha: ohlási ďalší otras.
  if (people > 0 && s.trust >= below(s)) s.calm++;
  s.trust = Math.max(0, Math.min(below(s), s.trust + people));
}
/** Privezie na stanicu ďalšiu spiacu dvojicu; dole ostane o to menej ľudí, ktorí nám môžu veriť. */
export function bringUp(s: Station) {
  s.asleep += RULES.strayPair;
  s.strayUntil = null;
  gainTrust(s, 0);
}
/** Tvrdá voľba niečo stojí vždy: keď nám dole už nikto neverí, ozve sa vlastná posádka. */
const harden = (s: Station) => (s.trust > 0 ? gainTrust(s, -1) : rest(1, 40)(s));
/** Dvojica ostane v ľade: o dvoch menej môže vyjsť a ostatní to vidia. */
const leave = (s: Station) => {
  harden(s);
  gainTrust(s, 0);
};
const trust = (people: number) => (s: Station) => gainTrust(s, people);

const broken = (s: Station, ...types: Station['buildings'][number]['type'][]) => {
  for (const b of s.buildings) if (types.includes(b.type) && b.built >= 1) b.wear = 1;
};
/** Zápis do denníka, ktorý sa hráčovi hneď ukáže. */
const note = (s: Station, id: NoteId) => {
  s.diary.push(id);
  s.cards.unshift(id);
};
/** Prehľadanie nájde ďalšiu stopu; viac než dve ich nie je. */
const trace = (s: Station) => {
  if (s.traces >= 2) return;
  s.traces++;
  note(s, s.traces === 1 ? 'trace1' : 'trace2');
};
const accuse = (index: number) => (s: Station) => {
  if (SUSPECTS[index] === s.traitor) {
    s.exposed = true;
    note(s, 'brother');
  } else {
    s.gone++;
    s.left.push(SUSPECTS[index]!);
    s.cards.unshift('wrong');
  }
};
/** Chorý sa vyspí doma, posteľ nikomu nezoberie. */
const sick = (s: Station) => (s.time < s.sick.until ? s.sick.people : 0);
/** Pre koľkých z výpravy máme na stanici miesto: toľko, koľko ľudí má posádka navyše. */
export const places = (s: Station) => Math.max(0, Math.min(below(s), crew(s).free + sick(s)));
/** Koniec záchrany: koľkí vyšli a čo sa stalo s dvanástym. */
const rescue = (saved: (s: Station) => number, twelfth: Station['twelfth']) => (s: Station) => {
  s.saved = s.asleep + Math.min(saved(s), places(s));
  s.twelfth = twelfth;
  s.over = 'home';
};

/** Vieme, že dvere treba podržať, a nemáme čím ani kým. */
export const doorless = (s: Station) =>
  s.choices.hinge !== undefined && s.perks.shard && !s.perks.ally && !s.perks.adam;
/** Koľkí vo výprave uveria, keď im odklopeme. */
export const knockTrust = (s: Station) => (s.perks.eva ? 4 : 2) - (s.perks.grudge ? 1 : 0);

/** Koľko máme na záchranu spiacej dvojice, aj s oddychom tých, čo po ňu pôjdu. */
export const strayTime = (s: Station) => RULES.strayTime + Math.ceil(nextPair(s));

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
        s.perks.grudge = true;
      },
    },
    {},
  ],
  crew: [{}],
  talkKarol: [
    {
      material: 15,
      apply: (s) => {
        for (const b of s.buildings) b.wear = Math.max(0, b.wear - 0.25);
      },
    },
    {},
  ],
  talkNina: [{ apply: gain(25, 0) }, { apply: gain(0, 20) }],
  talkOskar: [{ apply: (s) => (rest(1, 40)(s), void (s.stormAt += 60)) }, {}],
  trace1: [{}],
  trace2: [{}],
  cut: [
    { apply: (s) => (broken(s, 'mast'), note(s, 'crew')) },
    {
      apply: (s) => {
        broken(s, 'mast');
        s.perks.alert = true;
        rest(2, 40)(s);
        note(s, 'crew');
      },
    },
  ],
  search: [
    {
      apply: (s) => {
        rest(2, 40)(s);
        trace(s);
      },
    },
    {},
  ],
  again: [
    {
      need: (s) => s.traces < 2,
      hidden: true,
      apply: (s) => {
        broken(s, 'generator');
        rest(2, 40)(s);
        trace(s);
      },
    },
    { apply: (s) => broken(s, 'generator') },
  ],
  accuse: [{ apply: accuse(0) }, { apply: accuse(1) }, { apply: accuse(2) }, {}],
  wrong: [{}],
  brother: [
    { apply: (s) => void (s.perks.ally = true) },
    {
      apply: (s) => {
        s.gone++;
        s.left.push(s.traitor);
        s.material += 30;
      },
    },
  ],
  order: [
    {
      apply: (s) => {
        s.order = 'refuse';
        trust(1)(s);
      },
    },
    {
      apply: (s) => {
        s.order = 'pretend';
        s.material += 40;
        harden(s);
      },
    },
    {
      apply: (s) => {
        s.order = 'public';
        s.parcels.push({ at: s.time + 30, material: 60, fuel: 40 });
      },
    },
  ],
  raid: [
    {
      apply: (s) => {
        if (s.perks.ally) for (const b of s.buildings) b.wear = 0;
        else if (!s.exposed) {
          if (s.order === 'pretend') s.order = 'caught';
          broken(s, 'drill');
          if (!s.perks.alert) broken(s, 'generator');
        }
      },
    },
  ],
  whom: [
    { apply: trust(1) },
    {
      apply: (s) => {
        s.perks.adam = true;
        harden(s);
      },
    },
  ],
  hinge: [
    {},
    // Kto kov zapojil do siete, môže si to ešte rozmyslieť, no príde o energiu.
    { hidden: true, need: (s) => s.perks.shard, apply: (s) => void (s.perks.shard = false) },
  ],
  hold: [
    { material: RULES.wedge, need: (s) => !s.perks.shard, apply: rescue((s) => s.trust, 'out') },
    { need: (s) => s.perks.ally, apply: rescue((s) => s.trust, 'swapped') },
    { need: (s) => s.perks.adam, apply: rescue((s) => s.trust, 'stayed') },
    { apply: rescue((s) => Math.floor(s.trust / 2), 'lost') },
  ],
  glove: [{ apply: (s) => void (s.perks.eva = true) }, { apply: gain(30, 0) }],
  steps: [{ apply: trust(1) }, { apply: gain(30, 0) }],
  lamp: [{ fuel: 10, apply: trust(1) }, {}],
  knock: [
    {
      apply: (s) => {
        gainTrust(s, knockTrust(s));
        // „Neotvárať, kým nezaklopeme“: kto schránku nechal zavretú, teraz sa dočkal.
        if (s.choices.pod === 1) s.material += 40;
        s.tremors++;
        damage(s, 0.4);
      },
    },
    {},
  ],
  slow: [{ material: 15, apply: trust(1) }, {}],
  list: [
    {
      material: 20,
      apply: (s) => {
        s.perks.warned = true;
        trust(1)(s);
      },
    },
    { apply: (s) => void (s.perks.warned = true) },
  ],
  photo: [
    { apply: trust(1) },
    {
      apply: (s) => {
        s.material += 40;
        harden(s);
      },
    },
  ],
  cable: [
    {
      apply: (s) => {
        s.tremors++;
        damage(s, 0.4);
        trust(1)(s);
      },
    },
    {},
  ],
  door: [{ fuel: 25, apply: trust(1) }, {}],
  anomaly: [{}],
  metal: [{ apply: (s) => void (s.perks.sample = true) }, { apply: gain(40, 0) }],
  plan: [{}],
  hollow: [{ material: 40, apply: (s) => void (s.perks.propped = true) }, {}],
  cold: [{ apply: (s) => void (s.airing = true) }, {}],
  stray: [
    // Čas beží, až keď má kto ísť; inak by sa záchrana ponúkala, hoci sa nedá stihnúť.
    { apply: (s) => void (s.strayUntil = s.time + strayTime(s)) },
    { material: 60, fuel: 40, apply: bringUp },
    { apply: leave },
  ],
  late: [{ apply: leave }],
  freeze: [
    { fuel: 40, apply: (s) => void (s.warmth = Math.min(100, s.warmth + 40)) },
    { apply: saveEnergy },
    {},
  ],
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
      need: (s) => crew(s).free >= 2,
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
  penguin: [
    {
      fuel: 10,
      apply: (s) => {
        for (const b of s.buildings) b.wear = Math.max(0, b.wear - 0.25);
      },
    },
    {},
  ],
  volunteers: [{ material: 60, apply: (s) => void (s.gone -= 2) }, {}],
  choir: [
    { need: (s) => crew(s).free >= 3, apply: (s) => (rest(3, 40)(s), gainTrust(s, 1)) },
    { apply: gain(30, 0) },
    {},
  ],
  letters: [
    { need: (s) => crew(s).free >= 4, apply: (s) => (rest(4, 60)(s), gainTrust(s, 1)) },
    {},
  ],
  silent: [{ fuel: 30 }, { apply: harden }],
  leak: [{ material: 35 }, { apply: (s) => void (s.fuel *= 0.6) }],
  final: [
    { apply: (s) => void s.cards.unshift('hold') },
    { apply: (s) => void (s.over = 'stay') },
    { apply: (s) => void (s.over = 'seal') },
    // Čaká sa len raz, potom sa už rozhodnúť musí.
    {
      need: (s) => s.choices.final === undefined,
      apply: (s) => void (s.doorUntil = s.time + RULES.doorWait),
    },
  ],
};

export const affordable = (s: Station, option: Option) =>
  (option.need?.(s) ?? true) &&
  s.material >= (option.material ?? 0) &&
  s.fuel >= (option.fuel ?? 0);

export function decide(s: Station, index: number): boolean {
  const id = s.cards[0];
  const option = id && CARDS[id][index];
  if (!option || !affordable(s, option)) return false;
  s.cards.shift();
  s.choices[id] = index;
  s.eventAt = Math.max(s.eventAt, s.time + RULES.eventRest);
  s.material -= option.material ?? 0;
  s.fuel -= option.fuel ?? 0;
  option.apply?.(s);
  fill(s);
  return true;
}

/** Otras z vrtu poškodí všetko; kus kovu v sieti a nespevnená dutina ho zosilnia. */
export function tremor(s: Station) {
  s.tremors++;
  // Výprava poprosila, aby sme nevŕtali naplno.
  s.scared = s.perks.warned && s.strain > 0.5 && s.trust > 0;
  if (s.scared) trust(-1)(s);
  damage(
    s,
    (RULES.tremorWear.careful +
      Math.min(1, s.strain) * (RULES.tremorWear.full - RULES.tremorWear.careful)) *
      (s.perks.shard ? 1.5 : 1) *
      (s.buildings.some((b) => b.upgrades.includes('damper')) ? 0.6 : 1) *
      (s.relics.includes('braces') ? 0.5 : 1) *
      (s.calm > 0 ? 0.4 : 1) *
      (s.layer === 2 && !s.perks.propped ? 1.4 : 1),
  );
  // V poslednej vrstve výprave mrzne trpezlivosť, kým im nejde dole teplo.
  s.chilled = s.choices.cold !== undefined && !s.airing && s.trust > 0;
  if (s.chilled) trust(-1)(s);
  s.strain = 0;
  s.calm = Math.max(0, s.calm - 1);
}
export { damage };
