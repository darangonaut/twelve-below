# 90° South

Budovateľská stratégia: moderná polárna stanica a záhada pod ľadom. Low-poly 3D, plynulý čas s pauzou.
Staršie verzie sú pod tagmi `simulator-v0.1` a `stolovka-v0.2`; `docs/zadanie.html` patrí k prvej a už neplatí.

- `src/game/` je čistý a deterministický: žiadny React, DOM, Three.js, `Math.random` ani systémový čas (stráži ESLint).
  Simulácia ide v pevných krokoch `STEP`.
- Herné čísla sú v `src/game/data.ts`. Po zmene spusti `npm run balance`: opatrný bot má vyhrať takmer vždy,
  priemerný asi v 2 z 3 až 4 z 5 hier, bot, ktorý len vŕta, nikdy. Hra sa nesmie zaseknúť bez výhry aj prehry.
  Každá vyhratá hra má mať aspoň 20 minút herného času (želanie autora, stráži to test).
- Príbeh má päť častí: 3 signály → vrt po kov → ďalšie 3 signály → tavič → dutina a koniec. Vrstvu drží `layer`.
- Rozhodnutia sú v `src/game/cards.ts`, ich texty v `src/ui/texts.ts`. Každá karta musí mať voľbu zadarmo
  a text musí presne sedieť s následkom.
- Nikto nezomrie, prehra je evakuácia.
- `src/world/` len kreslí stav, nič v ňom nemení. Modely sú z jednoduchých tvarov v `models.ts`, žiadne súbory s grafikou.
  Časti, ktoré sa hýbu, majú meno a neprechádzajú zlučovaním v `Kit.done()`.
- Texty sú v `src/ui/texts.ts`, slovenčina.
- Zmena tvaru `Station`: zvýš `version`, staré uloženie sa zahodí.
- Overenie: `npm run typecheck && npm run lint && npm test`, pri zmene vzhľadu aj `npm run test:e2e`
  a pozri snímky v `test-results/`.
