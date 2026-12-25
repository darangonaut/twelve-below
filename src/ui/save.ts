import type { State } from '@/game/rules';

const KEY = '90-south.hra';

/** Hra je malá, stačí localStorage. Iná verzia alebo poškodené dáta sa zahodia. */
export function load(): State | null {
  try {
    const state = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null;
    return state?.version === 1 && Array.isArray(state.tiles) && !state.result ? state : null;
  } catch {
    return null;
  }
}

export function save(state: State | null): void {
  try {
    if (state && !state.result) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  } catch {
    // Zakázané úložisko: hra funguje ďalej, len sa neuloží.
  }
}
