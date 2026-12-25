import { canStore, canTake, coldToday, daysHome, maxFood, moveProblem } from '@/game/game';
import { neighbours } from '@/game/map';
import { RULES, type State } from '@/game/rules';
import { daysText } from './texts';

/** Jedna rada, ktorá je práve najdôležitejšia. Nahrádza návod. */
export function advice(s: State): { text: string; urgent?: boolean } {
  const home = daysHome(s);
  const depots = s.tiles.some((t) => t.depot !== null);
  if (s.at === s.base) {
    if (s.day === 1)
      return {
        text: 'Vitaj! Ideme k vlajke na póle. Klikni na svietiace políčko, posunieme sa o jeden deň.',
      };
    if (s.poleReached) return { text: 'Doma!' };
    return depots
      ? { text: 'Sane sú zase plné. V sklade nás čaká jedlo, môžeme vyraziť na pól.' }
      : { text: 'Sane sú zase plné. Skús cestou nechať sklad s jedlom.' };
  }
  if (s.food === 0)
    return { text: 'Nemáme čo jesť a každý deň nám bude zima. Rýchlo k jedlu!', urgent: true };
  if (home !== null && home >= s.food && !canTake(s))
    return {
      text: `Domov je to ${daysText(home)} a jedla máme na ${daysText(s.food)}. ${depots ? 'Musíme cez sklad.' : 'Radšej sa otočme.'}`,
      urgent: true,
    };
  if (s.weather === 'blizzard')
    return { text: 'Vánica! V stane je bezpečne, zajtra to môže byť lepšie.' };
  if (neighbours(s.at).every((t) => moveProblem(s, t)))
    return { text: 'Psy už nevládzu. Utáborme sa.' };
  if (s.warmth <= 2) return { text: 'Je nám zima. V tábore sa zohrejeme.', urgent: true };
  if (canTake(s) && s.food < maxFood(s) - 2) return { text: 'Tu máme sklad. Zoberme si jedlo!' };
  if (s.tomorrow === 'blizzard' && coldToday(s) < 2)
    return { text: 'Zajtra príde vánica. Rozmysli si, kde ju prečkáme.' };
  if (s.poleReached) return { text: 'Pól je náš! Teraz ešte domov, kým svieti slnko.' };
  if (!depots && s.day > 3 && canStore(s))
    return {
      text: `Na pól a späť jedlo nestačí. Nechajme tu sklad po ${RULES.store} jedlá a vráťme sa pre ďalšie.`,
    };
  if (!s.tiles.some((t) => t.seen && t.find))
    return { text: 'Pod mrakmi je neznáma krajina. Kam pôjdeme, tam sa rozjasní.' };
  return { text: 'Trblietavé políčka skrývajú objavy. Oplatí sa zájsť pozrieť.' };
}
