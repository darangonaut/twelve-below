# Twelve Below

Predtým „Dvanásty“ a „90° South“; priečinok, balík a kľúč uloženia ostali `90-south`.

Budovateľská stratégia: moderná polárna stanica a záhada pod ľadom. Low-poly 3D, plynulý čas s pauzou.
Staršie verzie sú pod tagmi `simulator-v0.1` a `stolovka-v0.2`; `docs/zadanie.html` patrí k prvej a už neplatí.

- `src/game/` je čistý a deterministický: žiadny React, DOM, Three.js, `Math.random` ani systémový čas (stráži ESLint).
  Simulácia ide v pevných krokoch `STEP`.
- Herné čísla sú v `src/game/data.ts`. Po zmene spusti `npm run balance`: opatrný, priemerný aj
  nováčik (`novice`, hrá ako človek pri prvej hre) majú vyhrať takmer vždy, bot, ktorý len vŕta, nikdy.
  Boti sú šikovnejší než ľudia: keď autor povie, že je hra ťažká, uber. Hra sa nesmie zaseknúť bez výhry aj prehry.
  Každá vyhratá hra má mať aspoň 20 minút herného času (želanie autora, stráži to test).
- Každý nedostatok (ľudia, energia, palivo) musí mať viac riešení, nie len ubytovňu a generátor.
  Slúžia na to vylepšenia `UPGRADES`: každá budova jedno z dvoch, od prvého nálezu vo vrte aj druhé za dvojnásobok (`slots`). Test `lean` stráži, že stačí jedna ubytovňa.
- Príbeh má päť častí: 3 signály → vrt po kov → ďalšie 3 signály → tavič → dutina a koniec. Vrstvu drží `layer`.
- Cieľ hry: nájsť výpravu z roku 1958 a priviesť domov všetkých jedenásť. Dole ide čas asi 12 000× pomalšie,
  pre nich prešli dva dni a hučanie je ich spomalený hlas. Nové texty s tým musia sedieť.
  `trust` = koľko ľudí nám verí, toľko ich na konci vyjde. Pred nálezom `knock` hra neprezradí, že niekto žije.
- Po každej desatine vrtu príde nález zo `STORY`. Hra nemá mať dlhé čakanie bez príbehu.
- Zápletka (`PLOT`, medzi nálezmi): zradca z posádky je v každej hre iný, dve stopy (`TRAITS`) ho určia jednoznačne.
  Druhá môže byť nastražená (`planted`): ukazuje na vlastnosť, ktorú zradca nemá, a prezradí to len jej text.
  Hra preto stopy vymenuje, ale záver nenapíše.
  Dvanásty dole je Adam, zradcov brat, ktorého poslal ústav v roku 2003 a drží dvere otvorené.
  Koniec (`hold`) závisí od skorších volieb: kus kovu mimo siete, odpustenie zradcovi, dôvera Adamovi. Voľná cesta je vždy. Cenu klinu (`hinge`) musí hráč poznať aspoň desatinu vrtu pred koncom.
- Každý zápis denníka má obrázok: nález z mapy z `models.ts`, ostatné sú scény v `src/world/pictures.ts`.
- Zostup pod ľad je v `src/game/trek.ts` (ťahový, čas stanice stojí), kreslí ho `src/world/Cave.ts`, ovláda `src/ui/Trek.tsx`.
  Dvojica, v ktorej je zradca, sa vráti s prerezaným lanom; je to druhá cesta, ako ho odhaliť, popri stopách.
  Vyzdvihnutie cieľa niekedy zasype cestu, ktorou prišli (`collapse`), iná musí vždy ostať. Chodby k zatúlaným
  dvojiciam (`STRAY_KINDS`) musia sedieť s textami `STRAY_PLACES`.
- Od 58 % vrtu sa ozývajú zatúlané dvojice (karta `stray`, `RULES.strays`). Zachránení (`asleep`) spia do konca, takže
  nič neprezradia; zaberajú posteľ a rátajú sa medzi zachránených aj bez dôvery. Dajú stanici prácu v druhej polovici.
