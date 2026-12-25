import { useCallback, useEffect, useRef, useState } from 'react';
import { decide } from '@/game/cards';
import {
  BUILDABLE,
  SITES as PLACES,
  SPECS,
  STEP,
  type BuildingType,
  isDrop,
  type NoteId,
  STORY,
  SIGNALS,
  type SiteId,
} from '@/game/data';
import {
  buildingAt,
  crew,
  newStation,
  place,
  placeProblem,
  remove,
  repair,
  repairCost,
  send,
  storm,
  tick,
  toggle,
  unlocked,
  type Station,
} from '@/game/station';
import { World, thumbnails } from '@/world/World';
import { CardDialog, Detail, EndDialog, Flight, Forecast, NoteDialog, Stats } from './Panels';
import { load, save } from './save';
import {
  BUILDINGS,
  MARKERS,
  PLACE_PROBLEMS,
  NOTES,
  task,
  threat,
  contact,
  trustText,
} from './texts';

const SPEEDS = [
  { value: 0, label: 'Pauza', icon: 'M7 5h4v14H7zM13 5h4v14h-4z' },
  { value: 1, label: 'Normálna rýchlosť', icon: 'M8 5l11 7l-11 7z' },
  { value: 3, label: 'Trojnásobná rýchlosť', icon: 'M3 5l9 7l-9 7zM12 5l9 7l-9 7z' },
];
/** Od tohto opotrebenia svieti pri budove značka. */
const WORN = 0.6;

/** Všetky zápisky: signály, anomália a nálezy z vrtu. */
const CLUES = SIGNALS.length + 1 + STORY.length;

const fresh = () => newStation(crypto.getRandomValues(new Uint32Array(1))[0]!);
const loadOnce = { station: null as Station | null };
const first = () => (loadOnce.station ??= load() ?? fresh());

