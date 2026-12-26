import { SUSPECTS, type Suspect } from './data';
import { random } from './random';
import { bringUp, gainTrust } from './cards';
import { fill, type Station } from './station';

/** Zostup pod ľad: ťahová výprava dvojice po chodbách. Kým trvá, čas na stanici stojí. */
export const TREK = {
  fuel: 20,
  stove: 15,
  heat: 8,
  stoveHeat: 3,
  nurse: 2,
  warm: 3,
  rubble: 2,
  fall: 0.4,
  fallHeat: 3,
  rope: 2,
  /** Ako často sa po vyzdvihnutí veci zasype cesta, ktorou prišli. */
  collapse: 0.5,
  /** Zradca sa bojí, preto sa neprezradí zakaždým. */
  sabotage: 0.6,
  /** Koľko sekúnd po návrate oddychujú tí, čo boli dole. Ostatní počkajú len na výťah. */
  every: 150,
  /** Koľko sekúnd po zostupe sa rozmŕza výťah; inak by sa dalo chodiť dole stále dookola. */
  lift: 60,
  lost: { people: 2, seconds: 90 },
  crates: 12,
  barrels: 12,
  behindRubble: 16,
  behindGap: 25,
  /** Zabudnutý sklad sa pri každej ďalšej návšteve míňa na polovicu. */
  stock: { material: 50, fuel: 20 },
} as const;

export type Explorer = 'eva' | Suspect;
export const EXPLORERS: Explorer[] = ['eva', ...SUSPECTS];
/** Natrvalo zmenia stanicu, každý sa dá priniesť raz. `stock` je len kopa zásob, ktorá sa míňa, ale na výber ostane vždy. */
export const RELICS = ['reactor', 'spring', 'bunks', 'robot', 'braces', 'tape', 'stock'] as const;
export type Relic = (typeof RELICS)[number];
/** Okrem vecí sa dá ísť aj po dvojicu z výpravy, ktorá zaspala v pomalom ľade. */
export type Target = Relic | 'people';

export type RoomKind =
  'entrance' | 'hall' | 'crates' | 'barrels' | 'warm' | 'rubble' | 'gap' | 'voice' | 'relic';
export interface Room {
  col: number;
  row: number;
  kind: RoomKind;
  /** Vieme, čo tam je. */
  seen: boolean;
  visited: boolean;
  links: number[];
}
export type TrekNews =
  | 'start'
  | 'hall'
  | 'crates'
  | 'barrels'
  | 'warm'
  | 'rubble'
  | 'cleared'
  | 'gap'
  | 'fell'
  | 'voice'
  | 'silence'
  | 'relic'
  | 'collapse'
  | 'full'
  | 'back'
  | 'rope';
export interface Trek {
  team: [Explorer, Explorer];
  target: Target;
  rooms: Room[];
  at: number;
  heat: number;
  material: number;
  fuel: number;
  trust: number;
  hasRelic: boolean;
  /** Niekto cestou prerezal lano. */
  cut: boolean;
  /** Zašli dosť ďaleko, aby sa niečo ukázalo. */
  far: boolean;
  news: TrekNews[];
  done: null | 'home' | 'cold';
}
export interface Evidence {
  team: [Explorer, Explorer];
  cut: boolean;
}

const ROWS = 3;
const KINDS: RoomKind[] = [
  'warm',
  'warm',
  'crates',
  'crates',
  'barrels',
  'barrels',
  'rubble',
  'rubble',
  'gap',
  'voice',
  'hall',
  'hall',
];

/** Každá zatúlaná dvojica zaspala inde: závaly, potom trhliny a padajúci strop. */
const STRAY_KINDS: RoomKind[][] = [
  ['rubble', 'rubble', 'rubble', 'rubble', 'rubble', 'warm', 'warm', 'hall', 'voice'],
  ['gap', 'gap', 'gap', 'gap', 'warm', 'warm', 'warm', 'hall', 'voice'],
];

