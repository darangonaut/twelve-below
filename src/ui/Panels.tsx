import { UPGRADES as CHOICES, type UpgradeId } from '@/game/data';
import { canUpgrade, slots, staffOf, upgradeCost } from '@/game/station';
import { UPGRADES } from './texts';
import { useState, type ReactNode } from 'react';
import type { NoteId } from '@/game/data';
import { picture } from '@/world/pictures';
import { Dialog } from './Dialog';
import { CARDS as RULES_OF, affordable, type CardId } from '@/game/cards';
import { CARGO, type Cargo, DEPTH, EXPEDITION, RULES, SPECS, STORY } from '@/game/data';
import {
  canRemove,
  refund,
  canSwitch,
  crew,
  freight,
  flight,
  fuelUse,
  power,
  repairCost,
  season,
  storm,
  type Building,
  type Station,
} from '@/game/station';
import {
  BUILDINGS,
  CARDS,
  CARGO_NAMES,
  ending,
  cargoText,
  clock,
  contact,
  NOTES,
  say,
  trustText,
} from './texts';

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

export function Stats({ s }: { s: Station }) {
  const { made, used } = power(s);
  const { free, total } = crew(s);
  const use = fuelUse(s);
  return (
    <div className="stats">
      <Stat
        label={s.material >= RULES.store ? 'Plný sklad' : 'Materiál'}
        value={String(Math.floor(s.material))}
      >
        <path d="M12 2l9 5v10l-9 5l-9-5V7z" fill="#e0b72e" />
        <path d="M3 7l9 5l9-5M12 12v10" stroke="#8a6b0f" strokeWidth="1.6" fill="none" />
      </Stat>
      <Stat
        label={
          s.fuel >= RULES.store
            ? 'Plná nádrž'
            : use > 0 && s.fuel > 0 && s.fuel / use < 600
              ? `Palivo na ${clock(s.fuel / use)}`
              : 'Palivo'
        }
        value={String(Math.ceil(s.fuel))}
        bad={s.fuel < 12}
      >
        <path d="M4 5h16v16H4z" fill="#48b3c4" />
        <path d="M7 2h7v3H7zM4 10h16M4 16h16" stroke="#17606e" strokeWidth="1.6" fill="#48b3c4" />
      </Stat>
      <Stat
        label={used > made ? 'Chýba energia' : 'Voľná energia'}
        value={
          used > made
            ? String(Math.ceil(used - made))
            : `${Math.floor(made - used)}/${Math.floor(made)}`
        }
        bad={used > made}
      >
        <path d="M14 1L4 14h6l-1 9L20 9h-7z" fill="#ffd84a" />
      </Stat>
      <Stat
        label={free < 0 ? 'Chýbajú ľudia' : 'Voľní ľudia'}
        value={free < 0 ? String(-free) : `${free}/${total}`}
        bad={free < 0}
      >
        <circle cx="12" cy="7" r="5" fill="#ff8a5c" />
        <path d="M2 23q0-10 10-10t10 10z" fill="#ff8a5c" />
      </Stat>
      <Stat label="Teplo" value={`${Math.round(s.warmth)} %`} bad={s.warmth < 60}>
        <path d="M9 3a3 3 0 0 1 6 0v10a6 6 0 1 1-6 0z" fill="#fff" />
        <path d="M11 8h2v7a3.4 3.4 0 1 1-2 0z" fill="#ec443b" />
      </Stat>
    </div>
  );
}

export function Forecast({ s }: { s: Station }) {
  const { winter, left } = season(s);
  return (
    <div className="forecast">
      <span className={!winter && left < 75 ? 'soon' : ''}>
        {winter ? 'Zima ešte' : 'Zima o'} <b>{clock(left)}</b>
      </span>
      <span className={s.stormAt - s.time < 15 ? 'soon' : ''}>
        {storm(s) ? (
          <b>Búrka!</b>
        ) : (
          <>
            Búrka o <b>{clock(s.stormAt - s.time)}</b>
          </>
        )}
      </span>
    </div>
  );
}

