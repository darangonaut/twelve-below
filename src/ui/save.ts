import { RULES, type UpgradeId } from '@/game/data';
import { newStation, type Building, type Station } from '@/game/station';

const KEY = '90-south.stanica';

/** Iná verzia alebo poškodené dáta sa zahodia. */
export function load(): Station | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Station | null;
    if (!s || !Array.isArray(s.buildings)) return null;
    if (s.version < 7) return null;
    // Odvtedy pribudli polia, ktoré dostanú východiskové hodnoty, a budova mala len jedno vylepšenie.
    for (const b of s.buildings as (Building & { upgrade?: UpgradeId })[])
      b.upgrades ??= b.upgrade ? [b.upgrade] : [];
    const full: Station = { ...newStation(0), ...s, version: 9 };
    // Spiacich dvojíc bývalo viac.
    full.strays = Math.min(full.strays, RULES.strays.length);
    return full;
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
