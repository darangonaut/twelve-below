import type {
  Cargo,
  CommandError,
  Duty,
  Equipment,
  EventId,
  LogEntry,
  LogKey,
  OptionId,
  Outcome,
  Pace,
  Rations,
  Role,
  SetupError,
  Task,
  Terrain,
} from '@/engine';
import { gameData } from '@/data';

/** Všetky texty rozhrania. Engine pozná iba kľúče. */

const formats = [0, 1].map(
  (digits) => new Intl.NumberFormat('sk-SK', { maximumFractionDigits: digits }),
);
export const num = (value: number, digits: 0 | 1 = 0) => formats[digits]!.format(value);

export const plural = (n: number, one: string, few: string, many: string) =>
  n === 1 ? one : n >= 2 && n <= 4 ? few : many;
export const days = (n: number) => `${num(n)} ${plural(Math.round(n), 'deň', 'dni', 'dní')}`;

/** Odhad času s neistotou, napr. „38–52 dní“. */
export const range = (estimate: { days: number; margin: number }) =>
  `${num(Math.max(0, estimate.days * (1 - estimate.margin)))}–${days(Math.ceil(estimate.days * (1 + estimate.margin)))}`;

const MONTHS =
  'januára februára marca apríla mája júna júla augusta septembra októbra novembra decembra'.split(
    ' ',
  );

/** Herný dátum z ticku; počíta sa v UTC, aby ho neposunul letný čas prehliadača. */
export function dateOf(tick: number) {
  const { startDayOfYearIso, startTickOfDay } = gameData.balance.time;
  const date = new Date(Date.parse(startDayOfYearIso) + (tick + startTickOfDay) * 600_000);
  const two = (n: number) => String(n).padStart(2, '0');
  return {
    day: `${date.getUTCDate()}. ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`,
    short: `${date.getUTCDate()}. ${date.getUTCMonth() + 1}.`,
    time: `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}`,
  };
}

export const memberName = (id: string) => gameData.candidates.find((c) => c.id === id)?.name ?? id;

export const CARGO_NAMES: Record<Cargo, string> = {
  food: 'Potraviny',
  fuel: 'Palivo',
  feed: 'Krmivo pre psy',
  parts: 'Náhradné diely',
  materials: 'Materiál na sklady',
};
export const ROLE_NAMES: Record<Role, string> = {
  leader: 'veliteľ',
  navigator: 'navigátor',
  doctor: 'lekár',
  mechanic: 'mechanik',
  scout: 'prieskumník',
};
export const ROLE_HELP: Record<Role, string> = {
  leader: 'Drží morálku celej výpravy.',
  navigator: 'Udrží smer v zlej viditeľnosti.',
  doctor: 'Lieči zranených a chorých.',
  mechanic: 'Opravuje výstroj, pomáha pri záchrane.',
  scout: 'Vidí ďalej a skôr zbadá trhliny.',
};
export const PACE_NAMES: Record<Pace, string> = {
  easy: 'Pokojné',
  normal: 'Bežné',
  forced: 'Nútené',
};
export const RATION_NAMES: Record<Rations, string> = { full: 'Plné', reduced: 'Znížené' };
export const DUTY_NAMES: Record<Duty, string> = {
  repair: 'Opravy',
  care: 'Ošetrovanie',
  scout: 'Prieskum',
  camp: 'Táborenie',
  rest: 'Šetriť sily',
};
export const TASK_NAMES: Record<Task, string> = {
  march: 'pochoduje',
  work: 'pracuje',
  camp: 'chystá tábor',
  eat: 'je a pije',
  rest: 'odpočíva',
  repair: 'opravuje',
  care: 'ošetruje',
};
export const EQUIPMENT_NAMES: Record<Equipment, string> = {
  sleds: 'Sane',
  tents: 'Stany',
  clothing: 'Oblečenie',
  navigation: 'Prístroje',
};
export const TERRAIN_NAMES: Record<Terrain, string> = {
  coast: 'Pobrežie',
  ice: 'Ľadová plošina',
  mountain: 'Pohorie',
  glacier: 'Ľadovec',
};

