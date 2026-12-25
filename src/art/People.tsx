import type { HeroId } from '@/game/rules';

const LOOK: Record<HeroId, { coat: string; dark: string; hair: string; skin: string }> = {
  olav: { coat: '#2f7fd6', dark: '#1f5da6', hair: '#d98b3a', skin: '#f6c9a4' },
  runa: { coat: '#8a4fd0', dark: '#6635a3', hair: '#f4d06a', skin: '#f9d3b4' },
  emil: { coat: '#2f9e6e', dark: '#1f7550', hair: '#4a2f23', skin: '#d99c70' },
  tonka: { coat: '#e24a33', dark: '#ad3020', hair: '#2b2233', skin: '#efb98f' },
};

/** Hlava v kapucni s kožušinou; `mood` mení ústa. */
export function Portrait({ hero, mood = 'happy' }: { hero: HeroId; mood?: 'happy' | 'worried' }) {
  const c = LOOK[hero];
  return (
    <svg viewBox="-60 -62 120 124" aria-hidden="true">
      <path d="M-54 62Q-52 22 0 20Q52 22 54 62Z" fill={c.coat} />
      <path d="M-6 24h12v38h-12z" fill={c.dark} />
      <circle r="46" cy="-8" fill={c.coat} />
      <circle r="38" cy="-5" fill="#fff4e3" />
      <circle r="38" cy="-5" fill="none" stroke="#e3cfae" strokeWidth="5" strokeDasharray="7 6" />
      <ellipse rx="28" ry="29" cy="-3" fill={c.skin} />
      {hero === 'olav' && (
        <path d="M-27 2Q-26 28 0 31Q26 28 27 2Q18 15 0 13T-27 2Z" fill={c.hair} />
      )}
      {hero === 'emil' && (
        <path d="M-17 12Q-8 5 0 10Q8 5 17 12Q8 17 0 14Q-8 17 -17 12Z" fill={c.hair} />
      )}
      <path
        d={
          hero === 'tonka'
            ? 'M-28 -6Q-26 -36 2 -33Q28 -30 28 -6Q14 -12 8 -22Q-6 -8 -28 -6Z'
            : 'M-27 -8Q-24 -34 0 -33Q24 -34 27 -8Q12 -22 0 -20Q-12 -22 -27 -8Z'
        }
        fill={c.hair}
      />
      {hero === 'runa' && (
        <path
          d="M-26 -4Q-38 16 -28 34M26 -4Q38 16 28 34"
          fill="none"
          stroke={c.hair}
          strokeWidth="9"
          strokeLinecap="round"
        />
      )}
      <circle cx="-10" cy="-3" r="3.6" fill="#24335f" />
      <circle cx="10" cy="-3" r="3.6" fill="#24335f" />
      <circle cx="-18" cy="7" r="5" fill="#f08a6c" opacity=".45" />
      <circle cx="18" cy="7" r="5" fill="#f08a6c" opacity=".45" />
      <path
        d={mood === 'happy' ? 'M-9 16Q0 25 9 16Z' : 'M-7 21Q0 15 7 21'}
        fill={mood === 'happy' ? '#fff' : 'none'}
        stroke="#7a3326"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Dog({ color, dark }: { color: string; dark: string }) {
  return (
    <g className="dog">
      <path
        className="legs"
        d="M-13 4L-16 17M-8 5L-6 17M8 5L6 17M13 4L17 16"
        stroke={dark}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M-15 -4Q-28 -8 -25 -20Q-19 -12 -11 -9Z" fill={color} />
      <ellipse rx="17" ry="9" fill={color} />
      <path d="M-10 5Q0 9 12 4Q4 12 -10 5Z" fill="#fff" />
      <circle cx="18" cy="-9" r="9" fill={color} />
      <path d="M12 -15L13 -26L19 -17ZM19 -17L25 -25L25 -13Z" fill={dark} />
      <path d="M20 -9Q32 -9 31 -4Q26 0 18 -2Z" fill="#fff" />
      <circle cx="31" cy="-6" r="2.2" fill="#1b2747" />
      <circle cx="20" cy="-11" r="1.8" fill="#1b2747" />
      <path d="M9 -7L12 4" stroke="#e24a33" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

/** Záprah smerom doprava. `load` 0–1 = ako plné sú sane. */
export function Sled({ hero, load = 1, dogs = 2 }: { hero: HeroId; load?: number; dogs?: number }) {
  const c = LOOK[hero];
  return (
    <g>
      <ellipse cx="6" cy="18" rx="76" ry="7" fill="#6f8fc4" opacity=".35" />
      <path
        d={`M-12 2Q18 8 ${dogs > 2 ? 88 : 62} 2`}
        fill="none"
        stroke="#7b5230"
        strokeWidth="2.5"
      />
      <path
        d="M-72 14H-18Q-6 14 -4 2"
        fill="none"
        stroke="#8b4a22"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M-62 14V4M-42 14V4M-24 14V4M-68 4H-14"
        stroke="#b56a34"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {load > 0 && <path d="M-46 2V-16H-18V2Z" fill="#c98a4b" />}
      {load > 0.35 && <path d="M-42 -16Q-32 -30 -22 -16Z" fill="#ffc62e" />}
      {load > 0.7 && <path d="M-49 -16h9v-10h-9z" fill="#2f9e6e" />}
      <g transform="translate(-62 -20)">
        <path d="M-10 24V-2Q-10 -12 0 -12T10 -2V24Z" fill={c.coat} />
        <path d="M2 -2L18 8" stroke={c.dark} strokeWidth="7" strokeLinecap="round" />
        <circle cy="-20" r="12" fill={c.coat} />
        <circle cx="3" cy="-19" r="8.5" fill="#fff4e3" />
        <circle cx="4" cy="-19" r="6.5" fill={c.skin} />
        <circle cx="7" cy="-20" r="1.5" fill="#24335f" />
      </g>
      <g transform="translate(18 2)">
        <Dog color="#7c8db5" dark="#4c5c87" />
      </g>
      <g transform="translate(60 2)">
        <Dog color="#b87a4a" dark="#82502b" />
      </g>
      {dogs > 2 && (
        <g transform="translate(102 2)">
          <Dog color="#eef3ff" dark="#9aabd0" />
        </g>
      )}
    </g>
  );
}

export const Tent = () => (
  <g transform="translate(-34 0)">
    <path d="M-34 16L0 -36L34 16Z" fill="#ff9d2e" />
    <path d="M0 -36L34 16H12Z" fill="#d9741a" />
    <path d="M-10 16L0 -14L10 16Z" fill="#6b3410" />
    <path d="M-6 16L0 -2L6 16Z" fill="#ffe28a" />
  </g>
);