interface FlightProps {
  s: Station;
  /** Rozbalené na telefóne; na počítači je vidno vždy. */
  open: boolean;
  onOpen: () => void;
  onChange: (cargo: Cargo) => void;
}
export function Flight({ s, open, onOpen, onChange }: FlightProps) {
  const left = flight(s);
  return (
    <section className={open ? 'flight open' : 'flight'}>
      <button type="button" className="fold" aria-expanded={open} onClick={onOpen}>
        <b>Vrtuľník {left === null ? 'až po zime' : clock(left)}</b>
        <span>{CARGO_NAMES[s.cargo]}</span>
      </button>
      <h3>
        {left === null
          ? 'Vrtuľník priletí až v lete'
          : `Vrtuľník priletí o ${clock(left)} a privezie`}
      </h3>
      <div role="group" aria-label="Náklad vrtuľníka">
        {(Object.keys(CARGO) as Cargo[]).map((cargo) => (
          <button
            key={cargo}
            type="button"
            aria-pressed={s.cargo === cargo}
            onClick={() => onChange(cargo)}
          >
            {CARGO_NAMES[cargo]}
            <small aria-label={cargoText(s, cargo)}>
              {CARGO[cargo].material > 0 && (
                <span>{Math.round(freight(s, cargo).material)} mat.</span>
              )}
              {CARGO[cargo].fuel > 0 && <span>{Math.round(freight(s, cargo).fuel)} pal.</span>}
            </small>
          </button>
        ))}
      </div>
    </section>
  );
}

interface ModesProps {
  s: Station;
  onDrilling: (mode: Station['drilling']) => void;
}
export function Modes({ s, onDrilling }: ModesProps) {
  return (
    <div className="modes" role="group" aria-label="Rýchlosť vŕtania">
      <button
        type="button"
        aria-pressed={s.drilling === 'careful'}
        onClick={() => onDrilling('careful')}
      >
        Opatrne
        <small>slabšie otrasy</small>
      </button>
      <button type="button" aria-pressed={s.drilling === 'full'} onClick={() => onDrilling('full')}>
        Naplno
        <small>{s.perks.warned ? 'otrasy oberú o dôveru' : 'rýchlejšie, silné otrasy'}</small>
      </button>
    </div>
  );
}

/** Čo vypnutie uvoľní alebo zapnutie zoberie. */
const switchText = (b: Building) => {
  if (SPECS[b.type].power > 0) return b.on ? 'prestane dávať energiu' : 'začne dávať energiu';
  const what = staffOf(b) > 0 ? 'ľudí a energiu' : 'energiu';
  return b.on ? `uvoľní ${what}` : `potrebuje ${what}`;
};

interface DetailProps {
  s: Station;
  building: Building;
  onRepair: () => void;
  onUpgrade: (upgrade: UpgradeId) => void;
  onToggle: () => void;
  onRemove: () => void;
  onDrilling: (mode: Station['drilling']) => void;
  onRestart: () => void;
  onClose: () => void;
}
export function Detail({ s, building: b, ...on }: DetailProps) {
  const [sure, setSure] = useState(false);
  const [tearing, setTearing] = useState(false);
  const fixed = b.type === 'hq' || b.type === 'pad';
  const wear = Math.round(b.wear * 100);
  return (
    <div className="detail">
      <div>
        <h2>{BUILDINGS[b.type].name}</h2>
        <p>
          {BUILDINGS[b.type].text}{' '}
          {b.wear >= 1 ? (
            <b className="lack">Kým sa neopraví, nepracuje. </b>
          ) : (
            wear > 0 && `Opotrebenie ${wear} %. `
          )}
          {b.upgrades.map((id) => (
            <b key={id} className="price">
              {UPGRADES[id].name}: {UPGRADES[id].effect}.{' '}
            </b>
          ))}
          {b.built >= 1 &&
            (b.upgrades.length === 0
              ? 'Vyber si jedno z dvoch vylepšení.'
              : b.upgrades.length < CHOICES[b.type].length &&
                (slots(s) > 1
                  ? 'Druhé vylepšenie stojí dvojnásobok.'
                  : 'Druhé pôjde pridať po prvom náleze vo vrte.'))}
        </p>
      </div>
      {b.built >= 1 && b.upgrades.length < slots(s) && (
        <div className="upgrades" role="group" aria-label="Vylepšenie, vyber jedno">
          {CHOICES[b.type]
            .filter((id) => !b.upgrades.includes(id))
            .map((id) => (
              <button
                key={id}
                type="button"
                disabled={!canUpgrade(s, b, id)}
                onClick={() => on.onUpgrade(id)}
              >
                {UPGRADES[id].name}
                <small>{UPGRADES[id].effect}</small>
                <small className={s.material < upgradeCost(b, id) ? 'lack' : 'price'}>
                  {upgradeCost(b, id)} materiálu
                </small>
              </button>
            ))}
        </div>
      )}
      {b.type === 'drill' && b.built >= 1 && <Modes s={s} onDrilling={on.onDrilling} />}
      {wear > 0 && (
        <button
          type="button"
          className="main"
          disabled={s.material < repairCost(s, b)}
          onClick={on.onRepair}
        >
          Opraviť
          <small>{repairCost(s, b)} mat.</small>
        </button>
      )}
      {!fixed && b.type !== 'habitat' && b.built >= 1 && (
        <button type="button" disabled={!canSwitch(s, b)} onClick={on.onToggle}>
          {b.on ? 'Vypnúť' : 'Zapnúť'}
          <small>{switchText(b)}</small>
        </button>
      )}
      {!fixed && (
        <button
          type="button"
          disabled={!canRemove(s, b.id)}
          onClick={() => (tearing ? on.onRemove() : setTearing(true))}
        >
          {tearing ? 'Naozaj zbúrať?' : 'Zbúrať'}
          <small>+{refund(b)} materiálu</small>
        </button>
      )}
      {b.type === 'hq' && (
        <button type="button" onClick={() => (sure ? on.onRestart() : setSure(true))}>
          {sure ? 'Naozaj zmazať stanicu?' : 'Začať odznova'}
          <small>{sure ? 'späť sa to vrátiť nedá' : 'táto stanica sa zmaže'}</small>
        </button>
      )}
      <button type="button" onClick={on.onClose}>
        Zavrieť
      </button>
    </div>
  );
}

