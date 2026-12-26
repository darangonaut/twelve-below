import sk from '../../CHANGELOG.md?raw';
import cs from '../../CHANGELOG.cs.md?raw';
import en from '../../CHANGELOG.en.md?raw';
import { useState } from 'react';
import { Dialog } from './Dialog';
import { language, t } from './lang';

/** Novinky sú v CHANGELOG.md, preklady v CHANGELOG.cs.md a CHANGELOG.en.md: nadpis `## dátum: názov` a pod ním odrážky.
 * Odrážka so značkou `(príbeh)` prezrádza dej a ukáže sa až na vyžiadanie. */
const STORY = '(príbeh) ';
const RELEASES = { sk, cs, en }[language]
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
  const hidden = RELEASES.some(({ items }) => items.some((one) => one.startsWith(STORY)));
  return (
    <Dialog label={t`Novinky`} className="news" onEscape={onClose}>
      <h2>{t`Novinky`}</h2>
      {!all && hidden && (
        <button type="button" onClick={() => setAll(true)}>
          {t`Ukázať aj tie, čo prezrádzajú príbeh`}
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
        {t`Zavrieť`}
      </button>
    </Dialog>
  );
}
