import changelog from '../../CHANGELOG.md?raw';
import { Dialog } from './Dialog';

/** Novinky sa píšu len do CHANGELOG.md: nadpis `## dátum: názov` a pod ním odrážky. */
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
  return (
    <Dialog label="Novinky" className="news" onEscape={onClose}>
      <h2>Novinky</h2>
      {RELEASES.map(({ title, items }) => (
        <section key={title}>
          <h3>{title}</h3>
          <ul>
            {items.map((one) => (
              <li key={one}>{one}</li>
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
