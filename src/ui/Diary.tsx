import { useEffect, useState } from 'react';
import type { NoteId } from '@/game/data';
import type { Station } from '@/game/station';
import { picture } from '@/world/pictures';
import { Dialog } from './Dialog';
import { CARDS, NOTES, NOTES_TOTAL, say } from './texts';
import { t } from './lang';

interface DiaryProps {
  s: Station;
  pages: NoteId[];
  first: number;
  onClose: () => void;
}

/** Listovací denník: vľavo obrázok nálezu, vpravo zápis a čo sme sa vtedy rozhodli. */
export function Diary({ s, pages, first, onClose }: DiaryProps) {
  const [page, setPage] = useState(first);
  const missing = NOTES_TOTAL - pages.length;
  /** Za posledným zápisom je ešte prázdna strana. */
  const last = missing > 0 ? pages.length : pages.length - 1;
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') setPage((n) => Math.max(0, n - 1));
      if (event.key === 'ArrowRight') setPage((n) => Math.min(last, n + 1));
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [last]);

  const id = pages[page];
  const choice = id && s.choices[id];
  const options = id && CARDS[id].options;
  const chosen = options && options.length > 1 && choice !== undefined ? options[choice] : null;
  return (
    <Dialog label={t`Denník`} className="book" onEscape={onClose}>
      <div className="leaf" key={page}>
        <div className="plate">{id && <img src={picture(s, id)} alt="" />}</div>
        <article>
          {id ? (
            <>
              <h2>{NOTES[id].title}</h2>
              <p>{say(s, NOTES[id].text)}</p>
              {chosen && (
                <p className="chosen">
                  {t`Rozhodli sme sa:`} <b>{say(s, chosen.label)}</b>
                </p>
              )}
            </>
          ) : (
            <>
              <h2>{t`Prázdna strana`}</h2>
              <p>{t`Ešte nevieme všetko. Zápisov, ktoré sa dajú nájsť: ${missing}.`}</p>
            </>
          )}
        </article>
      </div>
      <nav aria-label={t`Listovanie`}>
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
          {t`Predošlá`}
        </button>
        <span aria-live="polite">
          {page < pages.length ? `${page + 1} / ${pages.length}` : t`Čo ešte chýba`}
        </span>
        <button type="button" disabled={page === last} onClick={() => setPage(page + 1)}>
          {t`Ďalšia`}
        </button>
        <button type="button" className="main" onClick={onClose}>
          {t`Zavrieť`}
        </button>
      </nav>
    </Dialog>
  );
}
