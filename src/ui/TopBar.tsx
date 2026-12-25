import { gameData } from '@/data';
import { atBase, latitude } from '@/engine';
import { setSpeed, startSkip, togglePause, useGame, useUi, type Speed } from './game';
import { dateOf, num } from './texts';

const SPEEDS: Speed[] = [1, 2, 4];

function weatherWord(storm: number, snow: number) {
  if (storm >= gameData.balance.weather.blizzard) return 'vánica';
  if (snow > 0.25) return 'sneží';
  if (storm > 0.35) return 'zamračené';
  return 'jasno';
}

function trendWord(trend: number) {
  if (trend < -5) return 'tlak rýchlo klesá';
  if (trend < -1.5) return 'tlak klesá';
  if (trend > 1.5) return 'tlak stúpa';
  return 'tlak je stály';
}

export function TopBar() {
  const state = useGame();
  const { speed, skip } = useUi();
  const { weather, tick } = state;
  const date = dateOf(tick);
  const blocked = state.pending !== null || state.result !== null;
  const running = speed > 0 || skip !== null;
  return (
    <header className="topbar">
      <div className="date">
        <strong>{date.day}</strong>
        <span>
          {date.time} · {num(latitude(state, gameData), 1)}° j. š.
          {atBase(state) ? ' · na základni' : ''}
        </span>
      </div>
      <div className={weather.storm > 0.6 ? 'weather bad' : 'weather'}>
        <strong>
          {num(weather.temperature)} °C, {weatherWord(weather.storm, weather.snow)}
        </strong>
        <span className={weather.pressureTrend < -5 ? 'risk' : ''}>
          vietor {num(weather.wind)} m/s, viditeľnosť {num(weather.visibility * 100)} %,{' '}
          {trendWord(weather.pressureTrend)}
        </span>
      </div>
      <div className="clock" role="group" aria-label="Ovládanie času">
        <button
          type="button"
          className={running ? '' : 'on'}
          disabled={blocked}
          aria-pressed={!running}
          onClick={togglePause}
          title="Medzerník"
        >
          Pauza
        </button>
        {SPEEDS.map((value, i) => (
          <button
            key={value}
            type="button"
            className={speed === value ? 'on' : ''}
            aria-pressed={speed === value}
            disabled={blocked}
            onClick={() => setSpeed(value)}
            title={`Klávesa ${i + 1}`}
          >
            {value}×
          </button>
        ))}
        <button
          type="button"
          className={skip === 'day' ? 'on' : ''}
          disabled={blocked}
          onClick={() => startSkip('day')}
          title="Klávesa D"
        >
          Do rána
        </button>
        <button
          type="button"
          className={skip === 'event' ? 'on' : ''}
          disabled={blocked}
          onClick={() => startSkip('event')}
          title="Klávesa U"
        >
          Do udalosti
        </button>
      </div>
      <button type="button" className="quiet" onClick={() => useUi.setState({ savesOpen: true })}>
        Uloženia
      </button>
    </header>
  );
}
