import { useEffect, useRef, useState, type ReactNode } from 'react';
import { eventOptions, storeWeight, type EventOption, type GameState } from '@/engine';
import { SLOTS, type SaveInfo, type SlotId } from '@/persistence/saves';
import { execute, leaveExpedition, loadFrom, saveTo, saves, setSpeed, useUi } from './game';
import { EVENTS, OPTIONS, OUTCOMES, dateOf, days, logText, memberName, num } from './texts';

function Modal({
  children,
  label,
  onClose,
}: {
  children: ReactNode;
  label: string;
  onClose?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        // Kritická udalosť sa nedá zavrieť bez rozhodnutia.
        event.preventDefault();
        onClose?.();
      }}
      onKeyDown={(event) => {
        // Chrome pri druhom Escape zavrie dialóg aj napriek preventDefault v `cancel`.
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose?.();
        }
      }}
    >
      {children}
    </dialog>
  );
}

/** Odhad následkov: istoty bez „asi“, šance percentami. */
function consequences(option: EventOption, cargoKg: number): string {
  const parts: string[] = [];
  if (option.chance !== undefined) parts.push(`šanca na úspech asi ${num(option.chance * 100)} %`);
  if (option.hours) parts.push(`zdržanie ${option.hours} h`);
  if (option.losesCargo) parts.push(`strata ${num(cargoKg)} kg nákladu`);
  if (option.parts) parts.push(`spotrebuje ${option.parts} kg dielov`);
  if (option.fuel) parts.push(`spotrebuje ${num(option.fuel, 1)} kg paliva`);
  if (option.health)
    parts.push(`zdravie ${option.health > 0 ? '+' : '−'}${Math.abs(option.health)}`);
  if (option.morale) parts.push(`morálka −${Math.abs(option.morale)}`);
  if (option.dogs) parts.push(`o ${Math.abs(option.dogs)} psov menej`);
  return parts.join(', ');
}

const NOTES: Partial<Record<string, string>> = {
  'blizzard:shelter': 'čaká sa, kým vánica neustúpi',
  'blizzard:push_on': 'pomalý pochod, väčšie riziko omrzlín a strát',
  'crevasse:rescue': 'pri neúspechu sa stratí náklad a človek sa zraní',
  'lost_supplies:search': 'pri neúspechu je náklad preč',
  'sled_broken:push_on': 'sane ostanú pomalé a ďalej sa ničia',
  'dogs_exhausted:push_on': 'psy môžu začať hynúť',
};