/** Neskoršie zostupy vedú inými chodbami, aby sa neopakovali; povaha je známa pred výberom dvojice. */
const LATE_KINDS: Record<Passage, RoomKind[]> = {
  calm: KINDS,
  rubble: [
    ...Array<RoomKind>(7).fill('rubble'),
    'warm',
    'warm',
    'crates',
    'barrels',
    'voice',
    'hall',
  ],
  gaps: [
    ...Array<RoomKind>(6).fill('gap'),
    'warm',
    'warm',
    'crates',
    'barrels',
    'barrels',
    'voice',
    'hall',
  ],
};
export type Passage = 'calm' | 'rubble' | 'gaps';
/** Aké chodby čakajú pri najbližšom zostupe po vec. */
export const passage = (s: Station): Passage =>
  s.treks < 3 ? 'calm' : (['rubble', 'gaps', 'calm'] as const)[s.treks % 3]!;

/** Koľko krokov je k cieľu. Každý ďalší zostup ide o kus ďalej, ľudia sú bližšie. */
export const depth = (s: Station, target: Target) =>
  1 + (target === 'people' ? 3 : Math.min(5, 3 + Math.floor(s.treks / 2)));

/** Chodby: vchod vľavo, cieľ vpravo, medzi nimi stĺpce po troch miestnostiach. */
function rooms(s: Station, target: Target): Room[] {
  const columns = depth(s, target) - 1;
  const kinds = (
    (target === 'people' && STRAY_KINDS[s.strays - 1]) ||
    LATE_KINDS[passage(s)]
  ).slice();
  const list: Room[] = [{ col: 0, row: 1, kind: 'entrance', seen: true, visited: true, links: [] }];
  for (let col = 1; col <= columns; col++)
    for (let row = 0; row < ROWS; row++) {
      const [kind] = kinds.splice(Math.floor(random(s) * kinds.length), 1);
      list.push({ col, row, kind: kind ?? 'hall', seen: false, visited: false, links: [] });
    }
  list.push({ col: columns + 1, row: 1, kind: 'relic', seen: true, visited: false, links: [] });
  const link = (a: number, b: number) => {
    list[a]!.links.push(b);
    list[b]!.links.push(a);
  };
  const id = (col: number, row: number) => 1 + (col - 1) * ROWS + row;
  for (let row = 0; row < ROWS; row++) {
    link(0, id(1, row));
    link(id(columns, row), list.length - 1);
  }
  for (let col = 1; col <= columns; col++)
    for (let row = 0; row < ROWS; row++) {
      if (row + 1 < ROWS && random(s) < 0.45) link(id(col, row), id(col, row + 1));
      if (col === columns) continue;
      // Rovno sa dá ísť vždy, šikmo len niekedy; slepá mapa tak nevznikne.
      link(id(col, row), id(col + 1, row));
      const side = row + (random(s) < 0.5 ? 1 : -1);
      if (side >= 0 && side < ROWS && random(s) < 0.4) link(id(col, row), id(col + 1, side));
    }
  return list;
}

/** Koľko sekúnd ešte musí oddychovať. */
export const resting = (s: Station, one: Explorer) => Math.max(0, (s.restUntil[one] ?? 0) - s.time);
export const here = (s: Station) =>
  EXPLORERS.filter((one) => one === 'eva' || !s.left.includes(one));
export const available = (s: Station) => here(s).filter((one) => resting(s, one) === 0);
/** Koľko sekúnd ešte nejde výťah. */
export const thawing = (s: Station) =>
  Math.max(0, Math.max(0, ...here(s).map((one) => resting(s, one))) - TREK.every + TREK.lift);
/** Za koľko sekúnd sa zíde dvojica a výťah pôjde. */
export const nextPair = (s: Station) =>
  Math.max(
    thawing(s),
    here(s)
      .map((one) => resting(s, one))
      .sort((a, b) => a - b)[1] ?? Infinity,
  );
export const targets = (s: Station): Target[] => [
  ...(s.strayUntil === null ? [] : (['people'] as const)),
  ...RELICS.filter(
    (one) => !s.relics.includes(one) && (one !== 'tape' || s.diary.includes('knock')),
  ),
];

