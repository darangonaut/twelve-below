# 90° South

Budovateľská stratégia: moderná polárna stanica a záhada pod ľadom. Low-poly 3D, plynulý čas s pauzou.
Staršie verzie sú pod tagmi `simulator-v0.1` a `stolovka-v0.2`; `docs/zadanie.html` patrí k prvej a už neplatí.

- `src/game/` je čistý a deterministický: žiadny React, DOM, Three.js, `Math.random` ani systémový čas (stráži ESLint).
  Simulácia ide v pevných krokoch `STEP`.
- Herné čísla sú v `src/game/data.ts`. Po zmene spusti `npm run balance`, vypíše, ako rýchlo sa hra dohrá.
- `src/world/` len kreslí stav, nič v ňom nemení. Modely sú z jednoduchých tvarov v `models.ts`, žiadne súbory s grafikou.
  Časti, ktoré sa hýbu, majú meno a neprechádzajú zlučovaním v `Kit.done()`.
- Texty sú v `src/ui/texts.ts`, slovenčina.
- Zmena tvaru `Station`: zvýš `version`, staré uloženie sa zahodí.
- Overenie: `npm run typecheck && npm run lint && npm test`, pri zmene vzhľadu aj `npm run test:e2e`
  a pozri snímky v `test-results/`.