export function EventDialog({ state }: { state: Readonly<GameState> }) {
  const { pending } = state;
  if (!pending) return null;
  const text = EVENTS[pending.id];
  const cargoKg = pending.cargo ? storeWeight(pending.cargo) : 0;
  const noWay = pending.id === 'route_blocked' && pending.amount === undefined;
  return (
    <Modal key={`${pending.id}-${state.tick}`} label={text.title}>
      <h2>{text.title}</h2>
      <p>{text.text(pending.memberId ? memberName(pending.memberId) : '')}</p>
      {cargoKg > 0 && <p>V hre je {num(cargoKg)} kg nákladu.</p>}
      {noWay && <p>K cieľu trasy nevedie žiadna známa cesta.</p>}
      {pending.id === 'route_blocked' && !noWay && (
        <p>Obchádzka je dlhšia asi o {num(pending.amount!)} km.</p>
      )}
      <div className="options">
        {eventOptions(state).map((option) => {
          const note = [consequences(option, cargoKg), NOTES[`${pending.id}:${option.id}`]]
            .filter(Boolean)
            .join('; ');
          return (
            <button
              key={option.id}
              type="button"
              disabled={!option.enabled}
              onClick={() => execute({ type: 'RESOLVE_EVENT', option: option.id })}
            >
              <strong>{OPTIONS[option.id]}</strong>
              {note && <span>{note}</span>}
              {!option.enabled && (
                <span>
                  {option.id === 'rest_dogs' ? 'bez krmiva nepomôže' : 'teraz nedostupné'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

export function ResultDialog({ state }: { state: Readonly<GameState> }) {
  const savesOpen = useUi((s) => s.savesOpen);
  if (!state.result || savesOpen) return null;
  const { title, text } = OUTCOMES[state.result.outcome];
  const chronicle = state.log.filter(
    (e) => e.kind === 'milestone' || e.kind === 'decision' || e.key === 'member_died',
  );
  return (
    <Modal label={title}>
      <h2>{title}</h2>
      <p>{text}</p>
      <dl className="estimate">
        <div>
          <dt>Trvanie</dt>
          <dd>{days(Math.ceil(state.tick / 144))}</dd>
        </div>
        <div>
          <dt>Prejdené</dt>
          <dd>{num(state.stats.km)} km</dd>
        </div>
        <div>
          <dt>Pól</dt>
          <dd>
            {state.stats.poleTick === null ? 'nedosiahnutý' : dateOf(state.stats.poleTick).day}
          </dd>
        </div>
        <div>
          <dt>Zvyšné zásoby na saniach</dt>
          <dd>
            jedlo {num(state.sled.store.food)}, palivo {num(state.sled.store.fuel)}, krmivo{' '}
            {num(state.sled.store.feed)} kg
          </dd>
        </div>
        {state.crew.map((m) => (
          <div key={m.id}>
            <dt>{memberName(m.id)}</dt>
            <dd className={m.alive ? '' : 'risk'}>
              {m.alive ? `zdravie ${num(m.health)}, morálka ${num(m.morale)}` : 'zahynul'}
            </dd>
          </div>
        ))}
      </dl>
      <h3>Kronika</h3>
      <ol className="chronicle" tabIndex={0} aria-label="Kronika">
        {chronicle.map((entry, i) => (
          <li key={i} className={entry.kind}>
            <time>{dateOf(entry.tick).short}</time>
            <span>{logText(entry)}</span>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" className="primary" onClick={leaveExpedition}>
          Pripraviť novú výpravu
        </button>
        <button type="button" onClick={() => useUi.setState({ savesOpen: true })}>
          Uloženia
        </button>
      </div>
    </Modal>
  );
}

const slotName = (id: SlotId) => (id === 'auto' ? 'Automatické' : `Pozícia ${id.slice(-1)}`);

export function SavesDialog({ playing }: { playing: boolean }) {
  const [list, setList] = useState<SaveInfo[]>([]);
  const close = () => useUi.setState({ savesOpen: false });
  const reload = () => void saves.list().then(setList);
  useEffect(() => {
    setSpeed(0);
    void saves.list().then(setList);
  }, []);
  return (
    <Modal label="Uloženia" onClose={close}>
      <h2>Uloženia</h2>
      <p>Hra sa ukladá sama každý herný deň a po každej udalosti. Sem sa dá odložiť kópia.</p>
      <ul className="saves">
        {SLOTS.map((id) => {
          const info = list.find((s) => s.id === id);
          return (
            <li key={id}>
              <div>
                <strong>{slotName(id)}</strong>
                <span>
                  {info
                    ? `${dateOf(info.tick).day}, živých ${info.alive}${info.poleReached ? ', pól dosiahnutý' : ''}`
                    : 'prázdne'}
                </span>
              </div>
              {playing && id !== 'auto' && (
                <button
                  type="button"
                  aria-label={`Uložiť do: ${slotName(id)}`}
                  onClick={() => {
                    if (!info || window.confirm(`Prepísať uloženie ${slotName(id)}?`))
                      void saveTo(id).then(reload);
                  }}
                >
                  Uložiť
                </button>
              )}
              <button
                type="button"
                disabled={!info}
                aria-label={`Načítať: ${slotName(id)}`}
                onClick={() => {
                  if (!playing || window.confirm('Načítať? Aktuálny postup sa nahradí.'))
                    void loadFrom(id);
                }}
              >
                Načítať
              </button>
            </li>
          );
        })}
      </ul>
      <div className="actions">
        <button type="button" className="primary" onClick={close}>
          Zavrieť
        </button>
        {playing && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Opustiť túto výpravu a začať novú? Uložené pozície ostanú.'))
                leaveExpedition();
            }}
          >
            Nová výprava
          </button>
        )}
      </div>
    </Modal>
  );
}