export const ERRORS: Record<CommandError, string> = {
  game_over: 'Výprava sa už skončila.',
  event_pending: 'Najprv treba rozhodnúť o udalosti.',
  no_event: 'Niet o čom rozhodovať.',
  option_unavailable: 'Táto možnosť teraz nie je dostupná.',
  no_route: 'Tam známa cesta nevedie.',
  impassable: 'Toto miesto je nepriechodné.',
  moving: 'Dá sa len na bode trasy, nie medzi dvoma bodmi.',
  no_materials: 'Na saniach chýba materiál na sklad.',
  depot_exists: 'Tu už sklad stojí.',
  at_base: 'Na základni sklad netreba.',
  not_at_place: 'Výprava tu žiadny sklad nemá.',
  not_enough: 'Toľko zásob tu nie je.',
  over_capacity: 'Sane toľko neunesú.',
  not_at_base: 'Ukončiť výpravu sa dá len na základni.',
  invalid: 'Toto sa teraz nedá.',
};
export const SETUP_ERRORS: Record<SetupError, string> = {
  crew: 'Vyber jedného človeka na každú rolu.',
  budget: 'Prekročený rozpočet.',
  sleds: 'Bez saní sa nedá vyraziť.',
  materials: `Na stavbu základne treba aspoň ${gameData.balance.base.materials} kg materiálu.`,
  site: 'Vyber miesto pristátia.',
  amounts: 'Niektoré množstvo je mimo povoleného rozsahu.',
};

export const EVENTS: Record<EventId, { title: string; text: (member: string) => string }> = {
  blizzard: {
    title: 'Vánica',
    text: () =>
      'Vietor zosilnel tak, že nevidno predné psy. V stane je bezpečne, ale zásoby ubúdajú. Pochod vo vánici je pomalý, mrazivý a ľahko sa pri ňom stratí náklad.',
  },
  crevasse: {
    title: 'Trhlina',
    text: (m) =>
      `Snehový most sa prepadol. ${m} visí na lane aj s časťou nákladu. Vyslobodiť sa dajú oboje, ale nemusí to vyjsť. Odrezaním nákladu je človek hneď v bezpečí.`,
  },
  sled_broken: {
    title: 'Zlomená sanica',
    text: () =>
      'Opotrebované sane nevydržali. S náhradnými dielmi to pôjde rýchlo, bez nich sa dajú zviazať remeňmi. Dá sa ísť aj ďalej, len oveľa pomalšie.',
  },
  frostbite: {
    title: 'Omrzliny',
    text: (m) =>
      `${m} si necíti prsty a líca má biele. Treba sa zahriať v stane, alebo riskovať trvalé následky.`,
  },
  lost_supplies: {
    title: 'Stratený náklad',
    text: () =>
      'Povolil popruh a zo saní cestou spadla časť nákladu. Dá sa po vlastnej stope vrátiť, kým ju nezaveje.',
  },
  critical_condition: {
    title: 'Vážny stav',
    text: (m) => `${m} už ledva stojí. Bez oddychu a ošetrenia sa to zhorší.`,
  },
  dogs_exhausted: {
    title: 'Vyčerpaný záprah',
    text: () =>
      'Psy si líhajú do postrojov. Pomôže oddych a krmivo. Druhá možnosť je utratiť najslabšie a nakŕmiť nimi ostatné.',
  },
  route_blocked: {
    title: 'Cesta je zatarasená',
    text: () =>
      'Terén pred výpravou vyzerá inak, než ukazoval plán. Treba rozhodnúť, kadiaľ ďalej.',
  },
};

export const OPTIONS: Record<OptionId, string> = {
  shelter: 'Prečkať v stane',
  push_on: 'Pokračovať',
  rescue: 'Vytiahnuť človeka aj náklad',
  cut_loose: 'Odrezať náklad',
  repair_parts: 'Opraviť náhradnými dielmi',
  improvise: 'Zviazať remeňmi',
  warm_up: 'Zastaviť a zahriať sa',
  search: 'Vrátiť sa po náklad',
  leave: 'Nechať ho tak',
  treat: 'Zastaviť a ošetrovať',
  rest_dogs: 'Nechať psy oddýchnuť',
  cull_dogs: 'Utratiť najslabšie psy',
  detour: 'Ísť obchádzkou',
  return: 'Vrátiť sa na základňu',
  stay: 'Utáboriť sa a naplánovať inú trasu',
};

