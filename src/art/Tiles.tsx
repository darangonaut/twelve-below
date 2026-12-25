import type { FindId, Kind } from '@/game/rules';

export const TILE_W = 112;
export const TILE_H = 88;
const W = TILE_W / 2;
const H = TILE_H / 2;
const DEPTH = 16;
/** Šesťuholník sklonený dozadu ako doska stolovej hry. */
export const HEX = `M0 ${-H}L${W} ${-H / 2}V${H / 2}L0 ${H}L${-W} ${H / 2}V${-H / 2}Z`;
const SIDE = `M${-W} ${H / 2}L0 ${H}L${W} ${H / 2}V${H / 2 + DEPTH}L0 ${H + DEPTH}L${-W} ${H / 2 + DEPTH}Z`;

const TOP: Record<Kind, string> = {
  snow: 'url(#snow)',
  glacier: 'url(#ice)',
  crevasse: 'url(#snow)',
  mountain: 'url(#snow)',
  sea: 'url(#sea)',
};

function Mountain({ variant }: { variant: number }) {
  const flip = variant % 2 ? -1 : 1;
  return (
    <g transform={`scale(${flip} ${1 + (variant % 3) * 0.12})`}>
      <ellipse cx="6" cy="20" rx="48" ry="13" fill="#6f8fc4" opacity=".28" />
      <path d="M-46 18L-22 -34L-8 -16L-2 18Z" fill="#7d8fc9" />
      <path d="M-22 -34L-8 -16L-2 18L-16 18Z" fill="#5a6bab" />
      <path d="M-30 -17L-22 -34L-13 -22L-18 -15L-23 -19Z" fill="#fff" />
      <path d="M-24 22L10 -62L48 20Z" fill="#8c9dd6" />
      <path d="M10 -62L48 20L16 22L4 -14Z" fill="#5d6db0" />
      <path d="M0 -38L10 -62L21 -38L14 -43L9 -35L5 -43Z" fill="#fff" />
      <path d="M10 -62L21 -38L14 -43Z" fill="#cfdcf7" />
    </g>
  );
}

export function TileArt({ kind, variant }: { kind: Kind; variant: number }) {
  return (
    <>
      <path
        d={SIDE}
        fill={kind === 'sea' ? '#1f6fa8' : kind === 'glacier' ? '#4fb0dc' : '#9db8e6'}
      />
      <path
        d={HEX}
        fill={TOP[kind]}
        stroke={kind === 'sea' ? '#58b4e0' : '#c9daf5'}
        strokeWidth="1.5"
      />
      {kind === 'snow' && (
        <g fill="none" stroke="#c3d5f3" strokeWidth="3" strokeLinecap="round">
          <path
            d={
              variant % 2
                ? 'M-34 -4q12 -8 26 0M4 16q14 -8 30 0'
                : 'M-10 -18q14 -8 28 0M-32 12q12 -7 24 0'
            }
          />
        </g>
      )}
      {kind === 'glacier' && (
        <g>
          <path d="M-40 10L-20 -8L4 2L26 -14L44 -6L40 12L12 26L-14 20Z" fill="#8fdaf3" />
          <path
            d="M-40 10L-20 -8L4 2L26 -14L44 -6"
            fill="none"
            stroke="#fff"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M-20 -8L-24 14M4 2L6 24M26 -14L28 16"
            stroke="#4fb0dc"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      )}
      {kind === 'crevasse' && (
        <g>
          <path
            d="M-46 4L-26 -4L-10 6L8 -6L26 4L46 -6L40 6L24 14L8 6L-8 18L-26 8Z"
            fill="#2c4f9e"
          />
          <path
            d="M-46 4L-26 -4L-10 6L8 -6L26 4L46 -6"
            fill="none"
            stroke="#fff"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M-20 -22l14 5l10 -6"
            fill="none"
            stroke="#5f83cc"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      )}
      {kind === 'mountain' && <Mountain variant={variant} />}
      {kind === 'sea' && (
        <g>
          <path
            d="M-30 -10q8 -6 16 0t16 0M-8 18q8 -6 16 0t16 0"
            fill="none"
            stroke="#9fe0f7"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {variant % 2 === 0 && <path d="M-26 8l12 -9l18 3l4 8l-16 6z" fill="#f4faff" />}
        </g>
      )}
    </>
  );
}

export function Cloud({ variant }: { variant: number }) {
  return (
    <g className="cloud" transform={`translate(${(variant % 5) - 2} ${(variant % 3) - 1})`}>
      <path d={SIDE} fill="#7093d6" />
      <path d={HEX} fill="#9db9ec" />
      <g fill="#c3d5f7">
        <ellipse cx="-24" cy="4" rx="33" ry="22" />
        <ellipse cx="22" cy="8" rx="36" ry="22" />
      </g>
      <ellipse cx="0" cy="-10" rx="35" ry="22" fill="#e3edfd" />
    </g>
  );
}

