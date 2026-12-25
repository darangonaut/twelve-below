import { useEffect, useRef } from 'react';
import { moveProblem } from '@/game/game';
import { columnOf, neighbours, rowOf } from '@/game/map';
import { RULES, type State } from '@/game/rules';
import { Sled, Tent } from '@/art/People';
import { Ranges } from '@/art/Scene';
import { sky } from '@/art/sky';
import { Base, Cloud, Depot, HEX, Pole, Sparkle, TILE_H, TILE_W, TileArt } from '@/art/Tiles';
import { KINDS } from './texts';

const HORIZON = 150;
const WIDTH = (RULES.columns + 0.5) * TILE_W + 40;
const HEIGHT = HORIZON + 60 + RULES.rows * TILE_H * 0.75 + 60;

const centre = (tile: number): [number, number] => [
  20 + TILE_W / 2 + columnOf(tile) * TILE_W + (rowOf(tile) % 2) * (TILE_W / 2),
  HORIZON + 60 + TILE_H / 2 + rowOf(tile) * TILE_H * 0.75,
];
const at = (tile: number) => `translate(${centre(tile).join(' ')})`;

interface Props {
  state: State;
  /** Kam sú sane otočené. */
  facing: 1 | -1;
  camping: boolean;
  onTile: (tile: number) => void;
}

export function Board({ state, facing, camping, onTile }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [x] = centre(state.at);
  const near = new Set(state.card || state.result ? [] : neighbours(state.at));
  const dusk = (state.day - 1) / RULES.days;
  const [top, middle, low] = sky(dusk);

  // Na úzkej obrazovke sa mapa posúva za saňami.
  useEffect(() => {
    const box = scroller.current!;
    const target = (x / WIDTH) * box.scrollWidth - box.clientWidth / 2;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ left: target, behavior: still ? 'auto' : 'smooth' });
  }, [x]);

  return (
    <div className="board" ref={scroller}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label="Mapa Antarktídy">
        <defs>
          <filter id="glow" x="-10%" y="-80%" width="120%" height="260%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <linearGradient id="sky" x2="0" y2="1">
            <stop stopColor={top} />
            <stop offset=".6" stopColor={middle} />
            <stop offset="1" stopColor={low} />
          </linearGradient>
          <linearGradient id="snow" x2="0" y2="1">
            <stop stopColor="#fff" />
            <stop offset="1" stopColor="#e6eefc" />
          </linearGradient>
          <linearGradient id="ice" x2="0" y2="1">
            <stop stopColor="#d3f4fd" />
            <stop offset="1" stopColor="#a4e0f5" />
          </linearGradient>
          <linearGradient id="sea" x2="0" y2="1">
            <stop stopColor="#4db4e2" />
            <stop offset="1" stopColor="#2b8fc9" />
          </linearGradient>
        </defs>
        {/* Krajina presahuje okraj, aby na širokej obrazovke nevznikli pruhy. */}
        <path d={`M${-WIDTH} -999H${WIDTH * 2}V1H${-WIDTH}Z`} fill={top} />
        <path d={`M${-WIDTH} 0H${WIDTH * 2}V${HORIZON + 40}H${-WIDTH}Z`} fill="url(#sky)" />
        <circle
          className="sun"
          cx={WIDTH * (0.08 + dusk * 0.84)}
          cy={44 + dusk * dusk * 92}
          r="30"
          fill="#fff3bf"
        />
        {dusk > 0.55 && (
          <g className="aurora" fill="none" strokeLinecap="round" opacity={(dusk - 0.55) * 1.6}>
            <path
              d={`M${-WIDTH} 60Q${-WIDTH / 2} 10 0 62T${WIDTH} 50T${WIDTH * 2} 60`}
              stroke="#53e6a4"
              filter="url(#glow)"
              strokeWidth="34"
            />
            <path
              d={`M${-WIDTH} 34Q${-WIDTH / 2} -16 0 36T${WIDTH} 24T${WIDTH * 2} 34`}
              stroke="#b07af0"
              filter="url(#glow)"
              strokeWidth="18"
            />
          </g>
        )}
        <g transform={`translate(${-WIDTH} 0)`}>
          <Ranges width={WIDTH * 3} y={HORIZON + 6} />
        </g>
        <path d={`M${-WIDTH} ${HORIZON}H${WIDTH * 2}V${HEIGHT + 999}H${-WIDTH}Z`} fill="#86a6e3" />
        {state.tiles.map((tile, i) => {
          const variant = (i * 7 + state.seed) % 11;
          const next = near.has(i) && tile.seen;
          const problem = next ? moveProblem(state, i) : null;
          const open = next && tile.kind !== 'mountain' && tile.kind !== 'sea';
          return (
            <g key={i} transform={at(i)}>
              {tile.seen ? (
                <TileArt kind={tile.kind} variant={variant} />
              ) : (
                <Cloud variant={variant} />
              )}
              {open && (
                <path
                  className={problem ? 'target off' : 'target'}
                  d={HEX}
                  role="button"
                  tabIndex={0}
                  data-tile={i}
                  aria-label={`Ísť na políčko: ${i === state.pole ? 'južný pól' : i === state.base ? 'základňa' : tile.find ? 'objav' : KINDS[tile.kind]}, stĺpec ${columnOf(i) + 1}, rad ${rowOf(i) + 1}`}
                  onClick={() => onTile(i)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    onTile(i);
                  }}
                />
              )}
              <g pointerEvents="none">
                {i === state.base && <Base />}
                {i === state.pole && <Pole />}
                {tile.seen && tile.find && <Sparkle />}
                {tile.depot !== null && <Depot food={tile.depot} />}
              </g>
            </g>
          );
        })}
        <g
          className="sled"
          style={{ transform: `translate(${x}px, ${centre(state.at)[1]}px)` }}
          pointerEvents="none"
        >
          {camping && (
            <g transform="translate(4 -6)">
              <Tent />
            </g>
          )}
          <g transform={`translate(0 6) scale(${facing * 0.85} .85)`}>
            <Sled hero={state.hero} load={state.food / 20} />
          </g>
        </g>
      </svg>
    </div>
  );
}
