import { SUSPECTS, type Suspect } from './data';
import { random } from './random';
import { gainTrust } from './cards';
import type { Station } from './station';

/** Zostup pod ľad: ťahová výprava dvojice po chodbách. Kým trvá, čas na stanici stojí. */
export const TREK = {
  fuel: 10,
  stove: 15,
  heat: 8,
  stoveHeat: 3,
  nurse: 2,
  warm: 3,
  rubble: 2,
  fall: 0.4,
  fallHeat: 3,
  rope: 2,
  /** Koľko sekúnd si dvojica po návrate oddýchne, kým sa dá ísť znova. */
  every: 100,
  lost: { people: 2, seconds: 60 },
  crates: 20,
  barrels: 20,
  behindRubble: 20,
  behindGap: 35,
} as const;

export type Explorer = 'eva' | Suspect;
export const EXPLORERS: Explorer[] = ['eva', ...SUSPECTS];
/** Natrvalo zmenia stanicu, každý sa dá priniesť raz. `stock` je len kopa zásob a nedôjde nikdy. */
export const RELICS = ['reactor', 'spring', 'bunks', 'robot', 'braces', 'tape', 'stock'] as const;
export type Relic = (typeof RELICS)[number];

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
  | 'back'
  | 'rope';
export interface Trek {
  team: [Explorer, Explorer];
  target: Relic;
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

/** Chodby: vchod vľavo, cieľ vpravo, medzi nimi stĺpce po troch miestnostiach. */
function rooms(s: Station): Room[] {
  const columns = s.layer === 0 ? 3 : 4;
  const kinds = KINDS.slice();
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

export const available = (s: Station) =>
  EXPLORERS.filter((one) => one === 'eva' || !s.left.includes(one));
export const targets = (s: Station) =>
  RELICS.filter((one) => !s.relics.includes(one) && (one !== 'tape' || s.diary.includes('knock')));

export type TrekProblem = 'drill' | 'rest' | 'fuel';
export function trekProblem(s: Station): TrekProblem | null {
  if (!s.buildings.some((b) => b.type === 'drill' && b.built >= 1)) return 'drill';
  if (s.time < s.trekAt) return 'rest';
  return s.fuel < TREK.fuel ? 'fuel' : null;
}

export function startTrek(
  s: Station,
  team: [Explorer, Explorer],
  target: Relic,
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
    rooms: rooms(s),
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

/** Najkratšia známa cesta späť k výťahu, len cez miestnosti, kde už boli. */
export function pathHome(t: Trek): number[] {
  const came = new Map<number, number>([[0, 0]]);
  const queue = [0];
  for (let id = queue.shift(); id !== undefined && id !== t.at; id = queue.shift())
    for (const next of t.rooms[id]!.links)
      if (t.rooms[next]!.visited && !came.has(next)) {
        came.set(next, id);
        queue.push(next);
      }
  const path: number[] = [];
  for (let id = t.at; id !== 0;) path.push((id = came.get(id)!));
  return path;
}
export const wayBack = (t: Trek) => pathHome(t).length;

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
    if (t.team.some((one) => one === s.traitor) && !s.exposed && s.diary.includes('crew')) {
      t.cut = true;
      t.heat -= TREK.rope;
      t.news.push('rope');
    }
  }
  if (id === 0) finish(s, t, 'home');
  else if (t.heat <= 0) finish(s, t, 'cold');
  return true;
}

function enter(s: Station, t: Trek, room: Room) {
  room.visited = true;
  switch (room.kind) {
    case 'crates':
      t.material += TREK.crates;
      break;
    case 'barrels':
      t.fuel += TREK.barrels;
      break;
    case 'warm':
      t.heat += TREK.warm;
      break;
    case 'rubble':
      t.material += TREK.behindRubble;
      t.news.push(t.team.includes('karol') ? 'cleared' : 'rubble');
      return;
    case 'gap':
      t.material += TREK.behindGap;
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
}

function finish(s: Station, t: Trek, how: 'home' | 'cold') {
  t.done = how;
  s.treks++;
  s.trekAt = s.time + TREK.every;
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
  if (t.target === 'stock') {
    s.material += 50;
    s.fuel += 20;
    return;
  }
  s.relics.push(t.target);
  if (t.target === 'tape') gainTrust(s, 2);
}

export function closeTrek(s: Station) {
  if (s.trek?.done) s.trek = null;
}
