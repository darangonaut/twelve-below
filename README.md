# Dvanásty

Budovateľská stratégia o polárnej stanici. V marci 1958 tu zmizla výprava jedenástich ľudí.
Nájdi ich, zisti, čo sa stalo pod ľadom, a priveď domov čo najviac z nich. Niekto z tvojej posádky
ti v tom bráni. Jedna hra trvá 20 až 30 minút, hrá sa v prehliadači na počítači aj na mobile, po slovensky.

TypeScript · React · Vite · Three.js · Vitest · Playwright

**Hrať online:** https://darangonaut.github.io/dvanasty/

![Polárna stanica v lete](docs/screenshots/stanica.png)

| Zima bez paliva                                                | Zostup pod ľad                                   |
| -------------------------------------------------------------- | ------------------------------------------------ |
| ![Stanica v zime, generátory stoja](docs/screenshots/zima.png) | ![Chodby pod ľadom](docs/screenshots/zostup.png) |

## Ako hrať

- **Pátraj.** Vysielač zachytí signál, vozidlo privezie nález a laboratórium ukáže, čo to je. Potom sa vŕta a zostupuje do chodieb pod ľadom.
- **Stavaj.** Klikni dole na budovu a potom na mapu. Hotovú budovu vylepšíš jedným z dvoch spôsobov.
- **Udrž teplo.** V zime vrtuľník nelieta a kúri sa viac. Keď teplo klesne na nulu, stanicu treba opustiť.
- **Rozhoduj.** Pri rozhodnutí čas stojí. Komu uveríš a komu pomôžeš, zmení, kto sa na konci vráti.

Ťahanie posúva mapu, koliesko alebo dva prsty približujú, pravé tlačidlo otáča, medzerník je pauza,
Esc zruší stavanie. Hra sa ukladá sama v prehliadači.

## Spustenie

```sh
npm install
npm run dev            # http://localhost:5173
npm run build          # statické súbory v dist/, žiadny backend
npm run deploy:pages   # nasadenie na GitHub Pages (vetva gh-pages)
```

## Testy

```sh
npm test               # pravidlá hry
npm run test:e2e       # hra v prehliadači (macOS, s grafickou kartou)
npm run balance        # úspešnosť botov
```

Novinky sú v [CHANGELOG.md](CHANGELOG.md).
