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
  deadly,
  relicText,
  clock,
  evidenceText,
} from './texts';
import { t } from './lang';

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
    <Dialog label={t`Zostup pod ľad`} className="setup" onEscape={onClose}>
      <h2>{t`Zostup pod ľad`}</h2>
      {target !== 'people' && <p>{PASSAGES[passage(s)]}</p>}
      <h3>{t`Kto pôjde? Vyber dvoch.`}</h3>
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
                  ? t`oddychuje ešte ${clock(resting(s, one))}`
                  : t`už tu nie je`}
            </small>
          </button>
        ))}
      </div>
      {evidence && <p className="trust">{t`Predošlé zostupy. ${evidence}`}</p>}
      <h3>{t`Po čo idú?`}</h3>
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
          {t`Tam a späť aspoň ${2 * depth(s, target)} tepla,`}{' '}
          {spare < 0
            ? t`chýba ${-spare}. ${help(-spare, stove, team.includes('nina'))}`
            : t`rezerva ${spare}.`}
        </p>
        <button
          type="button"
          aria-pressed={stove}
          disabled={!stove && s.fuel < TREK.fuel + TREK.stove}
          onClick={() => setStove(!stove)}
        >
          {t`Vziať kachle`}
          <small>{t`+${TREK.stoveHeat} tepla, −${TREK.stove} paliva`}</small>
        </button>
        <button
          type="button"
          className="main"
          disabled={team.length !== 2 || s.fuel < cost}
          onClick={() => onStart(team as [Explorer, Explorer], target, stove)}
        >
          {t`Zostúpiť`}
          <small>{t`−${cost} paliva, teplo ${heat}`}</small>
        </button>
        <button type="button" onClick={onClose}>
          {t`Zrušiť`}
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
  const trek = s.trek!;
  const back = wayBack(trek);
  const [homeward] = pathHome(trek);
  const short = shortcut(trek);
  // Výťah zostup ukončí; kto má ešte teplo a nemá cieľ, musí to potvrdiť druhým kliknutím.
  const [leaving, setLeaving] = useState<number | null>(null);
  const early = !trek.hasRelic && (trek.heat > 3 || trek.target === 'people');
  const go = (id: number) => {
    if (id === 0 && early && leaving !== trek.at) return setLeaving(trek.at);
    setLeaving(null);
    onStep(id);
  };
  const marker = (id: number) => (element: HTMLElement | null) => {
    const key = `room-${id}`;
    if (!element) return void world?.markers.delete(key);
    const [x, z] = Cave.spot(trek.rooms[id]!);
    world?.markers.set(key, { element, x, z, y: 2.6, pinned: false, cave: true });
  };
  const loot = [
    trek.material > 0 && t`${trek.material} materiálu`,
    trek.fuel > 0 && t`${trek.fuel} paliva`,
    trek.hasRelic && RELICS[trek.target].name.toLowerCase(),
  ].filter(Boolean);
  // Kým je okno otvorené, zásoby ešte nie sú orezané na veľkosť skladu.
  const over = [
    s.material > RULES.store && t`${Math.ceil(s.material - RULES.store)} materiálu`,
    s.fuel > RULES.store && t`${Math.ceil(s.fuel - RULES.store)} paliva`,
  ].filter(Boolean);
  return (
    <>
      {!trek.done &&
        trek.rooms[trek.at]!.links.map((id) => {
          const room = trek.rooms[id]!;
          const cost = stepCost(trek, id);
          return (
            <button
              key={id}
              type="button"
              className={room.visited && id !== 0 ? 'marker room known' : 'marker room'}
              ref={marker(id)}
              onClick={() => go(id)}
            >
              {room.kind === 'relic' && !room.visited
                ? RELICS[trek.target].name
                : room.visited && id !== 0
                  ? id === homeward
                    ? t`Späť`
                    : t`Tu sme boli`
                  : id === 0 && early && leaving === trek.at
                    ? t`Naozaj skončiť?`
                    : ROOMS[room.kind].name}
              <small>
                {t`−${cost} teplo`}
                {(!room.visited || id === 0) &&
                  roomHint(trek, room.kind) &&
                  `, ${roomHint(trek, room.kind)}`}
                {deadly(trek, id) && <b className="deadly">{t`Po páde by sa už nevrátili`}</b>}
              </small>
            </button>
          );
        })}
      <aside className="trek">
        <section
          className={trek.heat - Math.min(back, short) <= 1 && !trek.done ? 'task urgent' : 'task'}
        >
          <small>{t`Cieľ: ${RELICS[trek.target].name}`}</small>
          <h2>{t`Teplo ${Math.max(0, trek.heat)}`}</h2>
          <div className="pips" aria-hidden="true">
            {Array.from({ length: Math.max(trek.heat, 0) }, (_, i) => (
              <i key={i} className={i < Math.min(back, short) ? 'need' : ''} />
            ))}
          </div>
          <p>
            {trek.at === 0
              ? t`Každý krok stojí teplo. Vráť sa k výťahu skôr, než dôjde.`
              : back === Infinity
                ? t`Známa cesta späť je zasypaná, musia skúsiť iné chodby.`
                : t`Známa cesta späť stojí ${back}.${trek.heat === back ? t` Presne toľko tepla máte!` : trek.heat < back ? t` Toľko tepla už nemáte!` : ''}`}
            {short < back && t` Skratka cez neznáme chodby stojí ${short} alebo viac.`}
          </p>
          {back > 0 && back < Infinity && !trek.done && (
            <button type="button" onClick={onHome}>
              {trek.heat < back ? t`Vzdať to` : t`Ukončiť zostup a vrátiť sa`}
              <small>
                {trek.heat < back ? t`vytiahnu ich, náklad ostane dole` : t`−${back} teplo`}
              </small>
            </button>
          )}
        </section>
        <section className="task" aria-live="polite">
          {trek.news.map((one) => (
            <p key={one}>{NEWS[one](trek)}</p>
          ))}
        </section>
        <section className="task">
          <p>
            {t`${trek.team.map((one) => EXPLORER[one].name).join(t` a `)} nesú:`}{' '}
            <b>{loot.length > 0 ? loot.join(', ') : t`zatiaľ nič`}</b>
          </p>
        </section>
      </aside>
      {trek.done && (
        <Dialog label={t`Koniec zostupu`}>
          <h2>{trek.done === 'home' ? t`Sú späť` : t`Ťahali sme ich hore`}</h2>
          <p>
            {trek.done === 'home'
              ? loot.length > 0
                ? t`Na stanicu priniesli: ${loot.join(', ')}.${trek.hasRelic ? ` ${RELICS[trek.target].name}: ${relicText(s, trek.target, true)}.` : ''}`
                : t`Vrátili sa s prázdnymi rukami, ale celí.`
              : t`Došlo im teplo a náklad ostal dole. Budú v poriadku, no na ${TREK.lost.seconds} sekúnd bude chýbať posádka dvoch ľudí.`}
            {trek.done === 'home' &&
              over.length > 0 &&
              t` Do skladu sa nezmestilo: ${over.join(', ')}.`}
            {trek.trust > 0 &&
              trek.done === 'home' &&
              t` Eva rozprávala do ľadu a niekto ju počul. Neskôr sa to zíde.`}
            {trek.cut &&
              t` Lano bolo prerezané čistým rezom. Mohol to urobiť niekto z nich, no nikto sa nepriznal.`}
          </p>
          <button type="button" className="main" onClick={onClose}>
            {t`Späť na stanicu`}
          </button>
        </Dialog>
      )}
    </>
  );
}