export function App() {
  const station = useRef<Station>(first());
  const world = useRef<World | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const speed = useRef(1);
  const tool = useRef<BuildingType | null>(null);
  const reading = useRef(false);
  const [, redraw] = useState(0);
  const [images, setImages] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState<NoteId | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [ended, setEnded] = useState(false);
  const refresh = useCallback(() => redraw((n) => n + 1), []);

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
  useEffect(() => {
    reading.current = note !== null;
  }, [note]);

  const s = station.current;
  const [active, pace] = [tool.current, speed.current];
  const people = crew(s);
  const danger = threat(s);
  const now = task(s);
  const building = s.buildings.find((b) => b.id === selected);
  const card = s.cards[0];
  const finale = card === 'final';
  useEffect(() => {
    if (!finale) return;
    // Najprv nech hráč vidí, čo sa vynorilo; otázka príde až potom.
    world.current?.focus(PLACES.anomaly.x, PLACES.anomaly.z);
    const timer = window.setTimeout(() => setRevealed(true), 5000);
    return () => window.clearTimeout(timer);
  }, [finale]);
  const rescued = s.over === 'home';
  useEffect(() => {
    if (!rescued) return;
    // Najprv nech vidno, kto vyšiel von.
    const timer = window.setTimeout(() => setEnded(true), 6500);
    return () => window.clearTimeout(timer);
  }, [rescued]);

  const marker =
    (key: string, x: number, z: number, y = 3.4, pinned = true) =>
    (element: HTMLElement | null) => {
      if (element) world.current?.markers.set(key, { element, x, z, y, pinned });
      else world.current?.markers.delete(key);
    };
  const visit = (id: SiteId) => {
    if (id === 'anomaly') setNote('anomaly');
    else if (!send(s, id)) setMessage('Všetky vozidlá sú na ceste. Pomohla by garáž.');
    refresh();
  };
  const fix = (id: number) => {
    if (!repair(s, id)) setMessage('Na opravu chýba materiál.');
    refresh();
  };
  const restart = () => {
    loadOnce.station = station.current = fresh();
    save(station.current);
    speed.current = 1;
    setRevealed(false);
    setEnded(false);
    world.current?.focus(23, 23.5);
    choose(null);
  };

  return (
    <div className="game">
      <canvas ref={canvas} aria-label="Mapa stanice. Ťahaním ju posúvaš, kolieskom približuješ." />
      <div className={storm(s) ? 'blizzard on' : 'blizzard'} aria-hidden="true" />
      <div className={s.warmth < 50 ? 'frost on' : 'frost'} aria-hidden="true" />

      {s.buildings
        .filter((b) => b.wear >= WORN)
        .map((b) => {
          const { w, d } = SPECS[b.type];
          return (
            <button
              key={b.id}
              type="button"
              className={b.wear >= 1 ? 'marker repair broken' : 'marker repair'}
              ref={marker(`repair-${b.id}`, b.x + w / 2, b.z + d / 2, 3, false)}
              onClick={() => fix(b.id)}
              aria-label={`Opraviť: ${BUILDINGS[b.type].name}, ${repairCost(b)} materiálu`}
            >
              {b.wear >= 1 ? 'Pokazené' : 'Opraviť'}
              <small>{repairCost(b)} mat.</small>
            </button>
          );
        })}
      {(Object.keys(PLACES) as SiteId[])
        .filter(
          (id) =>
            s.sites[id] === 'found' &&
            !(id === 'anomaly' && s.buildings.some((b) => b.type === 'drill')),
        )
        .map((id) => (
          <button
            key={id}
            type="button"
            className={isDrop(id) ? 'marker drop' : `marker ${id}`}
            ref={marker(id, PLACES[id].x, PLACES[id].z)}
            onClick={() => visit(id)}
          >
            {MARKERS[id]}
            <small>
              {id === 'anomaly'
                ? 'čo o nej vieme'
                : isDrop(id)
                  ? `+${PLACES[id].material + PLACES[id].fuel}, poslať vozidlo`
                  : 'poslať vozidlo'}
            </small>
          </button>
        ))}

      <header>
        <Stats s={s} />
        <div className="time">
          <Forecast s={s} />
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
        </div>
      </header>

      <aside>
        {danger && (
          <section className="task urgent" role="status">
            <h2>{danger.title}</h2>
            <p>{danger.text}</p>
          </section>
        )}
        <section className={danger ? 'task second' : 'task'}>
          {now.step && <small>{now.step}</small>}
          <h2>{now.title}</h2>
          <p>{now.text}</p>
          {now.progress !== undefined && <progress value={now.progress} aria-label={now.title} />}
        </section>
        <Flight
          s={s}
          onChange={(cargo) => {
            s.cargo = cargo;
            refresh();
          }}
        />
        {s.diary.length > 0 && (
          <section className="diary">
            <h3>
              Pátranie: {s.diary.length} z {CLUES} stôp
              {contact(s) && <small>{trustText(s)}</small>}
            </h3>
            {s.diary
              .filter((id) => !s.cards.includes(id))
              .reverse()
              .map((id) => (
                <button key={id} type="button" onClick={() => setNote(id)}>
                  {NOTES[id].title}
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
          <Detail
            s={s}
            building={building}
            onRepair={() => fix(building.id)}
            onToggle={() => {
              toggle(s, building.id);
              refresh();
            }}
            onRemove={() => {
              remove(s, building.id);
              setSelected(null);
            }}
            onDrilling={(mode) => {
              s.drilling = mode;
              refresh();
            }}
            onRestart={restart}
            onClose={() => setSelected(null)}
          />
        ) : (
          <div className="build" role="group" aria-label="Stavanie">
            {BUILDABLE.map((type) => {
              const { cost, staff, power: watts } = SPECS[type];
              const locked = !unlocked(s, type);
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
                      'zatiaľ netreba'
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

      {card && !note && (!finale || revealed) && (
        <CardDialog
          key={`${card}-${s.cards.length}`}
          s={s}
          id={card}
          onChoose={(index) => {
            decide(s, index);
            if (card === 'anomaly' || card === 'plan')
              world.current?.focus(PLACES.anomaly.x, PLACES.anomaly.z);
            refresh();
          }}
        />
      )}
      {note && (
        <NoteDialog
          title={NOTES[note].title}
          text={NOTES[note].text}
          onClose={() => setNote(null)}
        />
      )}
      {s.over && (s.over !== 'home' || ended) && <EndDialog s={s} onRestart={restart} />}
    </div>
  );
}
