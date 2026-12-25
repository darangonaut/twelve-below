import { gameData } from '@/data';
import {
  CARGO,
  atBase,
  emptyStore,
  estimateBetween,
  estimateRoute,
  supplyDays,
  type GameState,
  type RouteEstimate,
} from '@/engine';
import { CARGO_NAMES, days, range } from './texts';

const RESERVES = ['food', 'fuel', 'feed'] as const;

/** Zostávajúca cesta: domov a (kým sa na póle nebolo) cez pól a domov. */
function remaining(state: Readonly<GameState>) {
  const { world, base, stats } = state;
  const home = atBase(state) ? null : estimateRoute(state, gameData, [base.tile]);
  let full: Pick<RouteEstimate, 'days' | 'margin'> | null = null;
  if (stats.poleTick === null) {
    const there = estimateRoute(state, gameData, [world.pole]);
    const back = estimateBetween(state, gameData, world.pole, [base.tile]);
    if (there && back)
      full = { days: there.days + back.days, margin: Math.max(there.margin, back.margin) };
  }
  return { home, full };
}

/**
 * Na koľko dní sú zásoby a koľko dní chýba domov, na jednej osi.
 * Je to najdôležitejší údaj hry, preto je vidno stále.
 */
export function Reserve({ state }: { state: Readonly<GameState> }) {
  const { home, full } = remaining(state);
  const sled = supplyDays(state, gameData, state.sled.store);
  const stored = emptyStore();
  for (const depot of state.depots) for (const c of CARGO) stored[c] += depot.store[c];
  const depots = supplyDays(state, gameData, stored);
  const shown = RESERVES.filter((c) => c !== 'feed' || state.sled.dogs > 0);
  const span = Math.max(
    30,
    ...shown.map((c) => Math.min(200, sled[c] + depots[c])),
    (full ?? home)?.days ?? 0,
  );
  const at = (value: number) => `${Math.min(100, (value / (span * 1.08)) * 100)}%`;
  const danger = home !== null && shown.some((c) => sled[c] + depots[c] < home.days);

  return (
    <section className="reserve" aria-label="Zásoby a návrat">
      <div className="reserve-chart">
        {shown.map((c) => (
          <div key={c} className="reserve-row">
            <span>{CARGO_NAMES[c].split(' ')[0]}</span>
            <div className="reserve-track">
              <i
                className={home && sled[c] < home.days ? 'sled short' : 'sled'}
                style={{ width: at(sled[c]) }}
              />
              <i className="depot" style={{ left: at(sled[c]), width: at(depots[c]) }} />
            </div>
            <b>{days(Math.floor(sled[c]))}</b>
          </div>
        ))}
        <div className="reserve-marks" aria-hidden="true">
          {home && <i className="home" style={{ left: at(home.days) }} />}
          {full && <i className="full" style={{ left: at(full.days) }} />}
        </div>
      </div>
      <p>
        {home && (
          <span className={danger ? 'mark-home risk' : 'mark-home'}>Domov asi {range(home)}</span>
        )}
        {full && <span className="mark-full">Cez pól a domov asi {range(full)}</span>}
        <span className="mark-depot">Svetlá časť je v skladoch</span>
      </p>
      {danger && (
        <p className="risk">Zásoby spolu so skladmi podľa odhadu nevystačia ani na cestu domov.</p>
      )}
    </section>
  );
}
