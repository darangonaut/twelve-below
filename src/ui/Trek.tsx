import { useState } from 'react';
import {
  EXPLORERS,
  TREK,
  available,
  depth,
  here,
  passage,
  pathHome,
  resting,
  shortcut,
  stepCost,
  targets,
  wayBack,
  type Explorer,
  type Target,
} from '@/game/trek';
import { RULES } from '@/game/data';
import type { Station } from '@/game/station';
import { Cave } from '@/world/Cave';
import type { World } from '@/world/World';
import { Dialog } from './Dialog';
import {
  EXPLORER,
  NEWS,
  PASSAGES,
  RELICS,
  ROOMS,
  help,
  roomHint,
  relicText,
  clock,
  evidenceText,
} from './texts';

interface SetupProps {
  s: Station;
  onStart: (team: [Explorer, Explorer], target: Target, stove: boolean) => void;
  onClose: () => void;
}

/** Výber dvojice, cieľa a výbavy pred zostupom. */
export function TrekSetup({ s, onStart, onClose }: SetupProps) {
  const people = available(s);
  const crew = here(s);
  const goals = targets(s);
  const [team, setTeam] = useState<Explorer[]>([]);
  const [target, setTarget] = useState<Target>(goals.includes('people') ? 'people' : goals[0]!);
  const [stove, setStove] = useState(false);
  const cost = TREK.fuel + (stove ? TREK.stove : 0);
  const heat = TREK.heat + (stove ? TREK.stoveHeat : 0) + (team.includes('nina') ? TREK.nurse : 0);
  const spare = heat - 2 * depth(s, target);
  const pick = (one: Explorer) =>
    setTeam((now) =>
      now.includes(one) ? now.filter((other) => other !== one) : [...now.slice(-1), one],
    );
  const evidence = evidenceText(s);
  return (
    <Dialog label="Zostup pod ľad" className="setup" onEscape={onClose}>
      <h2>Zostup pod ľad</h2>
      {target !== 'people' && <p>{PASSAGES[passage(s)]}</p>}
      <h3>Kto pôjde? Vyber dvoch.</h3>
      <div className="grid">
        {EXPLORERS.map((one) => (
          <button
            key={one}
            type="button"
            aria-pressed={team.includes(one)}
            disabled={!people.includes(one)}
            onClick={() => pick(one)}
          >
            <i className={`coat ${one}`} aria-hidden="true" />
            {EXPLORER[one].name}
            <small>
              {people.includes(one)
                ? EXPLORER[one].skill
                : crew.includes(one)
                  ? `oddychuje ešte ${clock(resting(s, one))}`
                  : 'už tu nie je'}
            </small>
          </button>
        ))}
      </div>
      {evidence && <p className="trust">Predošlé zostupy. {evidence}</p>}
      <h3>Po čo idú?</h3>
      <div className="grid">
        {goals.map((one) => (
          <button
            key={one}
            type="button"
            aria-pressed={target === one}
            onClick={() => setTarget(one)}
          >
            {RELICS[one].name}
            <small>{relicText(s, one)}</small>
          </button>
        ))}
      </div>
      <div className="go">
        <p className={spare < 0 ? 'way lack' : 'way'}>
          Tam a späť aspoň {2 * depth(s, target)} tepla,{' '}
          {spare < 0
            ? `chýba ${-spare}. ${help(-spare, stove, team.includes('nina'))}`
            : `rezerva ${spare}.`}
        </p>
        <button
          type="button"
          aria-pressed={stove}
          disabled={!stove && s.fuel < TREK.fuel + TREK.stove}
          onClick={() => setStove(!stove)}
        >
          Vziať kachle
          <small>
            +{TREK.stoveHeat} tepla, −{TREK.stove} paliva
          </small>
        </button>
        <button
          type="button"
          className="main"
          disabled={team.length !== 2 || s.fuel < cost}
          onClick={() => onStart(team as [Explorer, Explorer], target, stove)}
        >
          Zostúpiť
          <small>
            −{cost} paliva, teplo {heat}
          </small>
        </button>
        <button type="button" onClick={onClose}>
          Zrušiť
        </button>
      </div>
    </Dialog>
  );
}

interface ViewProps {
  s: Station;
  world: World | null;
  onStep: (id: number) => void;
  onHome: () => void;
  onClose: () => void;
}