- Dvojica ponechaná v ľade (`frozen`) sa už zachrániť nedá; pri dverách je `below(s)` ľudí a dôvera viac mať nesmie.
- Na konci vyjde `asleep + min(trust, places)`: dôvera nestačí, treba aj voľných ľudí posádky, ktorí sa o nich postarajú (hráčom to tak treba aj hovoriť, „chýba posteľ“ mätlo). Karta `final` preto povie čísla a dá raz počkať (`doorUntil`). Sklad má strop `RULES.store`,
  lebo hráčom sa v druhej polovici hromadili zásoby a voľby prestali niečo znamenať.
- Úpravy, ktoré hráč spozná, zapíš do `CHANGELOG.md` (želanie autora). Hra ho ukazuje ako Novinky:
  nadpis `## dátum: názov`, pod ním odrážky v jednom riadku, civilne a z pohľadu hráča.
  Preklady patria do `CHANGELOG.cs.md` a `CHANGELOG.en.md`.
  Čo prezrádza dej, začni značkou `(príbeh)`; hra to skryje. Hráčovi už novinky raz pokazili pátranie.
- Ladenie: hru treba zahrať ako človek cez obrazovku, nielen botmi. Potom postrehy, úprava a znova.
- `tests/unit/variety.test.ts` stráži, že vyhrá aj hráč s náhodným vkusom a že sa dá dôjsť k rôznym koncom.
  Zmeny čísel porovnávaj s `REPORT=1` (120 hráčov). Na 40 hráčoch je rozdiel troch výhier náhoda a už raz zmiatol.
- Žiadny opakovateľný zdroj zásob bez klesajúceho výnosu: zabudnutý sklad zaplnil hráčom sklad od 2. kapitoly.
- Okien má byť málo: drobné ponuky (`OFFERS`) čas nezastavia a samy zmiznú. Hráčom vadilo 55 okien za hru.
- Karol, Nina a Oskar prídu raz sami (`TALKS`), medzi prestrihnutými káblami a obvinením, namiesto náhodných príhod.
  Zradca pri tom nechce hovoriť o rodine; je to jemná nápoveda, ostatní hovoria otvorene.
- V poslednej vrstve sa hreje dutina (`airing`, karta `cold`): berie energiu, bez nej klesá dôvera pri každom náleze.
  Dôvod je hrateľnosť: hráči po taviči už nemali prečo stavať a zásoby im ležali.
- Tvrdá voľba (`harden`) niečo stojí aj pri nulovej dôvere a záver (`ending`) hovorí len to, čo sa naozaj stalo.
- Rozhodnutia sú v `src/game/cards.ts`, ich texty v `src/ui/texts.ts`. Každá karta musí mať voľbu zadarmo
  a text musí presne sedieť s následkom.
- Nikto nezomrie, prehra je evakuácia.
- `src/world/` len kreslí stav, nič v ňom nemení. Modely sú z jednoduchých tvarov v `models.ts`, žiadne súbory s grafikou.
  Časti, ktoré sa hýbu, majú meno a neprechádzajú zlučovaním v `Kit.done()`.
- Texty sú v `src/ui/texts.ts` po slovensky, vždy ako `` t`…` `` z `src/ui/lang.ts`. Slovenský text je kľúč do
  `src/ui/translations.json` (`[česky, anglicky]`). Kto text zmení alebo pridá, doplní oba preklady; stráži to
  `tests/unit/lang.test.ts`. Jazyk sa zisťuje raz pri načítaní, preto jeho zmena načíta stránku znova.
- Zmena tvaru `Station`: zvýš `version`. Staré uloženie sa zahodí, alebo sa v `save.ts` doplní, keď pribudli len nové polia.
- Overenie: `npm run typecheck && npm run lint && npm test`, pri zmene vzhľadu aj `npm run test:e2e`
  a pozri snímky v `test-results/`.
- Verejné repo `darangonaut/twelve-below`, hra beží na https://darangonaut.github.io/twelve-below/ (`npm run deploy:pages`). Vetva `stolovka` a tagy starých prototypov sú len lokálne.
