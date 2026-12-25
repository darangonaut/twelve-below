import { act, canStore, canTake, coldToday, maxFood, moveProblem, newGame } from '@/game/game';
import { findPath, passable } from '@/game/map';
import { RULES, type Action, type HeroId, type State } from '@/game/rules';

/** Hráč, ktorý vidí len odkryté políčka. `trips` = koľkokrát pred pólom zavezie sklad. */
export function play(seed: number, trips: number, hero: HeroId = 'olav'): State {
  let s = newGame(seed, hero);
  const known = (t: number) => !s.tiles[t]!.seen || passable(s.tiles[t]!.kind);
  let steps = 0;
  const run = (action: Action) => {
    if (++steps > 1000) throw new Error(`Bot sa zacyklil na mape ${seed}`);
    s = act(s, action);
    if (s.card)
      s = act(
        s,
        s.card.type === 'event'
          ? { type: 'choose', option: s.card.id === 'crevasse' ? 'careful' : 'wait' }
          : { type: 'close' },
      );
    if (s.card) s = act(s, { type: 'close' });
  };
  const step = (target: number) => {
    // Kvôli jedlu alebo teplu, ktoré je blízko a je vidno, sa oplatí odbočiť.
    const treat = s.tiles.findIndex(
      (t, i) =>
        t.seen &&
        (t.find === 'fishing' || t.find === 'crate') &&
        s.food < maxFood(s) - 3 &&
        (findPath(s.at, i, known)?.length ?? 9) <= 2,
    );
    const goal = treat >= 0 ? treat : target;
    const next = findPath(s.at, goal, known)?.[0];
    if (next === undefined) return void run({ type: 'camp' });
    const risky = coldToday(s) >= (s.warmth > 4 ? 3 : 2) || s.warmth <= coldToday(s);
    if (s.at !== s.base && (moveProblem(s, next) || risky)) run({ type: 'camp' });
    else run({ type: 'move', to: next });
  };
  let depot: number | null = null;
  for (let trip = 0; trip < trips; trip++) {
    for (let i = 0; i < 3 && !s.result; i++) step(depot ?? s.pole);
    depot ??= s.at;
    while (s.at !== depot && !s.result) step(depot);
    while (s.food > 4 + RULES.store && canStore(s)) run({ type: 'store' });
    while (s.at !== s.base && !s.result) step(s.base);
  }
  const visit = (goal: number, topUp: number) => {
    while (s.at !== goal && !s.result) {
      step(goal);
      if (canTake(s) && s.food < topUp) run({ type: 'take' });
    }
  };
  if (depot !== null) visit(depot, maxFood(s) - 2);
  visit(s.pole, 0);
  if (depot !== null) visit(depot, maxFood(s));
  visit(s.base, maxFood(s));
  return s;
}