export type TrekProblem = 'drill' | 'rest' | 'fuel';
export function trekProblem(s: Station): TrekProblem | null {
  if (!s.buildings.some((b) => b.type === 'drill' && b.on && b.built >= 1 && b.wear < 1))
    return 'drill';
  if (nextPair(s) > 0) return 'rest';
  return s.fuel < TREK.fuel ? 'fuel' : null;
}

export function startTrek(
  s: Station,
  team: [Explorer, Explorer],
  target: Target,
  stove: boolean,
): boolean {
  const cost = TREK.fuel + (stove ? TREK.stove : 0);
  if (
    s.trek ||
    trekProblem(s) ||
    s.fuel < cost ||
    team[0] === team[1] ||
    !team.every((one) => available(s).includes(one)) ||
    !targets(s).includes(target)
  )
    return false;
  s.fuel -= cost;
  s.trek = {
    team,
    target,
    rooms: rooms(s, target),
    at: 0,
    heat: TREK.heat + (stove ? TREK.stoveHeat : 0) + (team.includes('nina') ? TREK.nurse : 0),
    material: 0,
    fuel: 0,
    trust: 0,
    hasRelic: false,
    cut: false,
    far: false,
    news: ['start'],
    done: null,
  };
  look(s.trek);
  return true;
}

/** Spojár počuje o jednu miestnosť ďalej, ostatní vidia len susedné. */
function look(t: Trek) {
  const near = t.rooms[t.at]!.links;
  for (const id of near) {
    t.rooms[id]!.seen = true;
    if (t.team.includes('oskar')) for (const next of t.rooms[id]!.links) t.rooms[next]!.seen = true;
  }
}

/** Koľko tepla určite stojí vstup do miestnosti. */
export const stepCost = (t: Trek, id: number) => {
  const room = t.rooms[id]!;
  const blocked = room.kind === 'rubble' && !room.visited && !t.team.includes('karol');
  return 1 + (blocked ? TREK.rubble : 0);
};

/** Najkratšia cesta späť k výťahu; `known` ide len cez miestnosti, kde už boli. Prázdna, ak žiadna nie je. */
export function pathHome(t: Trek, known = true): number[] {
  const came = new Map<number, number>([[0, 0]]);
  const queue = [0];
  for (let id = queue.shift(); id !== undefined && id !== t.at; id = queue.shift())
    for (const next of t.rooms[id]!.links)
      if ((!known || t.rooms[next]!.visited) && !came.has(next)) {
        came.set(next, id);
        queue.push(next);
      }
  const path: number[] = [];
  if (!came.has(t.at)) return path;
  for (let id = t.at; id !== 0;) path.push((id = came.get(id)!));
  return path;
}
/** Známa cesta stojí presne toľko tepla, koľko má krokov. */
export const wayBack = (t: Trek) => (t.at === 0 ? 0 : pathHome(t).length || Infinity);
/** Skratka cez neznáme miestnosti; môže v nich byť čokoľvek. */
export const shortcut = (t: Trek) => pathHome(t, false).length;

/** Celý návrat naraz; cestou sa už nič nové nestane. */
export function walkHome(s: Station) {
  for (const id of s.trek ? pathHome(s.trek) : []) step(s, id);
}

export function step(s: Station, id: number): boolean {
  const t = s.trek;
  if (!t || t.done || !t.rooms[t.at]!.links.includes(id)) return false;
  const room = t.rooms[id]!;
  t.heat -= stepCost(t, id);
  t.at = id;
  t.news = [];
  if (room.visited) t.news.push('back');
  else enter(s, t, room);
  look(t);
  // Zradca počká, kým sú dosť ďaleko, a potom prereže lano.
  if (room.col >= 2 && !t.far) {
    t.far = true;
    const traitor = t.team.some((one) => one === s.traitor);
    if (traitor && !s.exposed && s.diary.includes('crew') && random(s) < TREK.sabotage) {
      t.cut = true;
      t.heat -= TREK.rope;
      t.news.push('rope');
    }
  }
  if (id === 0) finish(s, t, 'home');
  else if (t.heat <= 0) finish(s, t, 'cold');
  return true;
}

