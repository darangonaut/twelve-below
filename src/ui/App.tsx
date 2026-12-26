import { useCallback, useEffect, useRef, useState } from 'react';
import { decide, openOffer } from '@/game/cards';
import {
  BUILDABLE,
  SITES as PLACES,
  SPECS,
  STEP,
  type BuildingType,
  isDrop,
  type NoteId,
  type SiteId,
  RULES,
} from '@/game/data';
import {
  buildingAt,
  drillStop,
  offerShift,
  offerHands,
  startHands,
  startShift,
  openDoor,
  repairAll,
  hasStaff,
  worn,
  ready,
  improve,
  newStation,
  place,
  placeProblem,
  type PlaceProblem,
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
import { World } from '@/world/World';
import { thumbnails } from '@/world/snapshot';
import { picture } from '@/world/pictures';
import { Diary } from './Diary';
import { CardDialog, Detail, EndDialog, Flight, Forecast, Modes, Stats } from './Panels';
import { load, save } from './save';
import { Start } from './Start';
import { TrekSetup, TrekView } from './Trek';
import {
  TREK,
  closeTrek,
  nextPair,
  thawing,
  startTrek,
  step,
  trekProblem,
  walkHome,
} from '@/game/trek';
import {
  BUILDINGS,
  MARKERS,
  clock,
  PLACE_PROBLEMS,
  NOTES_TOTAL,
  task,
  threat,
  contact,
  trustNow,
  doubt,
  CARDS,
  say,
  type Task,
} from './texts';
import { t } from './lang';

const SPEEDS = [
  { value: 0, label: t`Pauza`, icon: 'M7 5h4v14H7zM13 5h4v14h-4z' },
  { value: 1, label: t`Normálna rýchlosť`, icon: 'M8 5l11 7l-11 7z' },
  { value: 3, label: t`Trojnásobná rýchlosť`, icon: 'M3 5l9 7l-9 7zM12 5l9 7l-9 7z' },
];

/** Rozohraná a neskončená hra z minula. */
const unfinished = () => {
  const s = load();
  return s !== null && s.over === null;
};

/** Na telefóne sa lišta posúva a karta z úlohy by mohla ostať mimo obrazovky. */
const reveal = (card: HTMLElement | null) =>
  card?.scrollIntoView({ block: 'nearest', inline: 'center' });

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
  /** Na telefóne je panel zbalený do riadka a rozbalí sa ťuknutím. */
  const [open, setOpen] = useState<'task' | 'flight' | null>(null);
  const [planning, setPlanning] = useState(false);
  const [blocked, setBlocked] = useState<PlaceProblem | null>(null);
  const [, redraw] = useState(0);
  const [images, setImages] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState<NoteId | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [start, setStart] = useState(true);
  const [saved, setSaved] = useState(unfinished);
  const paused = useRef(true);
  const refresh = useCallback(() => redraw((n) => n + 1), []);

  const choose = useCallback(
    (type: BuildingType | null) => {
      tool.current = type;
      world.current?.setGhost(type);
      if (type === 'drill' || type === 'melter')
        world.current?.focus(PLACES.anomaly.x, PLACES.anomaly.z);
      setSelected(null);
      setOpen(null);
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
        rest += reading.current || paused.current ? 0 : seconds * speed.current;
        const { offer } = station.current;
        for (; rest >= STEP; rest -= STEP) {
          // Ponuka čaká podľa skutočných sekúnd, pri zrýchlení by sa nedala stihnúť.
          if (offer) offer.until += STEP * (1 - 1 / speed.current);
          tick(station.current);
        }
        if (offer && !station.current.offer) setMessage(t`Ponuka vypršala, nič sa nestalo.`);
        shown += seconds;
        if (shown > 0.15) {
          shown = 0;
          refresh();
        }
      },
      onRoom: (id) => {
        step(station.current, id);
        refresh();
      },
      onGhost: setBlocked,
      onBuilding: (id) => {
        if (!paused.current) setSelected(id);
      },
      onTile: (x, z) => {
        const s = station.current;
        const type = tool.current;
        if (paused.current) return;
        if (!type) {
          setSelected(buildingAt(s, x, z)?.id ?? null);
          return;
        }
        const problem = placeProblem(s, type, x, z);
        // Dôvod svieti aj pri spodnej lište, no tam si ho ľudia nevšimnú.
        if (problem) return setMessage(PLACE_PROBLEMS[problem]);
        place(s, type, x, z);
        choose(null);
      },
    });
    world.current = one;
    // Obrázky budov vykreslí grafická karta, preto až po pripojení stránky.
    const timer = window.setTimeout(() => setImages(thumbnails(BUILDABLE)));
    // Kým sa hra nezačala, niet čo ukladať a úvod nemá ponúkať pokračovanie.
    const store = () => station.current.time > 0 && save(station.current);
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
    reading.current = note !== null || planning;
  }, [note, planning]);

  const s = station.current;
  const [active, pace] = [tool.current, speed.current];
  // Keď sa zatvárajú dvere, nič nesmie prekryť ich odpočet.
  const danger = s.doorUntil === null ? threat(s) : null;
  const now = task(s);
  const building = s.buildings.find((b) => b.id === selected);
  /** Kým hráč nič nevylepšil, treba mu povedať, že sa to dá. */
  const card = s.cards[0];
  const tip =
    !building &&
    !active &&
    s.material >= 25 &&
    !card &&
    s.time < 150 &&
    s.buildings.length > 5 &&
    s.buildings.every((b) => b.upgrades.length === 0);
  const pages = s.diary.filter((id) => !s.cards.includes(id));
  const finale = card === 'final';
  useEffect(() => {
    // Panel budovy by ostal visieť pod kartou.
    if (card) setSelected(null);
  }, [card]);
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
    else if (!send(s, id)) setMessage(t`Všetky vozidlá sú na ceste. Pomohla by garáž.`);
    refresh();
  };
  const fix = (id: number) => {
    if (!repair(s, id)) setMessage(t`Na opravu chýba materiál.`);
    refresh();
  };
  const enter = () => {
    paused.current = false;
    setStart(false);
  };
  const menu = () => {
    choose(null);
    save(s);
    paused.current = true;
    setSaved(s.over === null);
    setStart(true);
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

  const more = (
    <button
      type="button"
      className="more"
      aria-expanded={open === 'task'}
      aria-label={open === 'task' ? t`Zbaliť úlohu` : t`Podrobnosti k úlohe`}
      onClick={() => setOpen(open === 'task' ? null : 'task')}
    >
      {open === 'task' ? t`Menej` : t`Viac`}
    </button>
  );
  const show = ({ building: b }: Task) =>
    b && (
      <button
        type="button"
        className="show"
        onClick={() => {
          world.current?.focus(b.x + SPECS[b.type].w / 2, b.z + SPECS[b.type].d / 2);
          choose(null);
          setSelected(b.id);
          setOpen(null);
        }}
      >
        {t`Ukázať budovu`}
      </button>
    );
  const repairs = worn(s);
  const waiting = !!s && s.doorUntil !== null && s.doorUntil > s.time;
  const canAir = !!s && s.choices.cold !== undefined && s.drilled < 1;
  const quick =
    !building &&
    !active &&
    !s.over &&
    (waiting || s.offer !== null || repairs.length > 1 || offerShift(s) || offerHands(s) || canAir);
  const bill = repairs.reduce((sum, b) => sum + repairCost(s, b), 0);

  return (
    <div className="game">
      <canvas
        ref={canvas}
        aria-label={t`Mapa stanice. Ťahaním ju posúvaš, kolieskom približuješ.`}
      />
      {!s.trek && <div className={storm(s) ? 'blizzard on' : 'blizzard'} aria-hidden="true" />}
      {!s.trek && <div className={s.warmth < 50 ? 'frost on' : 'frost'} aria-hidden="true" />}

      {start ? (
        <Start
          images={images}
          saved={saved}
          onContinue={enter}
          onNew={() => {
            restart();
            enter();
          }}
        />
      ) : s.trek ? (
        <TrekView
          s={s}
          world={world.current}
          onStep={(id) => {
            step(s, id);
            save(s);
            refresh();
          }}
          onHome={() => {
            walkHome(s);
            save(s);
            refresh();
          }}
          onClose={() => {
            closeTrek(s);
            refresh();
          }}
        />
      ) : (
        <>
          {worn(s).map((b) => {
            const { w, d } = SPECS[b.type];
            return (
              <button
                key={b.id}
                type="button"
                className={`marker repair${b.wear >= 1 ? ' broken' : ''}${repairs.length > 1 ? ' many' : ''}`}
                // Pokazenú budovu treba vidieť aj mimo obrazu.
                ref={marker(`repair-${b.id}`, b.x + w / 2, b.z + d / 2, 3, b.wear >= 1)}
                onClick={() => fix(b.id)}
                aria-label={t`Opraviť: ${BUILDINGS[b.type].name}, ${repairCost(s, b)} materiálu`}
              >
                {b.wear >= 1 ? t`Pokazené: ${BUILDINGS[b.type].name}` : t`Opraviť`}
                <small>{t`${repairCost(s, b)} mat.`}</small>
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
                    ? t`čo o nej vieme`
                    : isDrop(id)
                      ? t`+${PLACES[id].material + PLACES[id].fuel}, poslať vozidlo`
                      : t`poslať vozidlo`}
                </small>
              </button>
            ))}

          <header>
            <Stats s={s} />
            <div className="time">
              <Forecast s={s} />
              <div className="speed" role="group" aria-label={t`Rýchlosť hry`}>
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
                <button
                  type="button"
                  aria-label={t`Ukázať stanicu`}
                  title={t`Ukázať stanicu`}
                  onClick={() => world.current?.focus(23, 23.5)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 4l9 8h-3v8h-4v-5h-4v5H6v-8H3z" fill="currentColor" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label={t`Úvod a pomoc`}
                  title={t`Úvod a pomoc`}
                  onClick={menu}
                >
                  <b aria-hidden="true">?</b>
                </button>
              </div>
            </div>
          </header>

          <aside>
            {danger && (
              <section
                className={open === 'task' ? 'task urgent open' : 'task urgent'}
                role="status"
              >
                {more}
                <h2>{danger.title}</h2>
                <p>{danger.text}</p>
                {show(danger)}
              </section>
            )}
            <section className={`task${danger ? ' second' : ''}${open === 'task' ? ' open' : ''}`}>
              {!danger && more}
              {now.step && <small>{now.step}</small>}
              <h2>{now.title}</h2>
              <p>{now.text}</p>
              {show(now)}
              {now.progress !== undefined && (
                <progress value={now.progress} aria-label={now.title} />
              )}
              {ready(s, 'drill') > 0 && !drillStop(s) && s.drilled < 1 && (
                <Modes
                  s={s}
                  onDrilling={(mode) => {
                    s.drilling = mode;
                    refresh();
                  }}
                />
              )}
            </section>
            {s.buildings.some((b) => b.type === 'drill' && b.built >= 1) && !s.over && (
              <button
                type="button"
                className="descend"
                disabled={trekProblem(s) !== null}
                onClick={() => {
                  choose(null);
                  setPlanning(true);
                }}
              >
                {t`Zostúpiť pod ľad`}
                <small>
                  {trekProblem(s) === 'rest'
                    ? `${thawing(s) > 0 ? t`výťah až o` : t`oddych ešte`} ${clock(nextPair(s))}`
                    : trekProblem(s) === 'drill'
                      ? t`vrtná veža nebeží`
                      : trekProblem(s) === 'fuel'
                        ? t`treba ${TREK.fuel} paliva`
                        : t`vyber dvojicu a cieľ`}
                </small>
              </button>
            )}
            <Flight
              s={s}
              open={open === 'flight'}
              onOpen={() => setOpen(open === 'flight' ? null : 'flight')}
              onChange={(cargo) => {
                s.cargo = cargo;
                setOpen(null);
                refresh();
              }}
            />
            {s.diary.length > 0 && (
              <button
                type="button"
                className="diary"
                onClick={() => setNote(pages.at(-1) ?? null)}
                disabled={pages.length === 0}
              >
                {pages.length > 0 && <img src={picture(s, pages.at(-1)!)} alt="" />}
                <b>{t`Denník`}</b>
                <span>{t`${pages.length} z ${NOTES_TOTAL} zápisov`}</span>
                {contact(s) && (
                  <small>
                    <i>{t`Teraz `}</i>
                    {trustNow(s)}
                    <i>{doubt(s)}</i>
                  </small>
                )}
              </button>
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
                key={building.id}
                s={s}
                building={building}
                onRepair={() => fix(building.id)}
                onUpgrade={(upgrade) => {
                  improve(s, building.id, upgrade);
                  refresh();
                }}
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
              <div className="build" role="group" aria-label={t`Stavanie`}>
                {BUILDABLE.map((type) => {
                  const { cost, staff, power: watts } = SPECS[type];
                  const locked = !unlocked(s, type);
                  // Kým stanici niečo hrozí, prednosť má varovanie.
                  const wanted = !danger && !active && now.build === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      title={BUILDINGS[type].text}
                      ref={wanted ? reveal : undefined}
                      aria-current={wanted ? 'step' : undefined}
                      aria-pressed={active === type}
                      disabled={
                        locked || (active !== type && (s.material < cost || !hasStaff(s, staff)))
                      }
                      onClick={() => choose(active === type ? null : type)}
                    >
                      {images[type] ? (
                        <img src={images[type]} alt="" />
                      ) : (
                        <span className="blank" />
                      )}
                      <b>{BUILDINGS[type].name}</b>
                      <small>
                        {locked ? (
                          t`zatiaľ netreba`
                        ) : (
                          <>
                            <i className={s.material < cost ? 'lack' : ''}>{t`${cost} mat.`}</i>{' '}
                            <i>
                              {watts > 0 ? '+' : '−'}
                              {t`${Math.abs(watts)} en.`}
                            </i>{' '}
                            {staff > 0 && (
                              <i
                                className={!hasStaff(s, staff) ? 'lack' : ''}
                              >{t`${staff} ľud.`}</i>
                            )}
                          </>
                        )}
                      </small>
                    </button>
                  );
                })}
              </div>
            )}
            {quick && (
              <div className="quick">
                {waiting && (
                  <button
                    type="button"
                    className="main"
                    onClick={() => {
                      openDoor(s);
                      refresh();
                    }}
                  >
                    {t`Sme pripravení`}
                    <small>{t`ísť po nich hneď`}</small>
                  </button>
                )}
                {canAir && (
                  <button
                    type="button"
                    aria-pressed={s.airing}
                    onClick={() => {
                      s.airing = !s.airing;
                      refresh();
                    }}
                  >
                    {s.airing ? t`Hrejeme dutinu` : t`Dole mrznú`}
                    <small>
                      {s.airing
                        ? t`berie ${RULES.airing} energie, vypnúť`
                        : t`hriať ich za ${RULES.airing} energie`}
                    </small>
                  </button>
                )}
                {offerHands(s) && (
                  <button
                    type="button"
                    onClick={() => {
                      startHands(s);
                      refresh();
                    }}
                  >
                    {t`Poslať ľudí na vrt`}
                    <small>
                      {t`${RULES.hands.people} voľných ľudí na ${RULES.hands.seconds} sekúnd, vrt pôjde dvakrát rýchlejšie`}
                    </small>
                  </button>
                )}
                {offerShift(s) && !offerHands(s) && (
                  <button
                    type="button"
                    onClick={() => {
                      startShift(s);
                      refresh();
                    }}
                  >
                    {t`Druhá zmena`}
                    <small>
                      {t`−${RULES.shift.material} materiálu, vrt pôjde ${RULES.shift.seconds} sekúnd dvakrát rýchlejšie`}
                    </small>
                  </button>
                )}
                {s.offer && (
                  <button
                    type="button"
                    className="offer"
                    onClick={() => {
                      openOffer(s);
                      refresh();
                    }}
                  >
                    {say(s, CARDS[s.offer.id].title)}
                    <small>{t`pozrieť ponuku, ešte ${clock(s.offer.until - s.time)}`}</small>
                  </button>
                )}
                {repairs.length > 1 && (
                  <button
                    type="button"
                    className="fixall"
                    disabled={s.material < Math.min(...repairs.map((b) => repairCost(s, b)))}
                    onClick={() => {
                      repairAll(s);
                      refresh();
                    }}
                  >
                    {s.material >= bill ? t`Opraviť všetko` : t`Opraviť, na čo je materiál`}
                    <small>
                      {s.material >= bill
                        ? t`${Math.ceil(bill)} materiálu`
                        : t`treba ${Math.ceil(bill)}, máme ${Math.floor(s.material)}`}
                    </small>
                  </button>
                )}
              </div>
            )}
            {tip && !quick && (
              <p className="hint">
                {t`Klikni na hotovú budovu a vylepši ju. Vždy si vyberieš jedno z dvoch.`}
              </p>
            )}
            {active && !card && !(blocked && message === PLACE_PROBLEMS[blocked]) && (
              <p className={blocked ? 'hint lack' : 'hint'} role={blocked ? 'alert' : undefined}>
                {blocked
                  ? PLACE_PROBLEMS[blocked]
                  : t`${BUILDINGS[active].text} Klikni na mapu, kam má prísť.`}
              </p>
            )}
          </footer>

          {planning && (
            <TrekSetup
              s={s}
              onClose={() => setPlanning(false)}
              onStart={(team, target, stove) => {
                if (startTrek(s, team, target, stove)) setPlanning(false);
                refresh();
              }}
            />
          )}
          {card && !note && !planning && (!finale || revealed) && (
            <CardDialog
              key={`${card}-${s.cards.length}`}
              s={s}
              id={card}
              onChoose={(index) => {
                decide(s, index);
                // Kto sa rozhodol zostúpiť, ide rovno vyberať dvojicu.
                if (card === 'stray' && index === 0 && trekProblem(s) === null) setPlanning(true);
                refresh();
              }}
            />
          )}
          {note && (
            <Diary
              s={s}
              pages={pages}
              first={Math.max(0, pages.indexOf(note))}
              onClose={() => setNote(null)}
            />
          )}
          {s.over && (s.over !== 'home' || ended) && <EndDialog s={s} onRestart={restart} />}
        </>
      )}
    </div>
  );
}
