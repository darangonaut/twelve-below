import translations from './translations.json' with { type: 'json' };

/** Názov jazyka je vždy v ňom samom. */
export const LANGUAGES = { sk: 'Slovenčina', cs: 'Čeština', en: 'English' } as const;
export type Language = keyof typeof LANGUAGES;

const KEY = '90-south.jazyk';
const isLanguage = (one: unknown): one is Language => typeof one === 'string' && one in LANGUAGES;

function detect(): Language {
  try {
    const stored = localStorage.getItem(KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // Zakázané úložisko alebo test bez prehliadača.
  }
  if (typeof document === 'undefined') return 'sk';
  const own = navigator.languages.map((one) => one.slice(0, 2)).find(isLanguage);
  return own ?? 'en';
}

export const language = detect();

/** Texty sa skladajú už pri načítaní stránky, preto sa po zmene jazyka načíta znova. */
export function setLanguage(next: Language) {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    return;
  }
  location.reload();
}

const DICTIONARY = translations as unknown as Record<string, [cs: string, en: string]>;

/** Kľúč je slovenský text, hodnoty sú v ňom ako `{0}`, `{1}`. Preklad ich smie prehodiť alebo vynechať. */
export function t(parts: TemplateStringsArray, ...values: (string | number)[]): string {
  const key = parts.reduce((text, part, i) => `${text}{${i - 1}}${part}`);
  const text = language === 'sk' ? key : (DICTIONARY[key]?.[language === 'cs' ? 0 : 1] ?? key);
  return text.replace(/\{(\d+)\}/g, (_, i: string) => String(values[Number(i)]));
}
