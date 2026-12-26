import changelog from '../../CHANGELOG.md?raw';
import { useState } from 'react';
import { Dialog } from './Dialog';

/** Novinky sa píšu len do CHANGELOG.md: nadpis `## dátum: názov` a pod ním odrážky.
 * Odrážka so značkou `(príbeh)` prezrádza dej a ukáže sa až na vyžiadanie. */
const STORY = '(príbeh) ';
const RELEASES = changelog
  .split(/^## /m)
  .slice(1)
  .map((part) => {
    const [title = '', ...lines] = part.trim().split('\n');
    return {
      title,
      items: lines.filter((one) => one.startsWith('- ')).map((one) => one.slice(2)),
    };
  });

export function News({ onClose }: { onClose: () => void }) {
  const [all, setAll] = useState(false);
  const releases = RELEASES.map(({ title, items }) => ({
    title,
    items: items.filter((one) => all || !one.startsWith(STORY)),
  })).filter(({ items }) => items.length > 0);
  return (
    <Dialog label="Novinky" className="news" onEscape={onClose}>
      <h2>Novinky</h2>
      {!all && (
        <button type="button" onClick={() => setAll(true)}>
          Ukázať aj tie, čo prezrádzajú príbeh
        </button>
      )}
      {releases.map(({ title, items }) => (
        <section key={title}>
          <h3>{title}</h3>
          <ul>
            {items.map((one) => (
              <li key={one}>{one.replace(STORY, '')}</li>
            ))}
          </ul>
        </section>
      ))}
      <button type="button" className="main" onClick={onClose}>
        Zavrieť
      </button>
    </Dialog>
  );
}
