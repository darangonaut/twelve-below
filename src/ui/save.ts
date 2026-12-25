import { newStation, type Station } from '@/game/station';

const KEY = '90-south.stanica';

/** Iná verzia alebo poškodené dáta sa zahodia. */
export function load(): Station | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Station | null;
    if (!s || !Array.isArray(s.buildings)) return null;
    // Odvtedy pribudli len nové polia; chýbajúce dostanú východiskové hodnoty.
    return s.version >= 7 ? { ...newStation(0), ...s, version: 8 } : null;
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
