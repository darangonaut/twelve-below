import { useEffect, useRef, useState } from 'react';
import { act, moveProblem, newGame } from '@/game/game';
import { columnOf, rowOf } from '@/game/map';
import type { Action, HeroId, State } from '@/game/rules';
import { Portrait } from '@/art/People';
import { BigScene } from '@/art/Scene';
import { Board } from './Board';
import { CardDialog, ResultDialog } from './Dialogs';
import { BottomHud, TopHud } from './Hud';
import { load, save } from './save';
import { HEROES, PROBLEMS } from './texts';

/** `?mapa=5` otvorí konkrétnu mapu (kamarátovi, testom). */
function seedFromUrl(): number | null {
  const seed = Number(new URLSearchParams(window.location.search).get('mapa'));
  return Number.isInteger(seed) && seed > 0 ? seed : null;
}
const randomSeed = () => 1 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 99_999);

function Start({
  saved,
  onStart,
  onContinue,
}: {
  saved: boolean;
  onStart: (hero: HeroId) => void;
  onContinue: () => void;
}) {
  const [hero, setHero] = useState<HeroId>('olav');
  return (
    <div className="start">
      <BigScene hero={hero} dusk={0.25} width={1000} />
      <div className="start-body">
        <h1>90° South</h1>
        <p>
          Je rok 1911. Dôjdi so psím záprahom na južný pól a vráť sa domov skôr, než zapadne polárne
          slnko.
        </p>
        <fieldset>
          <legend>Kto povedie výpravu?</legend>
          {(Object.keys(HEROES) as HeroId[]).map((id) => (
            <label key={id}>
              <input type="radio" name="hero" checked={hero === id} onChange={() => setHero(id)} />
              <Portrait hero={id} />
              <b>
                {HEROES[id].name}, {HEROES[id].job}
              </b>
              <span>{HEROES[id].perk}</span>
            </label>
          ))}
        </fieldset>
        <div className="options">
          {saved && (
            <button type="button" onClick={onContinue}>
              Pokračovať v rozohranej
            </button>
          )}
          <button type="button" className="main" onClick={() => onStart(hero)}>
            Vyraziť
          </button>
        </div>
      </div>
    </div>
  );
}

function Game({ initial, onExit }: { initial: State; onExit: () => void }) {
  const [state, setState] = useState(initial);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [camping, setCamping] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => save(state), [state]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const say = (text: string) => {
    window.clearTimeout(timer.current);
    setMessage(text);
    timer.current = window.setTimeout(() => setMessage(null), 3500);
  };
  const run = (action: Action) => {
    const next = act(state, action);
    if (next === state) return;
    setMessage(null);
    setCamping(action.type === 'camp');
    setState(next);
  };
  const goTo = (tile: number) => {
    const problem = moveProblem(state, tile);
    if (problem) return say(PROBLEMS[problem]);
    const x = (t: number) => columnOf(t) + (rowOf(t) % 2) / 2;
    setFacing(x(tile) >= x(state.at) ? 1 : -1);
    run({ type: 'move', to: tile });
  };
  const restart = (seed: number) => {
    setFacing(1);
    setCamping(false);
    setState(newGame(seed, state.hero));
  };

  return (
    <div className={`game ${state.weather}`}>
      <TopHud state={state} />
      <main>
        <Board state={state} facing={facing} camping={camping} onTile={goTo} />
        {state.weather !== 'sun' && <div className="snowfall" aria-hidden="true" />}
        {message && (
          <p className="message" role="alert">
            {message}
          </p>
        )}
        <button type="button" className="exit" onClick={onExit} title="Rozohraná výprava sa uloží">
          Menu
        </button>
      </main>
      <BottomHud state={state} act={run} />
      {state.card && <CardDialog key={`${state.day}-${state.card.type}`} state={state} act={run} />}
      {state.result && (
        <ResultDialog
          state={state}
          onAgain={() => restart(state.seed)}
          onNew={() => restart(randomSeed())}
        />
      )}
    </div>
  );
}

export function App() {
  const [game, setGame] = useState<State | null>(null);
  if (game) return <Game initial={game} onExit={() => setGame(null)} />;
  const saved = load();
  return (
    <Start
      saved={saved !== null}
      onContinue={() => setGame(saved)}
      onStart={(hero) => setGame(newGame(seedFromUrl() ?? randomSeed(), hero))}
    />
  );
}
