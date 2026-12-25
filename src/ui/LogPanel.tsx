import { useState } from 'react';
import type { GameState, LogEntry } from '@/engine';
import { dateOf, logText } from './texts';

const FILTERS = {
  all: { label: 'Všetko', match: () => true },
  important: {
    label: 'Dôležité',
    match: (e: LogEntry) => e.kind === 'milestone' || e.kind === 'warning',
  },
  decisions: { label: 'Rozhodnutia', match: (e: LogEntry) => e.kind === 'decision' },
  days: { label: 'Denné súhrny', match: (e: LogEntry) => e.kind === 'summary' },
} as const;
type Filter = keyof typeof FILTERS;
const SHOWN = 200;

export function LogPanel({ state }: { state: Readonly<GameState> }) {
  const [filter, setFilter] = useState<Filter>('all');
  const entries = state.log.filter(FILTERS[filter].match).slice(-SHOWN).reverse();
  return (
    <section className="log" aria-label="Denník">
      <div className="log-head">
        <h2>Denník</h2>
        <div className="segmented small" role="group" aria-label="Filter denníka">
          {(Object.keys(FILTERS) as Filter[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {FILTERS[id].label}
            </button>
          ))}
        </div>
      </div>
      <ol tabIndex={0} aria-label="Záznamy">
        {entries.map((entry, i) => {
          const date = dateOf(entry.tick);
          return (
            <li key={state.log.length - i} className={entry.kind}>
              <time>
                {date.short} {date.time}
              </time>
              <span>{logText(entry)}</span>
            </li>
          );
        })}
        {entries.length === 0 && <li>Zatiaľ tu nič nie je.</li>}
      </ol>
    </section>
  );
}