const isStory = (id: CardId) =>
  ['final', 'hold', 'whom', 'order'].includes(id) || STORY.some((one) => one === id);

const isNote = (id: CardId): id is NoteId => id in NOTES;

export function CardDialog({
  s,
  id,
  onChoose,
}: {
  s: Station;
  id: CardId;
  onChoose: (index: number) => void;
}) {
  const { options } = CARDS[id];
  const [title, text] = [say(s, CARDS[id].title), say(s, CARDS[id].text)];
  // O otrase patrí reč len k nálezu, ktorý s ním prišiel; v ďalších oknách by to už bola stará správa.
  const fresh = STORY.some((one) => one === id);
  return (
    <Dialog label={title}>
      {isNote(id) && <img className="find" src={picture(s, id)} alt="" />}
      <h2>{title}</h2>
      <p>{text}</p>
      {contact(s) && isStory(id) && (
        <p className="trust">
          {fresh && s.scared && 'Otras pri vŕtaní naplno ich vystrašil, jeden nám prestal veriť. '}
          {fresh && s.chilled && 'Dole im je zima, jeden nám prestal veriť. '}
          {trustText(s)}
        </p>
      )}
      {options.length > 1 && (
        <p className="stock">
          Máme {Math.floor(s.material)} z {RULES.store} materiálu a {Math.ceil(s.fuel)} z{' '}
          {RULES.store} paliva. Voľní ľudia: {Math.max(0, crew(s).free)}.
        </p>
      )}
      <div className="options">
        {RULES_OF[id].map((rule, i) => {
          const can = affordable(s, rule);
          if (rule.hidden && !rule.need?.(s)) return null;
          return (
            <button key={i} type="button" disabled={!can} onClick={() => onChoose(i)}>
              {say(s, options[i]!.label)}
              <small>
                {say(s, options[i]!.effect)}
                {!can && (rule.need?.(s) ?? true) && <b className="lack"> (na to nemáme)</b>}
              </small>
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}

export function EndDialog({ s, onRestart }: { s: Station; onRestart: () => void }) {
  const { title, text } = ending(s);
  const winters = season(s).year + (season(s).winter ? 1 : 0);
  return (
    <Dialog label={title}>
      <h2>{title}</h2>
      <p>{text}</p>
      <dl>
        <div>
          <dt>Trvanie</dt>
          <dd>{clock(s.time)}</dd>
        </div>
        <div>
          <dt>Zimy</dt>
          <dd>{winters}</dd>
        </div>
        <div>
          <dt>{s.over === 'home' ? 'Zachránení' : 'Hĺbka'}</dt>
          <dd>
            {s.over === 'home'
              ? `${s.saved} z ${EXPEDITION}`
              : `${Math.floor(s.drilled * DEPTH)} m`}
          </dd>
        </div>
      </dl>
      <button type="button" className="main" onClick={onRestart}>
        Založiť novú stanicu
      </button>
    </Dialog>
  );
}
