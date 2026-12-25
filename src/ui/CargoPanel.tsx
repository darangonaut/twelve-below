import { useState } from 'react';
import { gameData } from '@/data';
import {
  CARGO,
  EQUIPMENT,
  atBase,
  dailyUse,
  depotAt,
  estimateRoute,
  loadFactor,
  sledCapacity,
  storeWeight,
  type Cargo,
  type CargoStore,
  type GameState,
} from '@/engine';
import { execute } from './game';
import { CARGO_NAMES, EQUIPMENT_NAMES, days, num } from './texts';

type Store = Readonly<CargoStore>;
const SUPPLIES = ['food', 'fuel', 'feed'] as const;

/** Naplní sane tak, aby jedlo, palivo a krmivo vystačili na rovnako dlho. */
function balanced(state: Readonly<GameState>, total: CargoStore): CargoStore {
  const target: CargoStore = {
    ...total,
    parts: Math.min(total.parts, 10),
    materials: Math.min(total.materials, gameData.balance.depot.materials * 4),
  };
  const use = dailyUse(state, gameData);
  let room = sledCapacity(state, gameData) - target.parts - target.materials;
  let open = SUPPLIES.filter((c) => use[c] > 0);
  for (const c of SUPPLIES) target[c] = 0;
  // Čo sa minie skôr, naloží sa celé a zvyšok miesta sa rozdelí medzi ostatné.
  while (open.length > 0 && room > 0.01) {
    const perDay = open.reduce((sum, c) => sum + use[c], 0);
    const span = Math.min(room / perDay, ...open.map((c) => (total[c] - target[c]) / use[c]));
    for (const c of open) target[c] += use[c] * span;
    room -= perDay * span;
    open = open.filter((c) => total[c] - target[c] > 0.01);
  }
  return target;
}

/** Nechá na saniach len zásoby na cestu domov s rezervou, ostatné pôjde do skladu. */
function forReturn(state: Readonly<GameState>, total: CargoStore): CargoStore | null {
  const home = estimateRoute(state, gameData, [state.base.tile]);
  if (!home) return null;
  const use = dailyUse(state, gameData);
  const span = home.days * (1 + home.margin) + 2;
  const keep = { ...total };
  for (const c of SUPPLIES) keep[c] = Math.min(total[c], use[c] * span);
  keep.parts = Math.min(total.parts, 5);
  keep.materials = Math.min(total.materials, gameData.balance.depot.materials);
  return keep;
}

