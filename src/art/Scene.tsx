import type { Card, HeroId, Weather } from '@/game/rules';
import { Sled, Tent } from './People';
import { sky } from './sky';
import { FindArt, Pole } from './Tiles';

/** Vrstvy vzdialených hôr; `width` a výška horizontu podľa použitia. */
export const Ranges = ({ width, y }: { width: number; y: number }) => {
  const ridge = (step: number, height: number, seed: number) => {
    let d = `M0 ${y}`;
    for (let x = 0, i = 0; x <= width; x += step, i++) {
      const tall = 0.55 + (((i * 7 + seed) * 11) % 9) / 20;
      d += `L${x} ${y - height * 0.2}L${x + step * 0.55} ${y - height * tall}`;
    }
    return `${d}L${width} ${y}Z`;
  };
  return (
    <>
      <path d={ridge(66, 84, 3)} fill="#a9bdf0" opacity=".65" />
      <path d={ridge(48, 52, 8)} fill="#d6e2fb" opacity=".9" />
    </>
  );
};

function Subject({ card, hero }: { card: Card; hero: HeroId }) {
  if (card.type === 'pole')
    return (
      <>
        <g transform="translate(330 200) scale(1.5)">
          <Pole />
        </g>
        <g transform="translate(150 214) scale(1.15)">
          <Sled hero={hero} load={0.5} />
        </g>
      </>
    );
  if (card.type === 'find')
    return (
      <>
        <g
          transform={
            card.id === 'aurora'
              ? 'translate(250 100) scale(2.4 1.5)'
              : 'translate(320 180) scale(1.1)'
          }
        >
          <FindArt id={card.id} />
        </g>
        <g transform="translate(112 226) scale(.95)">
          <Sled hero={hero} />
        </g>
      </>
    );
  const crack = card.type === 'jump' || card.id === 'crevasse';
  return (
    <>
      {crack && (
        <g>
          <path d="M276 172L300 200L284 226L312 280H396L372 236L388 206L352 170Z" fill="#1d3b85" />
          <path d="M276 172L300 200L284 226L312 280" fill="none" stroke="#8fdaf3" strokeWidth="9" />
          <path d="M352 170L388 206L372 236L396 280" fill="none" stroke="#fff" strokeWidth="6" />
        </g>
      )}
      <g
        transform={
          card.type === 'jump' && card.ok
            ? 'translate(330 136) rotate(-9)'
            : card.type === 'event' && card.id === 'sled'
              ? 'translate(220 208) rotate(7) scale(1.3)'
              : 'translate(140 216) scale(1.1)'
        }
      >
        <Sled hero={hero} load={card.type === 'jump' && !card.ok ? 0.3 : 1} />
      </g>
      {card.type === 'jump' && !card.ok && (
        <g fill="#c98a4b">
          <path d="M316 214h22v18h-22z" transform="rotate(18 327 223)" />
          <path d="M340 246h18v15h-18z" transform="rotate(-24 349 253)" />
        </g>
      )}
      {card.type === 'event' && card.id === 'lostDog' && (
        <g>
          <path d="M340 190q60 -40 160 -8v98h-190z" fill="#eaf1fd" />
          <text x="410" y="120" fontSize="30" fontWeight="700" fill="#24386b">
            Haf!
          </text>
          <path d="M386 160l5 -20l12 12zM408 152l12 -14l2 20z" fill="#82502b" />
          <circle cx="404" cy="166" r="16" fill="#b87a4a" />
        </g>
      )}
      {card.type === 'event' && card.id === 'fog' && (
        <g fill="#fff" opacity=".72">
          <ellipse cx="330" cy="190" rx="190" ry="40" />
          <ellipse cx="170" cy="236" rx="210" ry="30" />
          <ellipse cx="410" cy="130" rx="150" ry="34" />
        </g>
      )}
    </>
  );
}

/** Obrázok na karte udalosti. */
export function CardScene({ card, hero, dusk }: { card: Card; hero: HeroId; dusk: number }) {
  const [top, middle, low] = sky(card.type === 'find' && card.id === 'aurora' ? 1 : dusk);
  return (
    <svg
      className="scene"
      viewBox="0 0 500 270"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="cardSky" x2="0" y2="1">
          <stop stopColor={top} />
          <stop offset=".45" stopColor={middle} />
          <stop offset=".75" stopColor={low} />
        </linearGradient>
      </defs>
      <path d="M0 0H500V270H0Z" fill="url(#cardSky)" />
      <Ranges width={500} y={176} />
      <path d="M0 168Q130 150 260 170T500 160V270H0Z" fill="#f6faff" />
      <path d="M0 226Q150 206 300 232T500 222V270H0Z" fill="#dbe7fb" />
      <Subject card={card} hero={hero} />
    </svg>
  );
}

/** Obrázok na konci hry a na úvode; `width` 1000 je široký pás. */
export function BigScene({
  hero,
  dusk,
  width = 500,
}: {
  hero: HeroId;
  dusk: number;
  width?: number;
}) {
  const [top, middle, low] = sky(dusk);
  const mid = width / 2;
  return (
    <svg
      className="scene"
      viewBox={`0 0 ${width} 270`}
      aria-hidden="true"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <linearGradient id="bigSky" x2="0" y2="1">
          <stop stopColor={top} />
          <stop offset=".45" stopColor={middle} />
          <stop offset=".75" stopColor={low} />
        </linearGradient>
      </defs>
      <path d={`M0 0H${width}V270H0Z`} fill="url(#bigSky)" />
      <circle cx={mid + 130} cy={66 + dusk * 60} r="22" fill="#fff3bf" />
      <Ranges width={width} y={176} />
      <path d={`M0 168Q${mid / 2} 150 ${mid} 170T${width} 160V270H0Z`} fill="#f6faff" />
      <path d={`M0 226Q${mid / 2} 206 ${mid} 226T${width} 222V270H0Z`} fill="#dbe7fb" />
      <g transform={`translate(${mid - 40} 200) scale(1.2)`}>
        <Sled hero={hero} dogs={3} />
      </g>
      <g transform={`translate(${mid + 210} 196) scale(1.2)`}>
        <Tent />
      </g>
    </svg>
  );
}

export function WeatherIcon({ weather }: { weather: Weather }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      {weather === 'sun' && (
        <g>
          <path
            d="M24 3v7M24 38v7M3 24h7M38 24h7M9 9l5 5M34 34l5 5M39 9l-5 5M14 34l-5 5"
            stroke="#ffb01f"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="24" cy="24" r="10" fill="#ffc62e" />
        </g>
      )}
      {weather === 'wind' && (
        <path
          d="M4 17H28a6 6 0 1 0 -6 -6M4 26H38a6 6 0 1 1 -6 6M4 35H20a5 5 0 1 1 -5 5"
          fill="none"
          stroke="#5b8fd8"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      )}
      {weather === 'blizzard' && (
        <g>
          <path d="M12 27a9 9 0 0 1 1 -18a12 12 0 0 1 22 2a8 8 0 0 1 1 16z" fill="#6474b8" />
          <g fill="#5b8fd8">
            <circle cx="12" cy="34" r="3" />
            <circle cx="24" cy="33" r="3" />
            <circle cx="36" cy="34" r="3" />
            <circle cx="18" cy="42" r="3" />
            <circle cx="30" cy="42" r="3" />
          </g>
        </g>
      )}
    </svg>
  );
}
