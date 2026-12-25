import Dexie, { type EntityTable } from 'dexie';
import type { GameState } from '@/engine';
import { parseState } from './schema';

export const SLOTS = ['auto', 'slot-1', 'slot-2', 'slot-3'] as const;
export type SlotId = (typeof SLOTS)[number];

export interface SaveInfo {
  id: SlotId;
  savedAt: string;
  tick: number;
  alive: number;
  poleReached: boolean;
}

interface SaveRecord extends SaveInfo {
  /** Surový stav; platný je až po `parseState`. */
  state: unknown;
}

class SaveDatabase extends Dexie {
  saves!: EntityTable<SaveRecord, 'id'>;
  constructor(name: string) {
    super(name);
    this.version(1).stores({ saves: 'id' });
  }
}

export class SaveService {
  private readonly db: SaveDatabase;
  constructor(name = '90-south') {
    this.db = new SaveDatabase(name);
  }

  /** Stav sa pred zápisom overí, aby chybný neprepísal posledné dobré uloženie. */
  async save(id: SlotId, state: GameState, savedAt: string): Promise<void> {
    await this.db.saves.put({
      id,
      savedAt,
      tick: state.tick,
      alive: state.crew.filter((m) => m.alive).length,
      poleReached: state.stats.poleTick !== null,
      state: parseState(state),
    });
  }

  async load(id: SlotId): Promise<GameState | null> {
    const record = await this.db.saves.get(id);
    return record ? parseState(record.state) : null;
  }

  async list(): Promise<SaveInfo[]> {
    const records = await this.db.saves.toArray();
    return records.map(({ id, savedAt, tick, alive, poleReached }) => ({
      id,
      savedAt,
      tick,
      alive,
      poleReached,
    }));
  }

  async remove(id: SlotId): Promise<void> {
    await this.db.saves.delete(id);
  }
}

const UNLOAD_KEY = '90-south.unload';

/**
 * Synchrónna záloha pri zatváraní stránky: zápis do IndexedDB by prehliadač
 * v `pagehide` nemusel dokončiť.
 */
export function writeUnloadBackup(state: GameState): void {
  try {
    localStorage.setItem(UNLOAD_KEY, JSON.stringify(state));
  } catch {
    // Plné alebo zakázané úložisko: ostáva posledné automatické uloženie.
  }
}

/** Novšia z dvojice automatické uloženie / záloha pri zatvorení. */
export async function restoreLatest(service: SaveService): Promise<GameState | null> {
  let backup: GameState | null = null;
  try {
    const json = localStorage.getItem(UNLOAD_KEY);
    if (json) backup = parseState(JSON.parse(json));
  } catch {
    // Poškodená záloha sa ignoruje, automatické uloženie je samostatné.
  }
  if (backup) return backup;
  return service.load('auto');
}

/** Záloha platí len do ďalšieho úspešného automatického uloženia. */
export function clearUnloadBackup(): void {
  try {
    localStorage.removeItem(UNLOAD_KEY);
  } catch {
    // Nedostupné úložisko: nie je čo mazať.
  }
}
