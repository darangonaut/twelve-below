import { useMemo, useState } from 'react';
import { gameData } from '@/data';
import { defaultSetup } from '@/data/defaultSetup';
import {
  CARGO,
  ROLES,
  knownWorld,
  normalizeSeed,
  setupCost,
  storeWeight,
  tileDistance,
  validateSetup,
  type Setup,
} from '@/engine';
import { MapView } from './MapView';
import { startExpedition, useUi } from './game';
import { CARGO_NAMES, ROLE_HELP, ROLE_NAMES, SETUP_ERRORS, num } from './texts';

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;
const { balance, candidates } = gameData;
const { prices, max, budget } = balance.setup;
const SITE_NAMES = ['Západná zátoka', 'Stredná zátoka', 'Východná zátoka'];
const STEP = { food: 10, fuel: 5, feed: 10, parts: 5, materials: 5 };
const perDay = { food: 5, fuel: 0.95 };

function Amount(props: {
  id: string;
  label: string;
  note: string;
  value: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const { id, label, note, value, step, onChange } = props;
  return (
    <div className="amount">
      <label htmlFor={id}>
        {label}
        <small>{note}</small>
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        max={props.max}
        step={step}
        value={value}
        onChange={(event) =>
          onChange(Math.max(0, Math.min(props.max, Math.round(Number(event.target.value) || 0))))
        }
      />
    </div>
  );
}

function Choice<T extends string>(props: {
  legend: string;
  name: string;
  value: T;
  options: { value: T; label: string; note: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      {props.options.map((o) => (
        <label key={o.value} className="choice">
          <input
            type="radio"
            name={props.name}
            checked={props.value === o.value}
            onChange={() => props.onChange(o.value)}
          />
          <span>
            <strong>{o.label}</strong>
            <small>{o.note}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

const price = (value: number) => (value === 0 ? 'v cene' : `${value} £`);

export function SetupScreen() {
  const [setup, setSetup] = useState<Setup>(() => ({ ...defaultSetup, seed: randomSeed() }));
  const readOnly = useUi((s) => s.readOnly);
  const notice = useUi((s) => s.notice);
  const { seed, site } = setup;
  const world = useMemo(() => knownWorld(gameData, seed, site), [seed, site]);
  const change = (part: Partial<Setup>) => setSetup((s) => ({ ...s, ...part }));
  const cost = setupCost(gameData, setup);
  const error = validateSetup(gameData, setup);
  const cargoWeight = storeWeight(setup.cargo) - balance.base.materials;
  const loads = Math.ceil(cargoWeight / Math.max(1, setup.sleds * balance.sled.capacity));

  return (
    <div className="setup">
      <div className="setup-map">
        <MapView
          world={world}
          selected={null}
          label="Mapa pred výpravou"
          getScene={() => ({
            world,
            kmPerTile: balance.map.kmPerTile,
            base: world.sites[site]!,
            sites: world.sites,
            selected: null,
            preview: [],
          })}
          onSelect={(tile) => {
            const nearest = world.sites
              .map((s, i) => ({ i, distance: tileDistance(world, s, tile) }))
              .sort((a, b) => a.distance - b.distance)[0]!;
            if (nearest.distance < 4) change({ site: nearest.i });
          }}
        />
      </div>
      <form
        className="setup-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!error) startExpedition(setup);
        }}
      >
        <header>
          <h1>90° South</h1>
          <p>
            Je 1. september 1911 a loď vysadila tvoju päťčlennú výpravu na okraji Antarktídy. Na pól
            je to vyše tisíc kilometrov a treba sa aj vrátiť, kým sa vo februári skončí leto.
          </p>
          <p>
            Sane neunesú zásoby na celú cestu. Najprv zavez sklady smerom na juh, až potom vyraz na
            pól.
          </p>
          {readOnly && (
            <p className="risk">Hra je otvorená v inej karte. V tejto sa automaticky neukladá.</p>
          )}
          {notice && <p className="risk">{notice}</p>}
        </header>

        <Choice
          legend="Miesto pristátia"
          name="site"
          value={String(site)}
          onChange={(value) => change({ site: Number(value) })}
          options={SITE_NAMES.map((label, i) => ({
            value: String(i),
            label,
            note: `${num(tileDistance(world, world.sites[i]!, world.pole) * balance.map.kmPerTile)} km vzdušnou čiarou k pólu`,
          }))}
        />

        <h2>Posádka</h2>
        {ROLES.map((role) => (
          <Choice
            key={role}
            legend={`${ROLE_NAMES[role]}: ${ROLE_HELP[role]}`}
            name={role}
            value={candidates.find((c) => c.role === role && setup.crew.includes(c.id))!.id}
            onChange={(id) =>
              change({
                crew: setup.crew.map((x) =>
                  candidates.find((c) => c.id === x)!.role === role ? id : x,
                ),
              })
            }
            options={candidates
              .filter((c) => c.role === role)
              .map((c) => ({
                value: c.id,
                label: c.name,
                note: `${c.wage} £, odbornosť ${c.skill}, výdrž ${c.stamina}, odolnosť ${c.hardiness}`,
              }))}
          />
        ))}

        <h2>Výstroj</h2>
        <Choice
          legend="Oblečenie"
          name="clothing"
          value={setup.clothing}
          onChange={(clothing) => change({ clothing })}
          options={[
            {
              value: 'wool',
              label: 'Vlna',
              note: `${price(prices.clothing.wool)}, na jar v nej bude zima`,
            },
            {
              value: 'fur',
              label: 'Kožušiny',
              note: `${price(prices.clothing.fur)}, zvládnu aj mráz pod −30 °C`,
            },
          ]}
        />
        <Choice
          legend="Stany"
          name="tents"
          value={setup.tents}
          onChange={(tents) => change({ tents })}
          options={[
            { value: 'standard', label: 'Bežné', note: price(prices.tents.standard) },
            { value: 'storm', label: 'Búrkové', note: `${price(prices.tents.storm)}, teplejšie` },
          ]}
        />
        <Choice
          legend="Prístroje"
          name="navigation"
          value={setup.navigation}
          onChange={(navigation) => change({ navigation })}
          options={[
            { value: 'basic', label: 'Kompas a sextant', note: price(prices.navigation.basic) },
            {
              value: 'full',
              label: 'Úplná sada',
              note: `${price(prices.navigation.full)}, menšie blúdenie v hmle`,
            },
          ]}
        />
        <div className="amounts">
          <Amount
            id="dogs"
            label="Psy"
            note={`${prices.dog} £ za psa, každý zje pol kila krmiva denne`}
            value={setup.dogs}
            max={max.dogs}
            step={1}
            onChange={(dogs) => change({ dogs })}
          />
          <Amount
            id="sleds"
            label="Sane"
            note={`${prices.sled} £, jedny unesú ${balance.sled.capacity} kg`}
            value={setup.sleds}
            max={max.sleds}
            step={1}
            onChange={(sleds) => change({ sleds })}
          />
        </div>

        <h2>Zásoby</h2>
        <div className="amounts">
          {CARGO.map((c) => (
            <Amount
              key={c}
              id={c}
              label={`${CARGO_NAMES[c]} (kg)`}
              note={
                c === 'materials'
                  ? `základňa ${balance.base.materials} kg, každý sklad ${balance.depot.materials} kg`
                  : c === 'parts'
                    ? 'na opravy saní, stanov a oblečenia'
                    : c === 'feed'
                      ? setup.dogs > 0
                        ? `asi na ${num(setup.cargo.feed / (setup.dogs * balance.dogs.feedPerDay))} dní`
                        : 'bez psov netreba'
                      : `asi na ${num(setup.cargo[c] / perDay[c])} dní`
              }
              value={setup.cargo[c]}
              max={max[c]}
              step={STEP[c]}
              onChange={(value) => change({ cargo: { ...setup.cargo, [c]: value } })}
            />
          ))}
        </div>
        <p>
          Celý náklad má {num(cargoWeight)} kg. Na {setup.sleds} saniach by to bolo {num(loads)}{' '}
          {loads === 1 ? 'plné naloženie' : loads < 5 ? 'plné naloženia' : 'plných naložení'}.
        </p>

        <div className="amount">
          <label htmlFor="seed">
            Číslo mapy
            <small>rovnaké číslo dá vždy rovnaký svet aj počasie</small>
          </label>
          <span className="seed">
            <input
              id="seed"
              type="number"
              min={1}
              value={seed}
              onChange={(event) => change({ seed: normalizeSeed(Number(event.target.value)) })}
            />
            <button type="button" onClick={() => change({ seed: randomSeed() })}>
              Iná mapa
            </button>
          </span>
        </div>

        <footer className="setup-foot">
          <div className={cost > budget ? 'risk' : ''}>
            <strong>
              {num(cost)} z {num(budget)} £
            </strong>
            <span>{error ? SETUP_ERRORS[error] : `ostáva ${num(budget - cost)} £`}</span>
          </div>
          <button type="button" onClick={() => useUi.setState({ savesOpen: true })}>
            Uloženia
          </button>
          <button type="submit" className="primary" disabled={error !== null}>
            Vylodiť sa
          </button>
        </footer>
      </form>
    </div>
  );
}
