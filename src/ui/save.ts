import type { Station } from '@/game/station';

const KEY = '90-south.stanica';

/** Iná verzia alebo poškodené dáta sa zahodia. */
export function load(): Station | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Station | null;
    return s?.version === 3 && Array.isArray(s.buildings) ? s : null;
  } catch {
    return null;
  }
}

export function save(s: Station): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Zakázané úložisko: hra funguje ďalej, len sa neuloží.
  }
}
