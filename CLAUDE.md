# 90° South

Ťahová hra na mape s políčkami pre deti od 12 rokov. Pôvodný simulátor je pod tagom `simulator-v0.1`,
`docs/zadanie.html` patrí k nemu a už neplatí.

- Nikto nezomrie, ani psy. Prehra znamená záchranu.
- Pravidlá sa musia dať pochopiť hraním. Nová vec potrebuje obrázok a jednu vetu v `src/ui/advice.ts`, nie návod.
- `src/game/` je čistý a deterministický: žiadny React, DOM, `Math.random` ani systémový čas (stráži ESLint).
- Herné čísla sú v `src/game/rules.ts`. Po zmene spusti `npm run balance`: bez skladu má bot vyhrať málokedy,
  s jedným či dvoma väčšinou.
- Texty sú v `src/ui/`, slovenčina. Obrázky sú SVG v `src/art/`, žiadne súbory s grafikou.
- Zmena tvaru `State`: zvýš `version`, staré uloženie sa zahodí.
- Overenie: `npm run typecheck && npm run lint && npm test`, pri zmene UI aj `npm run test:e2e`
  a pozri snímky v `test-results/`.
