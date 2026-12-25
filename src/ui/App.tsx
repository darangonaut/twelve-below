import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BUILDABLE,
  SITES as PLACES,
  SPECS,
  STEP,
  type BuildingType,
  type SiteId,
} from '@/game/data';
import {
  buildingAt,
  canRemove,
  crew,
  newStation,
  place,
  placeProblem,
  power,
  remove,
  send,
  solved,
  storm,
  tick,
  type Station,
} from '@/game/station';
import { World, thumbnails } from '@/world/World';
import { load, save } from './save';
import { BUILDINGS, ENDING, PLACE_PROBLEMS, SITES, task } from './texts';

const SPEEDS = [
  { value: 0, label: 'Pauza', icon: 'M7 5h4v14H7zM13 5h4v14h-4z' },
  { value: 1, label: 'Normálna rýchlosť', icon: 'M8 5l11 7l-11 7z' },
  { value: 4, label: 'Štvornásobná rýchlosť', icon: 'M3 5l9 7l-9 7zM12 5l9 7l-9 7z' },
];

function Story({
  title,
  text,
  action,
  onClose,
}: {
  title: string;
  text: string;
  action: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose}>
      <h2>{title}</h2>
      <p>{text}</p>
      <button type="button" className="main" onClick={() => ref.current?.close()}>
        {action}
      </button>
    </dialog>
  );
}

