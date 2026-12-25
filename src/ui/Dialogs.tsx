import { useEffect, useRef, type ReactNode } from 'react';
import { stars } from '@/game/game';
import { RULES, type Action, type Card, type OptionId, type State } from '@/game/rules';
import { BigScene, CardScene } from '@/art/Scene';
import { EVENTS, FINDS, OPTION_COST, RESULTS, daysText, optionText } from './texts';

export function Modal({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  // Karta čaká na voľbu: Escape ju nesmie zavrieť (Chrome pri druhom Escape `cancel` obíde).
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.preventDefault();
      }}
    >
      {children}
    </dialog>
  );
}

function content(card: Card): { title: string; text: string; fact?: string; reward?: string } {
  if (card.type === 'find') return FINDS[card.id];
  if (card.type === 'event') return EVENTS[card.id];
  if (card.type === 'pole')
    return {
      title: 'Južný pól!',
      text: 'Sme na najjužnejšom mieste Zeme. Odtiaľto vedú všetky cesty na sever.',
      fact: 'Prvý sem 14. decembra 1911 prišiel Roald Amundsen. Tiež na psích záprahoch.',
      reward: 'teraz treba domov',
    };
  return card.ok
    ? {
        title: 'Podarilo sa!',
        text: 'Psy sa rozbehli, sane preleteli a pristáli na druhej strane.',
      }
    : {
        title: 'Tesne vedľa',
        text: `Sme na druhej strane, ale časť nákladu spadla do trhliny. Prišli sme o ${RULES.jumpLoss} jedlá.`,
      };
}

export function CardDialog({ state, act }: { state: State; act: (action: Action) => void }) {
  const card = state.card!;
  const { title, text, fact, reward } = content(card);
  const options: OptionId[] =
    card.type !== 'event' ? [] : card.id === 'crevasse' ? ['careful', 'jump'] : ['wait', 'hurry'];
  return (
    <Modal label={title}>
      <CardScene card={card} hero={state.hero} dusk={(state.day - 1) / RULES.days} />
      <div className="card-body">
        <h2>{title}</h2>
        <p>{text}</p>
        {fact && (
          <p className="fact">
            <b>Vieš, že…</b> {fact}
          </p>
        )}
        {card.type === 'event' ? (
          <div className="options">
            {options.map((option) => (
              <button key={option} type="button" onClick={() => act({ type: 'choose', option })}>
                {optionText(card.id, option)}
                <small>{OPTION_COST[option]}</small>
              </button>
            ))}
          </div>
        ) : (
          <button type="button" className="main" autoFocus onClick={() => act({ type: 'close' })}>
            Ideme ďalej
            {reward && <small>{reward}</small>}
          </button>
        )}
      </div>
    </Modal>
  );
}

const Star = ({ on }: { on: boolean }) => (
  <svg viewBox="-26 -26 52 52" aria-hidden="true">
    <path
      d="M0 -23L7 -8L23 -6L11 5L14 21L0 13L-14 21L-11 5L-23 -6L-7 -8Z"
      fill={on ? '#ffc62e' : '#d5dff2'}
      stroke={on ? '#e09a00' : '#b4c3e2'}
      strokeWidth="3"
      strokeLinejoin="round"
    />
  </svg>
);

export function ResultDialog(props: { state: State; onAgain: () => void; onNew: () => void }) {
  const { state, onAgain, onNew } = props;
  const { title, text } = RESULTS[state.result!];
  const won = stars(state);
  const goals = [
    [won.pole, 'Dosiahnuť južný pól'],
    [won.home, 'Vrátiť sa domov'],
    [won.finds, `Nájsť aspoň ${RULES.findsForStar} objavy (máš ${state.found.length})`],
  ] as const;
  return (
    <Modal label={title}>
      <BigScene hero={state.hero} dusk={(state.day - 1) / RULES.days} />
      <div className="card-body">
        <h2>{title}</h2>
        <p>
          {text} Výprava trvala {daysText(state.day - 1)}.
        </p>
        <ul className="stars">
          {goals.map(([on, label]) => (
            <li key={label} className={on ? 'won' : ''}>
              <Star on={on} />
              {label}
              <span className="sr">{on ? 'splnené' : 'nesplnené'}</span>
            </li>
          ))}
        </ul>
        <div className="options">
          <button type="button" className="main" onClick={onNew}>
            Nová mapa
          </button>
          <button type="button" onClick={onAgain}>
            Skúsiť tú istú mapu
          </button>
        </div>
      </div>
    </Modal>
  );
}
