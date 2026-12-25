import { gameData } from '@/data';
import {
  PACES,
  RATIONS,
  atBase,
  depotAt,
  estimateCurrent,
  estimateRoute,
  storeWeight,
  terrainAt,
  type GameState,
  type RouteEstimate,
} from '@/engine';
import { canEnd, execute, goTo, setSpeed, useUi } from './game';
import { PACE_NAMES, RATION_NAMES, TERRAIN_NAMES, num, range } from './texts';

const riskWord = (value: number) =>
  value < 0.08 ? 'nízke' : value < 0.25 ? 'zvýšené' : value < 0.45 ? 'vysoké' : 'veľmi vysoké';

function Estimate({ value }: { value: RouteEstimate }) {
  return (
    <dl className="estimate">
      <div>
        <dt>Vzdialenosť</dt>
        <dd>{num(value.km)} km</dd>
      </div>
      <div>
        <dt>Odhad času</dt>
        <dd>{range(value)}</dd>
      </div>
      <div>
        <dt>Odhad spotreby</dt>
        <dd>
          jedlo {num(value.need.food)}, palivo {num(value.need.fuel)}
          {value.need.feed > 0 && <>, krmivo {num(value.need.feed)}</>} kg
        </dd>
      </div>
      <div>
        <dt>Trhliny</dt>
        <dd className={value.crevasses >= 1.5 ? 'risk' : ''}>
          {value.crevasses < 0.5 ? 'skôr nie' : `asi ${num(value.crevasses)}×`}
        </dd>
      </div>
      <div>
        <dt>Istota odhadu</dt>
        <dd>
          {value.unknownShare < 0.02
            ? 'trasu poznáme celú'
            : `${num(value.unknownShare * 100)} % trasy nikto nevidel`}
        </dd>
      </div>
    </dl>
  );
}

function SelectedTile({ state, tile }: { state: Readonly<GameState>; tile: number }) {
  const { world, plan } = state;
  const known = world.explored[tile] === 1;
  const passable = !known || world.passable[tile] === 1;
  const estimate = passable ? estimateRoute(state, gameData, [tile]) : null;
  const depot = depotAt(state, tile);
  return (
    <section className="card">
      <h3>
        {tile === world.pole
          ? 'Južný pól'
          : tile === state.base.tile
            ? 'Základňa'
            : depot
              ? `Sklad ${depot.id}`
              : known
                ? TERRAIN_NAMES[terrainAt(world, tile)]
                : 'Nepreskúmané územie'}
      </h3>
      {depot && <p>V sklade je {num(storeWeight(depot.store))} kg zásob.</p>}
      {known ? (
        <p>
          {num(world.elevation[tile]!)} m n. m.
          {passable ? (
            <>
              , náročnosť {num(world.difficulty[tile]!, 1)}, riziko trhlín{' '}
              <span className={world.risk[tile]! >= 0.25 ? 'risk' : ''}>
                {riskWord(world.risk[tile]!)}
              </span>
            </>
          ) : (
            ', nepriechodné'
          )}
        </p>
      ) : (
        <p>Terén aj cesta sú len odhad.</p>
      )}
      {estimate && estimate.km > 0 && <Estimate value={estimate} />}
      {passable && !estimate && <p className="risk">Známa cesta sem nevedie.</p>}
      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={!estimate || estimate.km === 0}
          onClick={() => goTo(tile)}
        >
          Ísť sem
        </button>
        <button
          type="button"
          disabled={!passable || plan.waypoints.length === 0 || plan.waypoints.at(-1) === tile}
          onClick={() => execute({ type: 'SET_ROUTE', waypoints: [...plan.waypoints, tile] })}
        >
          Pridať za cieľ trasy
        </button>
        <button type="button" onClick={() => useUi.setState({ selected: null })}>
          Zavrieť
        </button>
      </div>
    </section>
  );
}