function Transfer({
  state,
  place,
  store,
}: {
  state: Readonly<GameState>;
  place: string;
  store: Store;
}) {
  // Návrh rozdelenia: koľko má byť na saniach. Platí až po potvrdení.
  const [draft, setDraft] = useState<Partial<CargoStore>>({});
  const { sled } = state;
  const total = Object.fromEntries(CARGO.map((c) => [c, sled.store[c] + store[c]])) as CargoStore;
  const onSled = Object.fromEntries(
    CARGO.map((c) => [c, Math.min(total[c], draft[c] ?? sled.store[c])]),
  ) as CargoStore;
  const weight = storeWeight(onSled);
  const capacity = sledCapacity(state, gameData);
  const use = dailyUse(state, gameData);
  const changed = CARGO.some((c) => Math.abs(onSled[c] - sled.store[c]) > 0.05);
  const home = atBase(state);
  const suggestion = home ? null : forReturn(state, total);

  const confirm = () => {
    const amounts = Object.fromEntries(CARGO.map((c) => [c, sled.store[c] - onSled[c]]));
    if (execute({ type: 'TRANSFER', place, amounts })) setDraft({});
  };

  return (
    <section className="card">
      <h3>{home ? 'Základňa a sane' : `Sklad ${place} a sane`}</h3>
      <table className="cargo">
        <thead>
          <tr>
            <th scope="col">Náklad</th>
            <th scope="col">Na saniach</th>
            <th scope="col">{home ? 'Na základni' : 'V sklade'}</th>
          </tr>
        </thead>
        <tbody>
          {CARGO.map((c: Cargo) => (
            <tr key={c}>
              <th scope="row">
                <label htmlFor={`cargo-${c}`}>{CARGO_NAMES[c]}</label>
                <input
                  id={`cargo-${c}`}
                  type="range"
                  min={0}
                  max={Math.max(0.1, total[c])}
                  step="any"
                  value={onSled[c]}
                  disabled={total[c] < 0.1}
                  aria-valuetext={`${num(onSled[c])} kg na saniach`}
                  onKeyDown={(event) => {
                    // Pri step="any" by šípka posúvala o neurčitý kúsok.
                    const change = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[
                      event.key
                    ];
                    if (!change) return;
                    event.preventDefault();
                    const value = Math.max(0, Math.min(total[c], onSled[c] + change));
                    setDraft({ ...onSled, [c]: value });
                  }}
                  onChange={(event) => setDraft({ ...onSled, [c]: Number(event.target.value) })}
                />
              </th>
              <td>
                {num(onSled[c])} kg
                {c in use && use[c as 'food'] > 0 && (
                  <small>{days(Math.floor(onSled[c] / use[c as 'food']))}</small>
                )}
              </td>
              <td>{num(total[c] - onSled[c])} kg</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={weight > capacity + 0.01 ? 'risk' : ''}>
        Na saniach {num(weight)} z {num(capacity)} kg, tempo{' '}
        {num(loadFactor(state, gameData, weight) * 100)} % bežného.
      </p>
      <div className="actions">
        <button type="button" onClick={() => setDraft(balanced(state, total))}>
          Naplniť sane rovnomerne
        </button>
        {suggestion && (
          <button type="button" onClick={() => setDraft(suggestion)}>
            Nechať si len na cestu domov
          </button>
        )}
        <button
          type="button"
          className="primary"
          disabled={!changed || weight > capacity + 0.01}
          onClick={confirm}
        >
          Preložiť náklad
        </button>
      </div>
    </section>
  );
}

export function CargoPanel({ state }: { state: Readonly<GameState> }) {
  const { sled } = state;
  const depot = sled.leg ? undefined : depotAt(state, sled.tile);
  const home = atBase(state);
  const { materials } = gameData.balance.depot;
  return (
    <>
      {home && <Transfer key="base" state={state} place="base" store={state.base.store} />}
      {depot && <Transfer key={depot.id} state={state} place={depot.id} store={depot.store} />}
      {!home && !depot && (
        <section className="card">
          <h3>Na saniach</h3>
          <table className="cargo">
            <tbody>
              {CARGO.map((c) => (
                <tr key={c}>
                  <th scope="row">{CARGO_NAMES[c]}</th>
                  <td>{num(sled.store[c], 1)} kg</td>
                </tr>
              ))}
              <tr>
                <th scope="row">Voda</th>
                <td>{num(sled.water)} l</td>
              </tr>
            </tbody>
          </table>
          <button
            type="button"
            disabled={sled.leg !== null || sled.store.materials < materials}
            onClick={() => execute({ type: 'BUILD_DEPOT' })}
          >
            Postaviť tu sklad
          </button>
          <p>
            {sled.leg
              ? 'Sklad sa dá postaviť až na bode trasy. V pláne zvoľ zastavenie na najbližšom bode.'
              : `Stojí ${materials} kg materiálu a hodinu a pol práce.`}
          </p>
        </section>
      )}
      <section className="card">
        <h3>Výstroj a záprah</h3>
        {EQUIPMENT.map((e) => (
          <div key={e} className="gauge">
            <span>{EQUIPMENT_NAMES[e]}</span>
            <meter min={0} max={100} low={35} high={70} optimum={100} value={state.equipment[e]} />
            <b>{num(state.equipment[e])}</b>
          </div>
        ))}
        {sled.dogs > 0 ? (
          <div className="gauge">
            <span>Psy ({sled.dogs})</span>
            <meter min={0} max={100} low={35} high={60} optimum={100} value={sled.dogCondition} />
            <b>{num(sled.dogCondition)}</b>
          </div>
        ) : (
          <p>Výprava nemá psy, sane ťahajú ľudia.</p>
        )}
      </section>
    </>
  );
}