export const Sparkle = () => (
  <g className="sparkle" fill="#ffc62e" stroke="#fff" strokeWidth="2.5">
    <path d="M0 -40Q3 -23 19 -20Q3 -17 0 0Q-3 -17 -19 -20Q-3 -23 0 -40Z" />
    <path d="M25 -7Q26 0 32 2Q26 4 25 11Q24 4 18 2Q24 0 25 -7Z" />
  </g>
);

export const Base = () => (
  <g>
    <ellipse cx="4" cy="16" rx="44" ry="12" fill="#6f8fc4" opacity=".35" />
    <path d="M-36 -12H22V18H-36Z" fill="#d9503c" />
    <path d="M22 -12L40 -18V10L22 18Z" fill="#a93527" />
    <path d="M-42 -10L-28 -36H28L46 -18L40 -14L24 -10Z" fill="#fff" />
    <path d="M28 -36L46 -18L24 -10Z" fill="#d3e0f8" />
    <path d="M-14 0H0V18H-14Z" fill="#5c2119" />
    <path d="M-31 -4h11v11h-11zM6 -4h11v11h-11z" fill="#ffd968" stroke="#fff" strokeWidth="2" />
    <path d="M12 -50h8v16h-8z" fill="#64748f" />
    <g className="smoke" fill="#fff">
      <circle cx="17" cy="-58" r="6" />
      <circle cx="22" cy="-68" r="8" />
    </g>
  </g>
);

export const Pole = () => (
  <g>
    <ellipse cx="0" cy="14" rx="26" ry="9" fill="#6f8fc4" opacity=".35" />
    <path d="M-14 14Q0 0 14 14Z" fill="#fff" />
    <path d="M-3 12V-74H3V12Z" fill="#e8f0ff" />
    <path d="M-3 -4h6v14h-6zM-3 -32h6v14h-6zM-3 -60h6v14h-6z" fill="#e24a33" />
    <path
      className="flag"
      d="M3 -74Q20 -84 34 -74T62 -74V-42Q48 -34 34 -42T3 -42Z"
      fill="#ffc62e"
    />
    <circle cx="0" cy="-78" r="6" fill="#ffe28a" stroke="#d99a00" strokeWidth="2" />
  </g>
);

export const Depot = ({ food }: { food: number }) => (
  <g transform="translate(26 4)">
    <path d="M-16 -4h26v18h-26z" fill="#b97a3f" />
    <path d="M10 -4l8 -6v18l-8 6z" fill="#8b5628" />
    <path d="M-16 -4l8 -6h26l-8 6z" fill="#e0a566" />
    <path d="M-3 -8v-32h3v32z" fill="#5c4029" />
    <path d="M0 -40l22 7l-22 8z" fill="#2f9e6e" />
    <circle cx="2" cy="7" r="11" fill="#fff" />
    <text x="2" y="12" textAnchor="middle" fontSize="15" fontWeight="700" fill="#24386b">
      {food}
    </text>
  </g>
);

