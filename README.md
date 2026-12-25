# 90° South

Strategická hra v prehliadači o výprave na južný pól v roku 1911. Velíš piatim ľuďom, plánuješ
trasu, sklady a tempo, posádka si rutinu rieši sama. Dosiahnuť pól je iba polovica cesty, treba sa
aj vrátiť.

Zadanie je v [`docs/zadanie.html`](docs/zadanie.html).

TypeScript, React, Vite, Canvas 2D, Zustand, Dexie, Zod, Vitest, Playwright. Bez backendu.

## Spustenie

Treba Node 20.19 alebo novší.

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # statické súbory v dist/
npm run preview
```

## Ako hrať

1. **Príprava.** Vyber miesto pristátia, ľudí, výstroj a zásoby. Predvolená výbava stačí na úspech.
2. **Základňa.** Posádka ju postaví sama, trvá to asi dva dni („Do udalosti“).
3. **Sklady.** V záložke Náklad naplň sane, na mape vyber miesto asi 300 km na juh a pošli tam
   výpravu. Tam postav sklad, nechaj si len zásoby na cestu domov a vráť sa.
4. **Na pól.** Znova naplň sane, v sklade ich doplň a pokračuj. Cez pohorie vedú tri ľadovce,
   každý inak strmý a rozpraskaný.
5. **Domov.** Sleduj pruhy vpravo hore: ako dlho vydržia zásoby a ako ďaleko je to domov.

| Ovládanie                   | Klávesnica            | Myš a dotyk                |
| --------------------------- | --------------------- | -------------------------- |
| Pauza / rýchlosť 1×, 2×, 4× | medzerník / 1, 2, 3   | tlačidlá hore              |
| Do rána / do udalosti       | D / U                 | tlačidlá hore              |
| Výber miesta na mape        | šípky, Enter = pochod | klik, ťuknutie             |
| Posun a priblíženie         | šípky, + a −          | ťahanie, koliesko, 2 prsty |

Hra sa ukladá sama každý herný deň, po každej udalosti a pri zatvorení stránky.

## Overenie

| Príkaz                              | Čo robí                                                 |
| ----------------------------------- | ------------------------------------------------------- |
| `npm run typecheck`, `npm run lint` | TypeScript, ESLint                                      |
| `npm test`                          | jednotkové a integračné testy vrátane celých výprav     |
| `npm run test:e2e`                  | Playwright: celá výprava cez rozhranie, uloženia, mobil |
| `npm run balance`                   | porovná stratégie na 24 mapách (nie je to test)         |

Pred prvým e2e: `npx playwright install chromium`.

## Stavba

- `src/engine/`: deterministická simulácia bez DOM. Tick je 10 herných minút, poradie systémov je
  v `simulation.ts`. Vstupom sú príkazy (`commands.ts`), náhoda ide len z PRNG v stave.
- `src/data/`: herné konštanty a postavy.
- `src/rendering/`: mapa na Canvase.
- `src/ui/`: React, herná slučka (`game.ts`) a všetky texty (`texts.ts`).
- `src/persistence/`: IndexedDB, overenie a migrácie uložení.
