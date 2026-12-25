import { newStation, type Station } from '@/game/station';

const KEY = '90-south.stanica';

/** Iná verzia alebo poškodené dáta sa zahodia. */
export function load(): Station | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Station | null;
    if (!s || !Array.isArray(s.buildings)) return null;
    // Verzia 7 ešte nemala zostupy; chýbajúce polia dostanú východiskové hodnoty.
    if ((s.version as number) === 7) return { ...newStation(0), ...s, version: 8 };
    return s.version === 8 ? s : null;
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