/** Obrázok objavu; na mape malý, na karte veľký. */
export function FindArt({ id }: { id: FindId }) {
  switch (id) {
    case 'penguins':
      return (
        <g>
          {[
            [-44, 0, 1],
            [0, 8, 1.3],
            [44, 2, 0.95],
          ].map(([x, y, scale]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
              <ellipse cx="0" cy="34" rx="20" ry="5" fill="#6f8fc4" opacity=".4" />
              <path d="M-20 4Q-27 18 -22 26L-15 18M20 4Q27 18 22 26L15 18" fill="#1e2b50" />
              <ellipse cx="0" cy="6" rx="19" ry="28" fill="#24335f" />
              <ellipse cx="0" cy="11" rx="13" ry="21" fill="#fff" />
              <circle cx="0" cy="-20" r="13" fill="#24335f" />
              <path d="M-11 -14Q-7 -5 0 -6Q7 -5 11 -14Q6 -10 0 -10T-11 -14Z" fill="#ffc62e" />
              <circle cx="-5" cy="-22" r="2.6" fill="#fff" />
              <circle cx="5" cy="-22" r="2.6" fill="#fff" />
              <path d="M-4 -17h8l-4 6z" fill="#f28a2e" />
              <path d="M-13 32h10M3 32h10" stroke="#f28a2e" strokeWidth="5" strokeLinecap="round" />
            </g>
          ))}
        </g>
      );
    case 'fishing':
      return (
        <g>
          <ellipse cx="0" cy="24" rx="62" ry="17" fill="#fff" />
          <ellipse cx="0" cy="24" rx="48" ry="11" fill="#1f6fa8" />
          <path
            d="M-60 6L-4 -58L0 16"
            fill="none"
            stroke="#8b5628"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <g transform="translate(30 -14) rotate(-28)">
            <path d="M-32 0Q-8 -22 20 0Q-8 22 -32 0Z" fill="#ff9450" />
            <path d="M16 0L36 -14V14Z" fill="#e8702b" />
            <path d="M-8 -11Q0 0 -8 11" fill="none" stroke="#fff" strokeWidth="3" />
            <circle cx="-20" cy="-3" r="3.5" fill="#24335f" />
          </g>
        </g>
      );
    case 'crate':
      return (
        <g>
          <ellipse cx="0" cy="34" rx="58" ry="11" fill="#6f8fc4" opacity=".4" />
          <path d="M-44 -8H30V34H-44Z" fill="#c98a4b" />
          <path d="M30 -8L50 -20V20L30 34Z" fill="#96602f" />
          <path d="M-44 6H30M-44 20H30" stroke="#96602f" strokeWidth="3" />
          <path d="M-34 -8l6 -26h20l4 26z" fill="#e24a33" />
          <path d="M-8 -8l4 -34h12l4 34z" fill="#5c3522" />
          <path d="M12 -8v-22h22v14z" fill="#ffd968" />
          <path d="M-54 -2L-44 -8H30L38 -2Z" fill="#fff" />
        </g>
      );
    case 'cave':
      return (
        <g>
          <path d="M-84 40Q-76 -56 0 -62T84 40Z" fill="#bfe9fa" />
          <path d="M-62 40Q-54 -36 0 -42T62 40Z" fill="#5cbfe8" />
          <path d="M-42 40Q-36 -16 0 -22T42 40Z" fill="#23579f" />
          <path d="M-46 -8l6 26l6 -34zM30 -20l8 32l8 -22zM-14 -38l6 24l8 -26z" fill="#eefaff" />
          <path d="M-8 40Q-12 22 0 14Q12 22 8 40Z" fill="#ff9d2e" />
          <path d="M-4 40Q-5 30 0 25Q5 30 4 40Z" fill="#ffe28a" />
        </g>
      );
    case 'meteorite':
      return (
        <g>
          <path d="M20 -8L88 -72L48 -2Z" fill="#ffc62e" opacity=".55" />
          <path d="M14 -10L70 -52L42 0Z" fill="#ff8a3c" opacity=".7" />
          <ellipse cx="0" cy="30" rx="60" ry="14" fill="#a8c0ec" />
          <path d="M-36 14L-22 -20L10 -26L36 -6L38 18L12 34H-20Z" fill="#3b3550" />
          <path d="M-22 -20L10 -26L36 -6L8 0Z" fill="#5d5478" />
          <ellipse cx="-12" cy="14" rx="8" ry="6" fill="#2a253c" />
          <ellipse cx="14" cy="16" rx="6" ry="5" fill="#2a253c" />
        </g>
      );
    case 'fossil':
      return (
        <g>
          <ellipse cx="0" cy="36" rx="60" ry="11" fill="#6f8fc4" opacity=".4" />
          <path d="M-54 28L-46 -28L-6 -46L44 -34L56 22L20 38H-30Z" fill="#a08f86" />
          <path d="M-46 -28L-6 -46L44 -34L4 -26Z" fill="#c2b3aa" />
          <path d="M0 28Q-32 6 0 -26Q32 6 0 28Z" fill="#6c5c55" />
          <path
            d="M0 26V-20M0 14L-11 4M0 14L11 4M0 0L-9 -8M0 0L9 -8"
            stroke="#c2b3aa"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      );
    case 'aurora':
      return (
        <g fill="none" strokeLinecap="round">
          <path
            d="M-90 -10Q-50 -60 -10 -24T86 -44"
            stroke="#53e6a4"
            strokeWidth="26"
            opacity=".65"
          />
          <path d="M-84 -26Q-44 -76 0 -42T80 -64" stroke="#7af0d8" strokeWidth="14" opacity=".8" />
          <path d="M-80 12Q-40 -30 0 0T84 -16" stroke="#b07af0" strokeWidth="16" opacity=".5" />
        </g>
      );
    case 'whale':
      return (
        <g>
          <path
            className="smoke"
            d="M-26 -34Q-40 -64 -54 -52M-26 -34Q-12 -64 2 -52M-26 -34V-66"
            fill="none"
            stroke="#bfeaff"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M-74 22Q-72 -28 -14 -28Q36 -26 54 -4Q64 -26 86 -30Q84 -6 66 6Q56 34 -6 36Z"
            fill="#3c6fc0"
          />
          <path d="M-74 22Q-40 14 4 26Q30 28 48 20Q34 36 -6 36Z" fill="#e6f2ff" />
          <circle cx="-48" cy="4" r="4" fill="#fff" />
          <circle cx="-48" cy="4" r="2" fill="#1b2747" />
          <path d="M-92 32q12 -9 24 0t24 0t24 0t24 0t24 0t24 0t24 0v18h-168z" fill="#1f8ac4" />
        </g>
      );
  }
}
