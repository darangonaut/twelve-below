import { novice, play, type Style } from './bot';

const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);
/** Odohrá 16 hier a vráti podiel výhier a najkratšiu výhru v minútach. */
export const summary = (style: Style | 'novice') => {
  const games = SEEDS.map((seed) => (style === 'novice' ? novice(seed) : play(seed, style)));
  const won = games.filter((s) => s.over && s.over !== 'lost');
  const times = won.map((s) => Math.round(s.time)).sort((a, b) => a - b);
  if (process.env.BALANCE)
    console.log(
      style,
      `výhry ${won.length}/${SEEDS.length}`,
      'časy',
      times.join(' '),
      '| prehry',
      games
        .filter((s) => s.over === 'lost')
        .map((s) => `${Math.round(s.time)}s/${Math.round(s.drilled * 100)}%`)
        .join(' '),
      '| nedohraté',
      games.filter((s) => !s.over).length,
    );
  return { wins: won.length / SEEDS.length, shortest: Math.min(...times) / 60 };
};
