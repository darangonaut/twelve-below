# 90° South

- Zadanie: `docs/zadanie.html`. Vzor pre štruktúru a štýl: `~/vyvoj/civilis`.
- `src/engine/` je čistý a deterministický: žiadny React, DOM, `Math.random` ani systémový čas (stráži ESLint).
  Nepoužívaj `Math.sin/exp/pow`, medzi prehliadačmi nemusia dať rovnaký výsledok.
- Herné čísla patria do `src/data/balance.ts`. Po ich zmene spusti `npm run balance` a porovnaj stratégie:
  so skladom sa má vrátiť väčšina výprav, bez skladu menšina.
- Engine nepozná texty, len kľúče. Texty sú v `src/ui/texts.ts` (iba slovenčina), nový `LogKey` si tam vynúti TypeScript.
- Zmena tvaru `GameState`: uprav `src/persistence/schema.ts`, zvýš `SCHEMA_VERSION` a doplň migráciu do `MIGRATIONS`.
- Overenie: `npm run typecheck && npm run lint && npm test`, pri zmene UI aj `npm run test:e2e`.