function Stat({
  label,
  value,
  bad,
  children,
}: {
  label: string;
  value: string;
  bad?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={bad ? 'stat bad' : 'stat'}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {children}
      </svg>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

const loadOnce = { station: null as Station | null };
const first = () => (loadOnce.station ??= load() ?? newStation());

export function App() {
  const station = useRef<Station>(first());
  const world = useRef<World | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const speed = useRef(1);
  const tool = useRef<BuildingType | null>(null);
  const [, redraw] = useState(0);
  const [images, setImages] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Koľko záznamov denníka už hráč čítal; pri načítaní hry sa staré znovu neukazujú.
  const [read, setRead] = useState(() => first().diary.length);
  const [endingSeen, setEndingSeen] = useState(() => solved(first()));
  const [open, setOpen] = useState<SiteId | null>(null);
  const refresh = useCallback(() => redraw((n) => n + 1), []);
  const reading = useRef(false);

  const choose = useCallback(
    (type: BuildingType | null) => {
      tool.current = type;
      world.current?.setGhost(type);
      setSelected(null);
      refresh();
    },
    [refresh],
  );

  useEffect(() => {
    let rest = 0;
    let shown = 0;
    const one = new World({
      canvas: canvas.current!,
      station: () => station.current,
      onFrame: (seconds) => {
        // Kým hráč číta, čas stojí.
        rest += reading.current ? 0 : seconds * speed.current;
        for (; rest >= STEP; rest -= STEP) tick(station.current);
        shown += seconds;
        if (shown > 0.15) {
          shown = 0;
          refresh();
        }
      },
      onTile: (x, z) => {
        const s = station.current;
        const type = tool.current;
        if (!type) {
          setSelected(buildingAt(s, x, z)?.id ?? null);
          return;
        }
        const problem = placeProblem(s, type, x, z);
        if (problem) {
          setMessage(PLACE_PROBLEMS[problem]);
          return;
        }
        place(s, type, x, z);
        choose(null);
      },
    });
    world.current = one;
    // Obrázky budov vykreslí grafická karta, preto až po pripojení stránky.
    const timer = window.setTimeout(() => setImages(thumbnails(BUILDABLE)));
    const store = () => save(station.current);
    const saving = window.setInterval(store, 4000);
    window.addEventListener('pagehide', store);
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') choose(null);
      if (event.key === ' ' && event.target === document.body) {
        event.preventDefault();
        speed.current = speed.current ? 0 : 1;
        refresh();
      }
    };
    window.addEventListener('keydown', keys);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(saving);
      window.removeEventListener('pagehide', store);
      window.removeEventListener('keydown', keys);
      one.dispose();
      world.current = null;
    };
  }, [choose, refresh]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [message]);

  const s = station.current;

  const [active, pace] = [tool.current, speed.current];
  const energy = power(s);
  const people = crew(s);
  const now = task(s);
  const building = s.buildings.find((b) => b.id === selected);
  const story = open ?? s.diary[read] ?? null;
  const ending = !story && solved(s) && !endingSeen;
  useEffect(() => {
    reading.current = story !== null || ending;
  }, [story, ending]);

  const marker = (id: SiteId) => (element: HTMLElement | null) => {
    if (element) world.current?.markers.set(id, { element, ...PLACES[id], y: 3.4 });
    else world.current?.markers.delete(id);
  };
  const visit = (id: SiteId) => {
    if (id === 'anomaly') setOpen('anomaly');
    else if (!send(s, id)) setMessage('Všetky vozidlá sú na ceste. Pomohla by garáž.');
    refresh();
  };
  const restart = () => {
    loadOnce.station = station.current = newStation();
    save(station.current);
    setRead(0);
    setEndingSeen(false);
    choose(null);
  };

  return (
    <div className="game">
      <canvas ref={canvas} aria-label="Mapa stanice. Ťahaním ju posúvaš, kolieskom približuješ." />
      <div className={storm(s) ? 'blizzard on' : 'blizzard'} aria-hidden="true" />

      {(Object.keys(PLACES) as SiteId[])
        .filter((id) => s.sites[id] === 'found' && !(id === 'anomaly' && solved(s)))
        .map((id) => (
          <button
            key={id}
            type="button"
            className={`marker ${id}`}
            ref={marker(id)}
            onClick={() => visit(id)}
          >
            {SITES[id].signal}
            <small>{id === 'anomaly' ? 'čo o nej vieme' : 'poslať vozidlo'}</small>
          </button>
        ))}

      <header>
        <div className="stats">
          <Stat label="Materiál" value={String(Math.floor(s.material))}>
            <path d="M12 2l9 5v10l-9 5l-9-5V7z" fill="#e0b72e" />
            <path d="M3 7l9 5l9-5M12 12v10" stroke="#8a6b0f" strokeWidth="1.6" fill="none" />
          </Stat>
          <Stat
            label="Energia"
            value={`${energy.used}/${energy.made}`}
            bad={energy.used > energy.made}
          >
            <path d="M14 1L4 14h6l-1 9L20 9h-7z" fill="#ffd84a" />
          </Stat>
          <Stat label="Voľní ľudia" value={`${people.free}/${people.total}`}>
            <circle cx="12" cy="7" r="5" fill="#ff8a5c" />
            <path d="M2 23q0-10 10-10t10 10z" fill="#ff8a5c" />
          </Stat>
        </div>
        <div className="speed" role="group" aria-label="Rýchlosť hry">
          {SPEEDS.map(({ value, label, icon }) => (
            <button
              key={value}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={pace === value}
              onClick={() => {
                speed.current = value;
                refresh();
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={icon} fill="currentColor" />
              </svg>
            </button>
          ))}
        </div>
      </header>

      <aside>
        <section className="task" aria-live="polite">
          <h2>{now.title}</h2>
          <p>{now.text}</p>
          {now.progress !== undefined && <progress value={now.progress} aria-label={now.title} />}
        </section>
        {s.diary.length > 0 && (
          <section className="diary">
            <h3>Denník</h3>
            {s.diary.slice(0, read).map((id) => (
              <button key={id} type="button" onClick={() => setOpen(id)}>
                {SITES[id].title}
              </button>
            ))}
          </section>
        )}
      </aside>

      {message && (
        <p className="message" role="alert">
          {message}
        </p>
      )}

      <footer>
        {building && !active ? (
          <div className="detail">
            <div>
              <h2>{BUILDINGS[building.type].name}</h2>
              <p>{BUILDINGS[building.type].text}</p>
            </div>
            {building.type !== 'hq' && building.type !== 'pad' && (
              <button
                type="button"
                disabled={!canRemove(s, building.id)}
                onClick={() => {
                  remove(s, building.id);
                  setSelected(null);
                }}
              >
                Zbúrať
                <small>vráti časť materiálu</small>
              </button>
            )}
            {building.type === 'hq' && (
              <button type="button" onClick={restart}>
                Začať odznova
                <small>táto stanica sa zmaže</small>
              </button>
            )}
            <button type="button" onClick={() => setSelected(null)}>
              Zavrieť
            </button>
          </div>
        ) : (
          <div className="build" role="group" aria-label="Stavanie">
            {BUILDABLE.map((type) => {
              const { cost, staff, power: watts } = SPECS[type];
              const locked = type === 'drill' && s.sites.anomaly === 'hidden';
              return (
                <button
                  key={type}
                  type="button"
                  title={BUILDINGS[type].text}
                  aria-pressed={active === type}
                  disabled={
                    locked || (active !== type && (s.material < cost || people.free < staff))
                  }
                  onClick={() => choose(active === type ? null : type)}
                >
                  {images[type] ? <img src={images[type]} alt="" /> : <span className="blank" />}
                  <b>{BUILDINGS[type].name}</b>
                  <small>
                    {locked ? (
                      'zatiaľ nie je kde'
                    ) : (
                      <>
                        <i className={s.material < cost ? 'lack' : ''}>{cost} mat.</i>{' '}
                        <i>
                          {watts > 0 ? '+' : '−'}
                          {Math.abs(watts)} en.
                        </i>{' '}
                        {staff > 0 && (
                          <i className={people.free < staff ? 'lack' : ''}>{staff} ľud.</i>
                        )}
                      </>
                    )}
                  </small>
                </button>
              );
            })}
          </div>
        )}
        {active && <p className="hint">{BUILDINGS[active].text} Klikni na mapu, kam má prísť.</p>}
      </footer>

      {story && (
        <Story
          key={story}
          {...SITES[story]}
          action="Zapísať do denníka"
          onClose={() => {
            if (open) setOpen(null);
            else {
              setRead(read + 1);
              if (story === 'anomaly') world.current?.focus(PLACES.anomaly.x, PLACES.anomaly.z);
            }
          }}
        />
      )}
      {ending && (
        <Story
          {...ENDING}
          action="Pozrieť sa zblízka"
          onClose={() => {
            setEndingSeen(true);
            world.current?.focus(PLACES.anomaly.x, PLACES.anomaly.z);
          }}
        />
      )}
    </div>
  );
}
