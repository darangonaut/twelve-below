import { useEffect, useState } from 'react';
import { gameData } from '@/data';
import { estimateRoute } from '@/engine';
import { CargoPanel } from './CargoPanel';
import { CrewPanel } from './CrewPanel';
import { EventDialog, ResultDialog, SavesDialog } from './Dialogs';
import { LogPanel } from './LogPanel';
import { MapView } from './MapView';
import { PlanPanel } from './PlanPanel';
import { Reserve } from './Reserve';
import { SetupScreen } from './SetupScreen';
import { TopBar } from './TopBar';
import { game, goTo, setSpeed, startSkip, togglePause, useGame, useUi } from './game';

const TABS = { plan: 'Plán', cargo: 'Náklad', crew: 'Posádka' } as const;
type Tab = keyof typeof TABS;

function useShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]'))
        return;
      if (target.closest('input, select, textarea')) return;
      if (event.key === ' ' && !target.closest('button')) togglePause();
      else if (event.key === '1') setSpeed(1);
      else if (event.key === '2') setSpeed(2);
      else if (event.key === '3') setSpeed(4);
      else if (event.key.toLowerCase() === 'd') startSkip('day');
      else if (event.key.toLowerCase() === 'u') startSkip('event');
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function Expedition() {
  useShortcuts();
  const state = useGame();
  const { selected, notice, savesOpen, readOnly } = useUi();
  const [tab, setTab] = useState<Tab>('plan');
  const preview = selected === null ? null : estimateRoute(state, gameData, [selected]);

  return (
    <div className="game">
      <TopBar />
      <main>
        <MapView
          world={state.world}
          label="Mapa výpravy. Šípkami vyberieš miesto, Enter tam výpravu pošle, plus a mínus menia priblíženie."
          selected={selected}
          onSelect={(tile) => {
            useUi.setState({ selected: tile });
            setTab('plan');
          }}
          onConfirm={goTo}
          focus={() => game().sled.tile}
          getScene={() => ({
            world: state.world,
            kmPerTile: gameData.balance.map.kmPerTile,
            base: state.base.tile,
            state,
            selected,
            preview: preview?.path ?? [],
          })}
        />
        <LogPanel state={state} />
      </main>
      <aside>
        {!state.result && <Reserve state={state} />}
        {notice && (
          <p className="notice" role="alert">
            {notice}
          </p>
        )}
        {readOnly && <p className="notice">Hra je otvorená v inej karte, táto sa neukladá.</p>}
        <div className="tabs" role="tablist" aria-label="Panely">
          {(Object.keys(TABS) as Tab[]).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls="panel"
              onClick={() => setTab(id)}
            >
              {TABS[id]}
            </button>
          ))}
        </div>
        <div className="panel" role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
          {tab === 'plan' && <PlanPanel state={state} />}
          {tab === 'cargo' && <CargoPanel state={state} />}
          {tab === 'crew' && <CrewPanel state={state} />}
        </div>
      </aside>
      <EventDialog state={state} />
      <ResultDialog state={state} />
      {savesOpen && <SavesDialog playing />}
    </div>
  );
}

export function App() {
  const { playing, savesOpen } = useUi();
  if (playing) return <Expedition />;
  return (
    <>
      <SetupScreen />
      {savesOpen && <SavesDialog playing={false} />}
    </>
  );
}
