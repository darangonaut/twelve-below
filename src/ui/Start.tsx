import { useState } from 'react';
import type { BuildingType } from '@/game/data';
import { Dialog } from './Dialog';
import { News } from './News';
import { LANGUAGES, language, setLanguage, t, type Language } from './lang';

const STEPS: { image: BuildingType; title: string; text: string }[] = [
  {
    image: 'mast',
    title: t`Pátraj`,
    text: t`Vysielač zachytí signál, vozidlo privezie nález a laboratórium ukáže, čo to je. Potom sa vŕta a zostupuje do chodieb pod ľadom.`,
  },
  {
    image: 'habitat',
    title: t`Stavaj`,
    text: t`Klikni dole na budovu a potom na mapu. Hotovú budovu vylepšíš jedným z dvoch spôsobov, vyber ten, čo sa ti hodí.`,
  },
  {
    image: 'generator',
    title: t`Udrž teplo`,
    text: t`V zime vrtuľník nelieta a kúri sa viac. Keď teplo klesne na nulu, stanicu treba opustiť.`,
  },
  {
    image: 'drill',
    title: t`Rozhoduj`,
    text: t`Pri rozhodnutí čas stojí. Komu uveríš a komu pomôžeš, zmení, kto sa na konci vráti.`,
  },
];

interface StartProps {
  images: Record<string, string>;
  /** Je čo dohrať. */
  saved: boolean;
  onContinue: () => void;
  onNew: () => void;
}

export function Start({ images, saved, onContinue, onNew }: StartProps) {
  const [news, setNews] = useState(false);
  const [sure, setSure] = useState(false);
  return (
    <main className="start">
      <div className="pitch">
        <div className="languages" role="group" aria-label="Language">
          {(Object.keys(LANGUAGES) as Language[]).map((one) => (
            <button
              key={one}
              type="button"
              lang={one}
              aria-pressed={one === language}
              onClick={() => one !== language && setLanguage(one)}
            >
              {LANGUAGES[one]}
            </button>
          ))}
        </div>
        <h1>Twelve Below</h1>
        <p className="lead">{t`V marci 1958 tu zmizlo jedenásť ľudí.`}</p>
        <p>
          {t`Nikto nenašiel telá, tábor ani jedinú správu. Postav na tom mieste polárnu stanicu, prevŕtaj sa ľadom a zisti, čo sa im stalo. Ak sa ešte dá, priveď ich domov.`}
        </p>
        <p>
          {t`Po boku máš Evu, jej dedo Anton bol medzi nimi. Lety ti platí ústav, ktorý výpravu kedysi poslal a nerád o nej hovorí. A niekto z tvojej posádky nechce, aby sa ti to podarilo.`}
        </p>
        <div className="go">
          {saved && (
            <button type="button" className="main" onClick={onContinue}>
              {t`Pokračovať`}
            </button>
          )}
          <button
            type="button"
            className={saved ? '' : 'main'}
            onClick={() => (saved ? setSure(true) : onNew())}
          >
            {t`Nová hra`}
            {saved && <small>{t`rozohraná sa zmaže`}</small>}
          </button>
          <button type="button" onClick={() => setNews(true)}>
            {t`Novinky`}
          </button>
        </div>
      </div>
      <section className="how" aria-label={t`Ako sa hrá`}>
        {STEPS.map(({ image, title, text }) => (
          <div key={title}>
            {images[image] ? <img src={images[image]} alt="" /> : <span className="blank" />}
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
        ))}
        <p className="controls">
          {t`Mapu posúvaš ťahaním a približuješ kolieskom alebo dvoma prstami. Pauza je hore, na klávesnici medzerník. Bez zrýchlenia trvá hra 20 až 45 minút a ukladá sa sama.`}
        </p>
      </section>
      {sure && (
        <Dialog label={t`Začať novú hru?`} onEscape={() => setSure(false)}>
          <h2>{t`Začať novú hru?`}</h2>
          <p>{t`Rozohraná stanica sa zmaže a späť sa to vrátiť nedá.`}</p>
          <div className="options">
            <button type="button" className="main" onClick={() => setSure(false)}>
              {t`Nechať rozohranú`}
            </button>
            <button type="button" onClick={onNew}>
              {t`Zmazať a začať novú`}
            </button>
          </div>
        </Dialog>
      )}
      {news && <News onClose={() => setNews(false)} />}
    </main>
  );
}