/** Kto nesie človeka, neunesie už zásoby. */
export const handsFree = (t: Trek) => !(t.target === 'people' && t.hasRelic);
/** Koľko zohreje ďalší vývar, ak ich už `found` našli; každý ďalší menej. */
export const warmth = (found: number) => Math.max(1, TREK.warm - found);
export const warmFound = (t: Trek) =>
  t.rooms.filter((room) => room.kind === 'warm' && room.visited).length;

function enter(s: Station, t: Trek, room: Room) {
  const warm = warmth(warmFound(t));
  room.visited = true;
  const hands = handsFree(t);
  switch (room.kind) {
    case 'crates':
      if (hands) t.material += TREK.crates;
      break;
    case 'barrels':
      if (hands) t.fuel += TREK.barrels;
      break;
    case 'warm':
      t.heat += warm;
      break;
    case 'rubble':
      if (hands) t.material += TREK.behindRubble;
      t.news.push(t.team.includes('karol') ? 'cleared' : 'rubble');
      return;
    case 'gap':
      if (hands) t.material += TREK.behindGap;
      if (random(s) < TREK.fall) {
        t.heat -= TREK.fallHeat;
        t.news.push('fell');
        return;
      }
      break;
    case 'voice':
      if (!t.team.includes('eva')) {
        t.news.push('silence');
        return;
      }
      t.trust++;
      break;
    case 'relic':
      t.hasRelic = true;
      break;
  }
  if (room.kind !== 'entrance') t.news.push(room.kind);
  if (!hands && ['crates', 'barrels'].includes(room.kind)) t.news = ['full'];
  if (room.kind === 'relic') collapse(s, t);
}

/** Vyzdvihnutie cieľa môže pohnúť ľadom a zasypať chodbu, ktorou prišli. Iná cesta vždy ostane. */
function collapse(s: Station, t: Trek) {
  // Pri ľuďoch to vopred prezradí karta: padá len strop nad poslednou dvojicou.
  const falls =
    t.target === 'people'
      ? s.strays === STRAY_KINDS.length
      : s.treks > 0 && random(s) < TREK.collapse;
  if (!falls) return;
  const [next] = pathHome(t);
  const here = t.rooms[t.at]!;
  if (next === undefined || here.links.length < 2) return;
  here.links = here.links.filter((id) => id !== next);
  t.rooms[next]!.links = t.rooms[next]!.links.filter((id) => id !== t.at);
  t.news.push('collapse');
}

/** Čo ešte ostalo v zabudnutom sklade. */
export const stockLeft = (s: Station) => ({
  material: Math.round(TREK.stock.material / 2 ** s.stocks),
  fuel: Math.round(TREK.stock.fuel / 2 ** s.stocks),
});

function finish(s: Station, t: Trek, how: 'home' | 'cold') {
  t.done = how;
  s.treks++;
  for (const one of t.team) s.restUntil[one] = s.time + TREK.every;
  if (t.far && !s.exposed && s.diary.includes('crew'))
    s.evidence.push({ team: t.team, cut: t.cut });
  if (how === 'cold') {
    s.sick = { people: TREK.lost.people, until: s.time + TREK.lost.seconds };
    return;
  }
  s.material += t.material;
  s.fuel += t.fuel;
  gainTrust(s, t.trust);
  if (!t.hasRelic) return;
  if (t.target === 'people') {
    bringUp(s);
    return;
  }
  if (t.target === 'stock') {
    const { material, fuel } = stockLeft(s);
    s.material += material;
    s.fuel += fuel;
    s.stocks++;
    return;
  }
  s.relics.push(t.target);
  if (t.target === 'tape') gainTrust(s, 2);
}

export function closeTrek(s: Station) {
  if (!s.trek?.done) return;
  s.trek = null;
  fill(s);
}