export function PlanPanel({ state }: { state: Readonly<GameState> }) {
  const selected = useUi((s) => s.selected);
  const { plan, sled, world, base } = state;
  const hasRoute = sled.leg !== null || plan.path.length > 0;
  const building = base.progress < gameData.balance.base.workNeeded;
  const home = atBase(state);
  const select = (tile: number) => useUi.setState({ selected: tile });

  return (
    <>
      {selected !== null && <SelectedTile state={state} tile={selected} />}
      <section className="card">
        <h3>Trasa</h3>
        {building && (
          <p>
            Stavba základne: {num(base.progress)} %. Výprava môže vyraziť, keď bude hotová, asi do
            dvoch dní.
          </p>
        )}
        {hasRoute ? (
          <>
            <Estimate value={estimateCurrent(state, gameData)} />
            <div className="segmented" role="group" aria-label="Rozkaz">
              <button
                type="button"
                aria-pressed={plan.order === 'march'}
                onClick={() => execute({ type: 'SET_ORDER', order: 'march' })}
              >
                Pochodovať
              </button>
              <button
                type="button"
                aria-pressed={plan.order === 'camp'}
                onClick={() => execute({ type: 'SET_ORDER', order: 'camp' })}
              >
                Táboriť
              </button>
            </div>
            {sled.leg && plan.path.length > 0 && (
              <button type="button" onClick={() => execute({ type: 'STOP_AT_NEXT' })}>
                Zastaviť na najbližšom bode (tam sa dá postaviť sklad)
              </button>
            )}
          </>
        ) : (
          <p>
            Výprava táborí a nemá cieľ. Vyber miesto na mape alebo jedno z týchto. Sklad sa stavia
            tam, kam výprava dôjde.
          </p>
        )}
        <div className="actions">
          {sled.tile !== world.pole && (
            <button type="button" onClick={() => select(world.pole)}>
              Južný pól
            </button>
          )}
          {!home && (
            <button type="button" onClick={() => select(base.tile)}>
              Základňa
            </button>
          )}
          {state.depots
            .filter((d) => d.tile !== sled.tile)
            .map((d) => (
              <button key={d.id} type="button" onClick={() => select(d.tile)}>
                Sklad {d.id}
              </button>
            ))}
        </div>
      </section>

      <section className="card">
        <h3>Tempo pochodu</h3>
        <div className="segmented" role="group" aria-label="Tempo pochodu">
          {PACES.map((pace) => (
            <button
              key={pace}
              type="button"
              aria-pressed={plan.pace === pace}
              onClick={() => execute({ type: 'SET_PACE', pace })}
            >
              {PACE_NAMES[pace]}
              <small>{gameData.balance.movement.pace[pace].hours} h denne</small>
            </button>
          ))}
        </div>
        <p>Rýchlejšie tempo unavuje ľudí aj psy a zvyšuje riziko pádu do trhliny.</p>
        <h3>Dávky jedla</h3>
        <div className="segmented" role="group" aria-label="Dávky jedla">
          {RATIONS.map((rations) => (
            <button
              key={rations}
              type="button"
              aria-pressed={plan.rations === rations}
              onClick={() => execute({ type: 'SET_RATIONS', rations })}
            >
              {RATION_NAMES[rations]}
            </button>
          ))}
        </div>
        <p>Znížené dávky ušetria asi tretinu jedla, zhoršia odpočinok a morálku.</p>
      </section>

      {canEnd(state) && (
        <section className="card">
          <h3>Ukončiť výpravu</h3>
          <p>Výprava je na základni. Ak už nechceš pokračovať, vyhodnotí sa ako návrat bez pólu.</p>
          <button
            type="button"
            onClick={() => {
              setSpeed(0);
              if (window.confirm('Naozaj ukončiť výpravu bez dosiahnutia pólu?'))
                execute({ type: 'END_EXPEDITION' });
            }}
          >
            Ukončiť výpravu
          </button>
        </section>
      )}
    </>
  );
}
