import { gameData } from '@/data';
import {
  CARGO,
  atBase,
  createEngine,
  createExpedition,
  dailyUse,
  dayOf,
  depotAt,
  estimateBetween,
  estimateRoute,
  eventOptions,
  sledCapacity,
  storeWeight,
  type CargoStore,
  type Engine,
  type OptionId,
  type Setup,
} from '@/engine';

export const REFERENCE_SETUP: Omit<Setup, 'seed'> = {
  site: 1,
  crew: ['hald', 'lindqvist', 'aske', 'oconnor', 'sunde'],
  cargo: { food: 700, fuel: 130, feed: 1000, parts: 25, materials: 100 },
  dogs: 16,
  sleds: 3,
  clothing: 'fur',
  tents: 'standard',
  navigation: 'basic',
};

export interface Strategy {
  setup?: Partial<Omit<Setup, 'seed'>>;
  /** Vzdialenosti (v políčkach trasy), kam sa pred hlavným pochodom zavezú sklady. */
  depotTrips: number[];
  departDay: number;
  pace?: 'easy' | 'normal' | 'forced';
  /** Odložiť po ceste na pól zásoby na návrat (každých N políčok). */
  cacheEvery?: number;
  prefer?: OptionId[];
}

/** Hráč, ktorý používa iba príkazy a informácie dostupné v rozhraní. */
export class Bot {
  readonly engine: Engine;
  constructor(
    seed: number,
    private readonly strategy: Strategy,
  ) {
    this.engine = createEngine(
      gameData,
      createExpedition(gameData, { ...REFERENCE_SETUP, ...strategy.setup, seed }),
    );
  }
  get state() {
    return this.engine.state;
  }

  private must(command: Parameters<Engine['execute']>[0]) {
    const result = this.engine.execute(command);
    if (!result.ok) throw new Error(`${command.type}: ${result.error}`);
  }

  private decide() {
    const options = eventOptions(this.state).filter((o) => o.enabled);
    const preferred = options.find((o) => this.strategy.prefer?.includes(o.id));
    // Hladný záprah odpočinok nezachráni.
    const hungry = this.state.sled.store.feed < 20 && options.find((o) => o.id === 'cull_dogs');
    this.must({ type: 'RESOLVE_EVENT', option: (preferred ?? (hungry || options[0]!)).id });
  }

  /** Tiká, kým neplatí podmienka; kritické udalosti rieši priebežne. */
  private until(done: () => boolean) {
    for (let i = 0; i < 60_000 && !this.state.result; i++) {
      if (this.state.pending) this.decide();
      if (done()) return;
      this.engine.tick();
    }
  }

  private go(waypoints: number[]): boolean {
    const result = this.engine.execute({ type: 'SET_ROUTE', waypoints });
    if (!result.ok) return false;
    this.must({ type: 'SET_ORDER', order: 'march' });
    const goal = waypoints.at(-1)!;
    let stuck = 0;
    this.until(() => {
      const { sled, plan, world } = this.state;
      if (sled.leg === null && sled.tile === goal) return true;
      if (world.explored[goal] && !world.passable[goal]) return true;
      if (plan.order === 'camp' && !this.state.pending) {
        this.engine.execute({ type: 'SET_ROUTE', waypoints: [goal] });
        this.engine.execute({ type: 'SET_ORDER', order: 'march' });
        return ++stuck > 20;
      }
      return false;
    });
    return this.state.sled.tile === goal && !this.state.result;
  }

  /** Doplní sane do cieľových množstiev, pomerne podľa voľnej kapacity. */
  private load(place: string, source: CargoStore, target: Partial<CargoStore>) {
    const { sled } = this.state;
    const free = sledCapacity(this.state, gameData) - storeWeight(sled.store);
    const wanted = CARGO.map((c) => ({
      c,
      kg: Math.min(source[c], Math.max(0, (target[c] ?? 0) - sled.store[c])),
    }));
    const total = wanted.reduce((sum, w) => sum + w.kg, 0);
    const share = total > free ? free / total : 1;
    this.must({
      type: 'TRANSFER',
      place,
      amounts: Object.fromEntries(wanted.map((w) => [w.c, -w.kg * share * 0.999])),
    });
  }

  private ration(days: number, extra: Partial<CargoStore> = {}): Partial<CargoStore> {
    const use = dailyUse(this.state, gameData);
    return { food: use.food * days, fuel: use.fuel * days, feed: use.feed * days, ...extra };
  }