/** Ovládanie počas zostupu: teplo, náklad a miestnosti, kam sa dá ísť. */
export function TrekView({ s, world, onStep, onHome, onClose }: ViewProps) {
  const t = s.trek!;
  const back = wayBack(t);
  const [homeward] = pathHome(t);
  const short = shortcut(t);
  // Výťah zostup ukončí; kto má ešte teplo a nemá cieľ, musí to potvrdiť druhým kliknutím.
  const [leaving, setLeaving] = useState<number | null>(null);
  const early = !t.hasRelic && (t.heat > 3 || t.target === 'people');
  const go = (id: number) => {
    if (id === 0 && early && leaving !== t.at) return setLeaving(t.at);
    setLeaving(null);
    onStep(id);
  };
  const marker = (id: number) => (element: HTMLElement | null) => {
    const key = `room-${id}`;
    if (!element) return void world?.markers.delete(key);
    const [x, z] = Cave.spot(t.rooms[id]!);
    world?.markers.set(key, { element, x, z, y: 2.6, pinned: false, cave: true });
  };
  const loot = [
    t.material > 0 && `${t.material} materiálu`,
    t.fuel > 0 && `${t.fuel} paliva`,
    t.hasRelic && RELICS[t.target].name.toLowerCase(),
  ].filter(Boolean);
  // Kým je okno otvorené, zásoby ešte nie sú orezané na veľkosť skladu.
  const over = [
    s.material > RULES.store && `${Math.ceil(s.material - RULES.store)} materiálu`,
    s.fuel > RULES.store && `${Math.ceil(s.fuel - RULES.store)} paliva`,
  ].filter(Boolean);
  return (
    <>
      {!t.done &&
        t.rooms[t.at]!.links.map((id) => {
          const room = t.rooms[id]!;
          const cost = stepCost(t, id);
          return (
            <button
              key={id}
              type="button"
              className={room.visited && id !== 0 ? 'marker room known' : 'marker room'}
              ref={marker(id)}
              onClick={() => go(id)}
            >
              {room.kind === 'relic' && !room.visited
                ? RELICS[t.target].name
                : room.visited && id !== 0
                  ? id === homeward
                    ? 'Späť'
                    : 'Tu sme boli'
                  : id === 0 && early && leaving === t.at
                    ? 'Naozaj skončiť?'
                    : ROOMS[room.kind].name}
              <small>
                −{cost} teplo
                {(!room.visited || id === 0) &&
                  roomHint(t, room.kind) &&
                  `, ${roomHint(t, room.kind)}`}
              </small>
            </button>
          );
        })}
      <aside className="trek">
        <section
          className={t.heat - Math.min(back, short) <= 1 && !t.done ? 'task urgent' : 'task'}
        >
          <small>Cieľ: {RELICS[t.target].name}</small>
          <h2>Teplo {Math.max(0, t.heat)}</h2>
          <div className="pips" aria-hidden="true">
            {Array.from({ length: Math.max(t.heat, 0) }, (_, i) => (
              <i key={i} className={i < Math.min(back, short) ? 'need' : ''} />
            ))}
          </div>
          <p>
            {t.at === 0
              ? 'Každý krok stojí teplo. Vráť sa k výťahu skôr, než dôjde.'
              : back === Infinity
                ? 'Známa cesta späť je zasypaná, musia skúsiť iné chodby.'
                : `Známa cesta späť stojí ${back}.${t.heat === back ? ' Presne toľko tepla máte!' : t.heat < back ? ' Toľko tepla už nemáte!' : ''}`}
            {short < back && ` Skratka cez neznáme chodby stojí ${short} alebo viac.`}
          </p>
          {back > 0 && back < Infinity && !t.done && (
            <button type="button" onClick={onHome}>
              {t.heat < back ? 'Vzdať to' : 'Ukončiť zostup a vrátiť sa'}
              <small>{t.heat < back ? 'vytiahnu ich, náklad ostane dole' : `−${back} teplo`}</small>
            </button>
          )}
        </section>
        <section className="task" aria-live="polite">
          {t.news.map((one) => (
            <p key={one}>{NEWS[one](t)}</p>
          ))}
        </section>
        <section className="task">
          <p>
            {t.team.map((one) => EXPLORER[one].name).join(' a ')} nesú:{' '}
            <b>{loot.length > 0 ? loot.join(', ') : 'zatiaľ nič'}</b>
          </p>
        </section>
      </aside>
      {t.done && (
        <Dialog label="Koniec zostupu">
          <h2>{t.done === 'home' ? 'Sú späť' : 'Ťahali sme ich hore'}</h2>
          <p>
            {t.done === 'home'
              ? loot.length > 0
                ? `Na stanicu priniesli: ${loot.join(', ')}.${t.hasRelic ? ` ${RELICS[t.target].name}: ${relicText(s, t.target, true)}.` : ''}`
                : 'Vrátili sa s prázdnymi rukami, ale celí.'
              : `Došlo im teplo a náklad ostal dole. Budú v poriadku, no na ${TREK.lost.seconds} sekúnd bude chýbať posádka dvoch ľudí.`}
            {t.done === 'home' &&
              over.length > 0 &&
              ` Do skladu sa nezmestilo: ${over.join(', ')}.`}
            {t.trust > 0 &&
              t.done === 'home' &&
              ' Eva rozprávala do ľadu a niekto ju počul. Neskôr sa to zíde.'}
            {t.cut &&
              ` Lano bolo prerezané čistým rezom. Mohol to urobiť niekto z nich, no nikto sa nepriznal.`}
          </p>
          <button type="button" className="main" onClick={onClose}>
            Späť na stanicu
          </button>
        </Dialog>
      )}
    </>
  );
}
