import { canCamp, canStore, canTake, daysHome, maxDogs, maxFood } from '@/game/game';
import { RULES, type Action, type State } from '@/game/rules';
import { Portrait } from '@/art/People';
import { WeatherIcon } from '@/art/Scene';
import { advice } from './advice';
import { WEATHER, daysText } from './texts';

const ICONS = {
  food: (
    <g>
      <path d="M8 15h32v23a4 4 0 0 1 -4 4H12a4 4 0 0 1 -4 -4z" fill="#f28a2e" />
      <path d="M8 21h32v12H8z" fill="#fff" />
      <ellipse cx="24" cy="14" rx="16" ry="6" fill="#c8d5ee" />
      <path d="M17 27q7 -7 13 0q-6 7 -13 0zM30 27l5 -4v8z" fill="#f28a2e" />
    </g>
  ),
  warmth: (
    <g>
      <path
        d="M24 3Q42 20 38 33A14 14 0 0 1 10 33Q8 24 16 17Q18 24 22 24Q20 12 24 3Z"
        fill="#ff7a2e"
      />
      <path d="M24 24Q34 34 29 40A7 7 0 0 1 17 38Q17 32 24 24Z" fill="#ffd968" />
    </g>
  ),
  dogs: (
    <g fill="#5a6bab">
      <ellipse cx="24" cy="32" rx="12" ry="10" />
      <ellipse cx="9" cy="22" rx="5" ry="7" />
      <ellipse cx="18" cy="12" rx="5" ry="7" />
      <ellipse cx="30" cy="12" rx="5" ry="7" />
      <ellipse cx="39" cy="22" rx="5" ry="7" />
    </g>
  ),
};

function Meter(props: {
  icon: keyof typeof ICONS;
  label: string;
  value: number;
  max: number;
  low: number;
}) {
  const { icon, label, value, max, low } = props;
  return (
    <div
      className={value <= low ? `meter ${icon} low` : `meter ${icon}`}
      role="img"
      aria-label={`${label}: ${value} z ${max}`}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        {ICONS[icon]}
      </svg>
      <div>
        <span>
          {label} <b>{value}</b>
        </span>
        <i>
          {Array.from({ length: max }, (_, i) => (
            <u key={i} className={i < value ? 'full' : ''} />
          ))}
        </i>
      </div>
    </div>
  );
}

export function TopHud({ state }: { state: State }) {
  const home = daysHome(state);
  return (
    <header className="hud">
      <Meter icon="food" label="Jedlo" value={state.food} max={maxFood(state)} low={4} />
      <Meter icon="warmth" label="Teplo" value={state.warmth} max={RULES.warmth} low={2} />
      <Meter icon="dogs" label="Sila psov" value={state.dogs} max={maxDogs(state)} low={1} />
      <div className="weather">
        <div className={state.weather === 'blizzard' ? 'today bad' : 'today'}>
          <WeatherIcon weather={state.weather} />
          <span>
            <b>{WEATHER[state.weather].name}</b>
            {WEATHER[state.weather].effect}
          </span>
        </div>
        <div className="tomorrow">
          <span>Zajtra</span>
          <WeatherIcon weather={state.tomorrow} />
          <span className="sr">{WEATHER[state.tomorrow].name}</span>
        </div>
      </div>
      <div className="calendar">
        <span>
          <b>Deň {state.day}</b> z {RULES.days}
        </span>
        <span>{home === 0 || home === null ? 'Na základni' : `Domov ${daysText(home)}`}</span>
      </div>
    </header>
  );
}

export function BottomHud({ state, act }: { state: State; act: (action: Action) => void }) {
  const tip = advice(state);
  const busy = state.card !== null || state.result !== null;
  return (
    <footer className="actions">
      <div className={tip.urgent ? 'tip urgent' : 'tip'} aria-live="polite">
        <Portrait hero={state.hero} mood={tip.urgent ? 'worried' : 'happy'} />
        <p>{tip.text}</p>
      </div>
      <div className="buttons">
        <button
          type="button"
          disabled={busy || !canCamp(state)}
          onClick={() => act({ type: 'camp' })}
        >
          Utáboriť sa
          <small>psy si oddýchnu, zohrejeme sa</small>
        </button>
        <button
          type="button"
          disabled={busy || !canStore(state)}
          onClick={() => act({ type: 'store' })}
        >
          Nechať sklad
          <small>odložíme {RULES.store} jedlá na cestu späť</small>
        </button>
        {canTake(state) && (
          <button
            type="button"
            className="main"
            disabled={busy}
            onClick={() => act({ type: 'take' })}
          >
            Zobrať zo skladu
            <small>doplníme jedlo na saniach</small>
          </button>
        )}
      </div>
    </footer>
  );
}