export const OUTCOMES: Record<Outcome, { title: string; text: string }> = {
  full: {
    title: 'Pól dosiahnutý, všetci doma',
    text: 'Výprava stála na 90° južnej šírky a celá sa vrátila na základňu.',
  },
  incomplete: {
    title: 'Návrat so stratami',
    text: 'Časť výpravy sa vrátila. Nie všetci.',
  },
  partial: {
    title: 'Bezpečný návrat bez pólu',
    text: 'Pól ostal nedosiahnutý, ale všetci sú živí.',
  },
  defeat: {
    title: 'Výprava zahynula',
    text: 'Zo zápiskov, ktoré po nej ostali, sa dá zistiť, kde sa to zlomilo.',
  },
};

const CAUSES: Record<string, string> = {
  thirst: 'smäd',
  hunger: 'hlad',
  cold: 'zima',
  injury: 'zranenia a vyčerpanie',
};
const placeName = (id: string | number | undefined) =>
  id === 'base' ? 'na základni' : `v sklade ${id}`;

type Params = LogEntry['params'];
const LOG: Record<LogKey, (p: Params) => string> = {
  landed: () => 'Výprava pristála na pobreží. Najprv treba postaviť základňu.',
  base_ready: () => 'Základňa stojí. Dá sa vyraziť.',
  departed: (p) => `Odchod zo základne s nákladom ${p.kg} kg.`,
  arrived: (p) => `Výprava došla do cieľa trasy (${String(p.lat).replace('.', ',')}° j. š.).`,
  depot_reached: (p) => `Výprava je pri sklade ${p.depot}.`,
  depot_built: (p) => `Postavený sklad ${p.depot}.`,
  stored: (p) => `Uložené ${placeName(p.depot)}: ${p.kg} kg.`,
  taken: (p) => `Naložené ${placeName(p.depot)}: ${p.kg} kg.`,
  base_reached: () => 'Výprava je na základni.',
  pole_reached: (p) => `Južný pól, ${p.day}. deň výpravy. Teraz treba domov.`,
  glacier_entered: () => 'Výprava vstúpila na ľadovec.',
  rerouted: (p) => `Nový terén si vyžiadal obchádzku asi ${p.km} km.`,
  exhausted: () => 'Posádka už nevládze, do rána sa táborí.',
  storm_over: () => 'Vánica ustúpila.',
  repaired: (p) => `Opravené: ${EQUIPMENT_NAMES[p.item as Equipment].toLowerCase()}.`,
  dog_died: (p) => `Uhynul pes. Ostáva ich ${p.left}.`,
  member_died: (p) =>
    `${memberName(String(p.member))} zomiera. Príčina: ${CAUSES[String(p.cause)]}.`,
  member_weak: (p) => `${memberName(String(p.member))} je na tom zle a potrebuje oddych.`,
  low_food: (p) => `Potravín na saniach je na ${days(Number(p.days))}.`,
  low_fuel: (p) => `Paliva na saniach je na ${days(Number(p.days))}. Bez neho nebude voda.`,
  low_feed: (p) => `Krmiva na saniach je na ${days(Number(p.days))}.`,
  season_late: () => 'Leto sa končí. Odteraz bude každý týždeň výrazne chladnejšie.',
  day_summary: (p) =>
    `${num(Number(p.km), 1)} km, ${p.temperature} °C, zdravie ${p.health}. Spotreba: jedlo ${num(Number(p.food), 1)}, palivo ${num(Number(p.fuel), 1)}, krmivo ${num(Number(p.feed), 1)} kg.`,
  event: (p) =>
    p.member
      ? `${EVENTS[p.event as EventId].title}: ${memberName(String(p.member))}.`
      : `${EVENTS[p.event as EventId].title}.`,
  resolved: (p) =>
    `${EVENTS[p.event as EventId].title}: ${OPTIONS[p.option as OptionId].toLowerCase()}.`,
  rescue_ok: () => 'Záchrana sa podarila, náklad je späť na saniach.',
  rescue_failed: (p) =>
    `Lano nevydržalo. Stratených ${p.kg} kg nákladu, ${memberName(String(p.member))} má zranenia.`,
  search_ok: () => 'Náklad sa našiel.',
  search_failed: (p) => `Stopu zavialo. Stratených ${p.kg} kg.`,
  finished: (p) => OUTCOMES[p.outcome as Outcome].title + '.',
};
export const logText = (entry: LogEntry) => LOG[entry.key](entry.params);
