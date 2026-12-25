import { balance, type Balance } from './balance';
import { candidates, type Candidate } from './candidates';

/** Všetky herné dáta; engine ich dostáva parametrom. */
export interface GameData {
  balance: Balance;
  candidates: Candidate[];
}

export const gameData: GameData = { balance, candidates };
export type { Balance, Candidate };