  play() {
    const { strategy } = this;
    const { world } = this.state;
    const pole = world.pole;
    const base = this.state.base.tile;
    if (strategy.pace) this.must({ type: 'SET_PACE', pace: strategy.pace });
    this.until(() => this.state.base.progress >= 100);

    for (const distance of strategy.depotTrips) {
      const route = estimateRoute(this.state, gameData, [pole]);
      const row = (tile: number) => Math.floor(tile / world.width);
      const target =
        this.state.depots.find((d) => row(base) - row(d.tile) === distance)?.tile ??
        route!.path.find((tile) => row(base) - row(tile) === distance)!;
      const trip = estimateBetween(this.state, gameData, base, [target, base])!;
      const own = this.ration(trip.days * 1.5 + 3);
      const existing = depotAt(this.state, target);
      this.load('base', this.state.base.store, { ...own, materials: 15, parts: 6 });
      const more = this.ration(200);
      this.load('base', this.state.base.store, { ...more, materials: 15, parts: 6 });
      if (!this.go([target])) return this.state;
      if (!existing && !this.engine.execute({ type: 'BUILD_DEPOT' }).ok) return this.state;
      const back = this.ration(trip.days * 0.75 + 2);
      this.must({
        type: 'TRANSFER',
        place: depotAt(this.state, target)!.id,
        amounts: Object.fromEntries(
          (['food', 'fuel', 'feed'] as const).map((c) => [
            c,
            Math.max(0, this.state.sled.store[c] - back[c]!),
          ]),
        ),
      });
      if (!this.go([base])) return this.state;
    }

    this.until(() => dayOf(gameData, this.state.tick) >= strategy.departDay);
    if (this.state.result) return this.state;
    this.load('base', this.state.base.store, { ...this.ration(200), materials: 40, parts: 20 });

    // Na pól: v skladoch dotankovať, cestou odkladať zásoby na návrat.
    for (let guard = 0; guard < 40 && this.state.stats.poleTick === null; guard++) {
      if (this.state.result) return this.state;
      const route = estimateRoute(this.state, gameData, [pole]);
      if (!route) return this.state;
      // Najprv sklady smerom na pól (v riadkoch nad nami), potom voľná plošina.
      const row = (tile: number) => Math.floor(tile / world.width);
      const depot = this.state.depots
        .filter((d) => row(d.tile) < row(this.state.sled.tile))
        .sort((x, y) => row(y.tile) - row(x.tile))[0];
      const step =
        strategy.cacheEvery && this.state.sled.store.materials >= 8
          ? route.path[strategy.cacheEvery - 1]
          : undefined;
      const goal = depot?.tile ?? step ?? pole;
      // Cieľ medzipristátia sa môže ukázať ako nepriechodný; vtedy sa naplánuje nový.
      if (!this.go([goal])) continue;
      const here = depotAt(this.state, goal);
      if (goal === pole) break;
      if (here) this.load(here.id, here.store, this.ration(200));
      else if (this.state.sled.store.materials >= 8) {
        const home = estimateBetween(this.state, gameData, goal, [this.nextDepotHome(goal)])!;
        this.must({ type: 'BUILD_DEPOT' });
        const keep = this.ration(home.days * 1.25);
        this.must({
          type: 'TRANSFER',
          place: depotAt(this.state, goal)!.id,
          amounts: Object.fromEntries(
            (['food', 'fuel', 'feed'] as const).map((c) => [
              c,
              Math.min(keep[c]!, this.state.sled.store[c] / 3),
            ]),
          ),
        });
      }
    }
    // Späť cez všetky sklady, ktoré sú po ceste.
    for (let guard = 0; guard < 40 && !this.state.result && !atBase(this.state); guard++) {
      const from = this.state.sled.tile;
      const next = this.nextDepotHome(from);
      if (!this.go([next])) return this.state;
      const here = depotAt(this.state, next);
      if (here) this.load(here.id, here.store, this.ration(45));
    }
    if (!this.state.result && atBase(this.state)) this.must({ type: 'END_EXPEDITION' });
    return this.state;
  }

  /** Najbližší sklad bližšie k základni než daný bod, inak základňa. */
  private nextDepotHome(from: number): number {
    const { depots, base, world } = this.state;
    const row = (tile: number) => Math.floor(tile / world.width);
    const candidates = depots
      .filter((d) => d.tile !== from && row(d.tile) > row(from) && storeWeight(d.store) > 1)
      .sort((a, b) => row(a.tile) - row(b.tile));
    return candidates[0]?.tile ?? base.tile;
  }
}
