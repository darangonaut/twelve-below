import { t } from './lang';
import { freight, clues } from '@/game/station';
import { strayTime, below, doorless, frozen, knockTrust, places } from '@/game/cards';
import {
  TREK,
  type Explorer,
  stockLeft,
  nextPair,
  handsFree,
  warmFound,
  warmth,
  type Passage,
  type Target,
  type RoomKind,
  type Trek,
  type TrekNews,
  stepCost,
  wayBack,
} from '@/game/trek';
import type { CardId } from '@/game/cards';
import {
  RULES,
  SPECS,
  type BuildingType,
  type Cargo,
  SIGNALS,
  isDrop,
  type NoteId,
  type Suspect,
  type Trait,
  type UpgradeId,
  SUSPECTS,
  DEPTH,
  EXPEDITION,
  type SiteId,
} from '@/game/data';
import {
  crew,
  drillStop,
  fuelUse,
  nextFind,
  idleVehicle,
  power,
  repairCost,
  ready,
  season,
  solved,
  searching,
  storm,
  winterExtra,
  stormExtra,
  upgraded,
  type PlaceProblem,
  type Station,
} from '@/game/station';

export const BUILDINGS: Record<BuildingType, { name: string; text: string }> = {
  hq: { name: t`Veliteľstvo`, text: t`Srdce stanice. Bývajú tu prví štyria ľudia.` },
  pad: {
    name: t`Heliport`,
    text: t`Každých ${RULES.supplyEvery} sekúnd sem priletí vrtuľník. Pokazený heliport prijme len polovicu nákladu.`,
  },
  generator: {
    name: t`Generátor`,
    text: t`Vyrába najviac energie. Páli len toľko paliva, koľko nepokryjú turbíny.`,
  },
  turbine: {
    name: t`Veterná turbína`,
    text: t`Energia bez paliva a bez obsluhy. V búrke dá len polovicu.`,
  },
  workshop: { name: t`Dielňa`, text: t`Priebežne opravuje opotrebenie všetkých budov.` },
  mast: {
    name: t`Vysielač`,
    text: t`Hľadá signály a zhodené zásoby v okolí. Počas búrky nepočuje nič.`,
  },
  lab: { name: t`Laboratórium`, text: t`Skúma všetko, čo vozidlá privezú.` },
  habitat: {
    name: t`Ubytovňa`,
    text: t`Miesto pre štyroch ďalších ľudí. V zime a v búrke berie viac energie, spolu až 3.`,
  },
  garage: { name: t`Garáž`, text: t`Pridá ďalšie pásové vozidlo.` },
  drill: { name: t`Vrtná veža`, text: t`Prevŕta sa ľadom. Musí stáť hneď vedľa anomálie.` },
  melter: {
    name: t`Tavič`,
    text: t`Roztaví to, na čo vrták nestačí. Stojí hneď vedľa anomálie a žerie veľa energie.`,
  },
};

export const PLACE_PROBLEMS: Record<PlaceProblem, string> = {
  material: t`Chýba materiál. Ďalší privezie vrtuľník.`,
  crew: t`Nemá tu kto pracovať. Postav ubytovňu.`,
  taken: t`Tu už niečo stojí alebo tadiaľ vedie chodník.`,
  terrain: t`Tu je svah, stavať sa dá len na rovine.`,
  anomaly: t`Toto patrí hneď vedľa anomálie.`,
};

export const UPGRADES: Record<UpgradeId, { name: string; effect: string }> = {
  command: { name: t`Lôžka navyše`, effect: t`posádka má o 2 ľudí viac` },
  insulated: { name: t`Hrubšie steny`, effect: t`bez energie stanica chladne o polovicu pomalšie` },
  lights: { name: t`Svetlá na pristátie`, effect: t`vrtuľník lieta aj v zime` },
  bigger: { name: t`Väčší sklad`, effect: t`každý let privezie o 40 % viac` },
  eco: { name: t`Úsporný motor`, effect: t`spáli o polovicu menej paliva` },
  turbo: { name: t`Silnejší motor`, effect: t`+3 energie, ale vie spáliť viac paliva` },
  stormproof: { name: t`Odolné lopatky`, effect: t`v búrke dá plný výkon` },
  blades: { name: t`Dlhšie lopatky`, effect: t`+2 energie` },
  auto: { name: t`Automatika`, effect: t`nepotrebuje žiadnych ľudí` },
  reach: { name: t`Silnejší prijímač`, effect: t`hľadá o 60 % rýchlejšie` },
  optics: { name: t`Lepší mikroskop`, effect: t`skúma o 60 % rýchlejšie` },
  floor: { name: t`Ďalšie poschodie`, effect: t`miesto pre 2 ľudí navyše` },
  warm: { name: t`Tepelná izolácia`, effect: t`nepotrebuje žiadnu energiu, ani v zime` },
  engine: { name: t`Rýchlejšie motory`, effect: t`vozidlá jazdia o 60 % rýchlejšie` },
  spares: { name: t`Sklad dielov`, effect: t`všetky opravy stoja polovicu` },
  damper: { name: t`Tlmiče`, effect: t`otrasy sú o 40 % slabšie` },
  saver: { name: t`Úspora tepla`, effect: t`potrebuje o 2 energie menej` },
};

export const MARKERS: Record<SiteId, string> = {
  cache: t`Slabý signál`,
  wreck: t`Kovový odraz`,
  shard: t`Teplé miesto`,
  camp: t`Zhasnuté svetlo`,
  antenna: t`Cudzie vysielanie`,
  pod: t`Tlkot pod snehom`,
  anomaly: t`Anomália`,
  dropWest: t`Zhodený materiál`,
  dropEast: t`Zhodené palivo`,
};

/** Text, ktorý môže závisieť od toho, čo sa v hre stalo. */
type Text = string | ((s: Station) => string);
export const say = (s: Station, text: Text) => (typeof text === 'string' ? text : text(s));

const NAMES: Record<Suspect, string> = { karol: t`Karol`, nina: t`Nina`, oskar: t`Oskar` };
const traitor = (s: Station) => NAMES[s.traitor];
const TRACES: Record<Trait, { find: string; short: string; fake: string; doubt: string }> = {
  left: {
    find: t`Káble sú prestrihnuté zľava a kliešte nechali odtlačok naopak. Takto ich drží len ľavák.`,
    short: t`kliešte držal ľavák`,
    fake: t`Uprostred chodby ležia kliešte pre ľaváka, úhľadne, rukoväťou ku dverám. Námraza pod nimi je neporušená. Neodhodil ich tam nikto v behu, niekto ich tam položil.`,
    doubt: t`kliešte pre ľaváka ležali úhľadne uprostred chodby`,
  },
  night: {
    find: t`Dvere si pamätajú každú kartu. O tretej ráno ich otvorila karta, ktorú má len nočná služba.`,
    short: t`dvere o tretej otvorila karta nočnej služby`,
    fake: t`V zápisníku služieb je nočná smena podčiarknutá červeným. Služba bola pred týždňom, ale atrament sa ešte rozmazáva. Niekto to podčiarkol až dnes.`,
    doubt: t`nočnú smenu v zápisníku niekto podčiarkol čerstvým atramentom`,
  },
  smoke: {
    find: t`Za stenou je v snehu čerstvý ohorok. Kto tam stál, stál tam dlho a fajčil.`,
    short: t`pri stene stál niekto, kto fajčí`,
    fake: t`Na poličke pri vysielači leží ohorok. Je celý, čistý a studený, popol nikde. Nikto ho tu nefajčil.`,
    doubt: t`ohorok na poličke bol čistý a bez popola`,
  },
};
const ROSTER: Record<Suspect, string> = {
  karol: t`mechanik, ľavák, nefajčí, slúžil v noci`,
  nina: t`lekárka, praváčka, fajčí, slúžila v noci`,
  oskar: t`spojár, ľavák, fajčí, slúžil cez deň`,
};
export const EXPLORER: Record<Explorer, { name: string; skill: string }> = {
  eva: { name: t`Eva`, skill: t`rozumie hlasom v ľade` },
  karol: { name: t`Karol`, skill: t`zával ho nestojí teplo navyše` },
  nina: { name: t`Nina`, skill: t`+2 teplo na začiatku` },
  oskar: { name: t`Oskar`, skill: t`zistí, čo je o miestnosť ďalej` },
};
export const RELICS: Record<Target, { name: string; effect: string }> = {
  reactor: { name: t`Starý generátor`, effect: t`+4 energie natrvalo, bez paliva` },
  spring: { name: t`Teplý prameň`, effect: t`kúrenie v zime stojí oveľa menej energie` },
  bunks: { name: t`Kajuty výpravy`, effect: t`miesto pre 3 ľudí navyše` },
  robot: { name: t`Údržbársky robot`, effect: t`opravuje budovy ako ďalšia dielňa` },
  braces: { name: t`Oceľové výstuhy`, effect: t`otrasy sú o polovicu slabšie` },
  tape: { name: t`Nahrávka z tábora`, effect: t`z výpravy nám uveria ďalší dvaja` },
  people: { name: t`Spiaca dvojica`, effect: t`dvaja z výpravy budú v bezpečí na stanici` },
  stock: { name: t`Zabudnutý sklad`, effect: t`zásoby, zakaždým polovica predošlých` },
};
export const ROOMS: Record<RoomKind, { name: string; hint: string }> = {
  entrance: { name: t`Výťah hore`, hint: t`koniec zostupu` },
  hall: { name: t`Prázdna sieň`, hint: '' },
  crates: { name: t`Debny`, hint: t`+${TREK.crates} mat.` },
  barrels: { name: t`Sudy`, hint: t`+${TREK.barrels} pal.` },
  warm: { name: t`Teplý výver`, hint: '' },
  rubble: { name: t`Zával`, hint: t`za ním +${TREK.behindRubble} mat.` },
  gap: {
    name: t`Trhlina`,
    hint: t`+${TREK.behindGap} mat., v ${TREK.fall * 100} % pád o ${TREK.fallHeat}`,
  },
  voice: { name: t`Hlas v ľade`, hint: '' },
  relic: { name: t`Cieľ`, hint: t`cieľ zostupu` },
};
/** Čo ešte môže zohriať výpravu; radí len to, čo naozaj vystačí. */
export function help(lack: number, stove: boolean, nurse: boolean) {
  const heat = stove ? 0 : TREK.stoveHeat;
  const care = nurse ? 0 : TREK.nurse;
  if (heat >= lack && care >= lack) return t`Pomôžu kachle alebo Nina.`;
  if (heat >= lack) return t`Pomôžu kachle.`;
  if (care >= lack) return t`Pomôže Nina.`;
  if (heat + care >= lack && heat > 0 && care > 0) return t`Pomôžu len kachle spolu s Ninou.`;
  return t`Zachráni ich len teplý výver.`;
}

/** Čo hráč vie o miestnosti vopred; s človekom na rukách sa zásoby neberú. */
export const roomHint = (trek: Trek, kind: RoomKind) => {
  if (kind === 'warm') return t`zohreje o ${warmth(warmFound(trek))}`;
  if (handsFree(trek)) return ROOMS[kind].hint;
  if (kind === 'gap') return t`v ${TREK.fall * 100} % pád o ${TREK.fallHeat}`;
  return ['crates', 'barrels', 'rubble'].includes(kind) ? '' : ROOMS[kind].hint;
};
/** Trhlina, v ktorej by po páde už nemali teplo na návrat. */
export const deadly = (trek: Trek, id: number) => {
  const { kind, visited, links } = trek.rooms[id]!;
  if (kind !== 'gap' || visited) return false;
  const back = Math.min(
    ...links.filter((one) => trek.rooms[one]!.visited).map((at) => wayBack({ ...trek, at }) + 1),
  );
  return trek.heat - stepCost(trek, id) - TREK.fallHeat < back;
};
export const PASSAGES: Record<Passage, string> = {
  calm: t`Sonda hlási pokojné chodby.`,
  rubble: t`Sonda hlási chodby plné závalov. Zíde sa niekto, kto ich vie prejsť.`,
  gaps: t`Sonda hlási samé trhliny. Zíde sa teplo navyše.`,
};
export const NEWS: Record<TrekNews, (trek: Trek) => string> = {
  start: () => t`Výťah ich spustil do tmy. Svetlo dosiahne len do vedľajších miestností.`,
  hall: () => t`Nič, len ich vlastné kroky.`,
  crates: () => t`Našli debny: +${TREK.crates} materiálu.`,
  barrels: () => t`Plné sudy: +${TREK.barrels} paliva.`,
  warm: (trek) => t`Zo skaly ide para. Zohriali sa: +${warmth(warmFound(trek) - 1)} teplo.`,
  rubble: (trek) =>
    t`Prekopali sa závalom. ${handsFree(trek) ? t`Za ním bolo ${TREK.behindRubble} materiálu.` : t`Zásoby za ním nechali, ruky majú plné.`}`,
  cleared: (trek) =>
    t`Karol našiel cestu pomedzi balvany. ${handsFree(trek) ? t`Za nimi bolo ${TREK.behindRubble} materiálu.` : t`Zásoby za nimi nechali, ruky majú plné.`}`,
  gap: (trek) =>
    handsFree(trek)
      ? t`Trhlinu preskočili a na druhej strane našli ${TREK.behindGap} materiálu.`
      : t`Trhlinu preskočili. Materiál za ňou nechali, ruky majú plné.`,
  fell: (trek) =>
    t`Doska praskla. Vyliezli mokrí: −${TREK.fallHeat} teplo.${handsFree(trek) ? t` Materiál za trhlinou však majú.` : ''}`,
  voice: () => t`Eva priložila ucho k ľadu a dlho hovorila. Hučanie na chvíľu stíchlo.`,
  silence: () => t`V ľade niečo hučí. Bez Evy tomu nikto nerozumie.`,
  collapse: () => t`Ľad sa pohol a chodba, ktorou prišli, sa zasypala. Domov musia inadiaľ.`,
  full: () => t`Na zásoby už nemajú voľné ruky.`,
  relic: (trek) =>
    trek.target === 'people'
      ? t`Našli ich. Sú studení, ale dýchajú. Teraz ich treba dostať hore.`
      : t`Majú to! ${RELICS[trek.target].name}. Teraz už len naspäť.`,
  back: () => t`Tu už boli.`,
  rope: () => t`Lano za nimi je prerezané. Museli liezť po ľade: −${TREK.rope} teplo.`,
};
/** Čo o zradcovi hovoria zostupy. */
export const evidenceText = (s: Station) => {
  if (s.exposed) return '';
  const pairs = (cut: boolean) =>
    [
      ...new Set(
        s.evidence
          .filter((one) => one.cut === cut)
          .map(({ team }) =>
            team
              .map((one) => EXPLORER[one].name)
              .sort()
              .join(t` a `),
          ),
      ),
    ].join(', ');
  return [
    pairs(true) && t`Niekto prerezal lano, keď išli: ${pairs(true)}.`,
    pairs(false) && t`S celým lanom sa vrátili: ${pairs(false)}. Zradca však neškodí zakaždým.`,
  ]
    .filter(Boolean)
    .join('\n');
};

/** Čo stojí tvrdá voľba; sedí s `harden` v cards.ts. */
const less = (rest: (loss: string) => string) => (s: Station) =>
  rest(
    s.trust > 0
      ? t`jeden človek nám prestane veriť`
      : t`dole nám už neverí nikto a jeden z našich na 40 sekúnd odmietne pracovať`,
  );
/** Nová dôvera; keď nám už veria všetci dole, voľba to musí priznať. */
const more =
  (rest: (gain: string) => string, gain = t`uverí nám ďalší človek`) =>
  (s: Station) =>
    rest(
      s.trust >= below(s)
        ? t`ďalší otras bude slabší, lebo nás výprava varuje (veria nám už všetci)`
        : gain,
    );

/** Dvojice, ktoré zablúdili od dverí. */
const STRAYS = [t`Jozef a Ladislav`, t`Oľga a Emil`];
/** Kde ktorá dvojica zaspala; sedí s miestnosťami v `STRAY_KINDS`. */
const STRAY_PLACES = [
  t`Nie všetci ostali pokope. Sonda našla dvoch v bočnej chodbe, spia opretí o seba. Chceli sa prekopať von sami, cesta k nim je samý zával.`,
  t`Títo dvaja ostali kúsok od dverí. Pod chodbou sú trhliny, strop praská a len čo ich zdvihneme, cesta za nami sa zasype.`,
];

/** Čo vieme o zradcovi. Závery necháva na hráča, stopa môže byť nastražená. */
const known = (s: Station) =>
  [traits(s), s.evidence.length > 0 && t`Pri zostupoch:\n${evidenceText(s)}`]
    .filter(Boolean)
    .join('\n');
const traits = (s: Station) =>
  s.traces === 0
    ? t`Priamu stopu ešte nemáme.`
    : t`Stopy: ${clues(s)
        .slice(0, s.traces)
        .map((trait, i) => TRACES[trait][i === 1 && s.planted ? 'doubt' : 'short'])
        .join('; ')}.`;

export const NOTES: Record<NoteId, { title: string; text: Text }> = {
  crew: {
    title: t`Traja podozriví`,
    text: (s) =>
      t`Von sa vtedy dostali len traja ľudia.\n${SUSPECTS.map((id) => `${NAMES[id]}: ${ROSTER[id]}`).join('\n')}\nKto škodí tu hore, bude škodiť aj pri zostupoch pod ľad.${s.evidence.length > 0 ? `\n${evidenceText(s)}` : ''}`,
  },
  trace1: { title: t`Prvá stopa`, text: (s) => TRACES[clues(s)[0]!].find },
  trace2: { title: t`Druhá stopa`, text: (s) => TRACES[clues(s)[1]!][s.planted ? 'fake' : 'find'] },
  brother: {
    title: t`Priznanie`,
    text: (s) =>
      t`„Áno, robím to pre ústav,“ povie ${traitor(s)}. „O tých ľuďoch vedia od začiatku. V roku 2003 poslali dole môjho brata Adama, aby dvere zavrel. Sľúbili, že mi ho vrátia, ak vás zastavím.“`,
  },
  cache: {
    title: t`Debny z roku 1958`,
    text: t`Zásoby stratenej výpravy, nedotknuté. V denníku vedúcej Ireny je posledná veta: „Ľad pod táborom v noci hučí. Zajtra ideme dole.“`,
  },
  wreck: {
    title: t`Opustené vozidlo`,
    text: t`Pásy sú zamrznuté, ale kľúč ostal v zapaľovaní. Jedenásť ľudí jednoducho vystúpilo a odišlo pešo. V kabíne je mapa s krížikom juhovýchodne od nás.`,
  },
  shard: {
    title: t`Kus kovu`,
    text: t`Nemá zvary ani stopy po nástrojoch. A je o jedenásť stupňov teplejší než ľad, v ktorom ležal.`,
  },
  camp: {
    title: t`Tábor bez ľudí`,
    text: t`Stany stoja, akoby ich opustili pred hodinou, a kachle sú ešte vlažné. Na stole je rozohraná partia šachu. V kalendári je posledný preškrtnutý deň 2. marec 1958.`,
  },
  antenna: {
    title: t`Hučanie je hlas`,
    text: t`Stará anténa mieri dole, do ľadu, a jej záznamník nahráva hučanie už desiatky rokov. Eva nahrávku pustila dvanásťtisíckrát rýchlejšie a všetci stíchli. Je to muž. Počíta do troch a znova od začiatku.`,
  },
  pod: {
    title: t`Zavretá schránka`,
    text: t`Je veľká ako auto a na veku má kriedou napísané: „Pre tých, čo prídu po nás. Neotvárať, kým nezaklopeme.“ Kov je ten istý, na akom sa zastavil náš vrták.`,
  },
  glove: {
    title: t`Rukavica v ľade`,
    text: t`Uprostred ľadového jadra je zamrznutá rukavica. V podšívke sú vyšité písmená A. B. Eva ich spoznala hneď. Vyšívala ich jej babka.`,
  },
  steps: {
    title: t`Schody`,
    text: t`Vedľa vrtu sú v ľade vysekané schody, široké akurát pre jedného. Stopy na nich vedú len dole. Jedenásť párov a jeden navyše, z topánok, aké sa v roku 1958 ešte nerobili.`,
  },
  lamp: {
    title: t`Lampa, ktorá svieti`,
    text: t`V bočnej chodbe visí petrolejka a horí. Nikto z nás ju nezapálil. Podľa hladiny petroleja svieti asi dva dni.`,
  },
  knock: {
    title: t`Niekto klope`,
    text: t`Tavič na chvíľu stíchol a vtedy sme to počuli. Tri údery do kovu, ticho, tri údery. Medzi prvým a druhým ubehlo dvadsať minút.`,
  },
  slow: {
    title: t`Hodiny dole meškajú`,
    text: t`Spustili sme do vrtu hodinky. Hore prešla hodina, na nich neprešla ani sekunda. Pre výpravu dole je stále marec 1958. Zišli tam predvčerom.`,
  },
  list: {
    title: t`Zoznam mien`,
    text: t`V otvore bola plechovka s papierom. Jedenásť mien, jedlo na tri dni a dole veta: „Nevŕtajte naplno, všetko sa tu trasie.“ Odteraz ich každý otras pri vŕtaní naplno vystraší.`,
  },
  photo: {
    title: t`Kamera ich vidí`,
    text: t`Stoja v kruhu a pozerajú hore do nášho svetla. Eva ich počíta tretíkrát a vždy jej vyjde o jedného viac, než by ich tam malo byť. Ten navyše stojí bokom a opiera sa o dvere.`,
  },
  cable: {
    title: t`Počujeme ich`,
    text: t`Spustili sme dole mikrofón a dva dni skladali jednu vetu. Je od Antona, Evinho deda. „Ako dlho sme preč? Včera tu hore ešte nikto nebol.“`,
  },
  door: {
    title: t`Dvere sa zatvárajú rýchlejšie`,
    text: t`Hučanie sa zrýchľuje, lebo čas dole dobieha ten náš. Keď sa stretnú, dvere sa zavrú navždy. Tam dole im začína byť zima.`,
  },
  anomaly: {
    title: t`Všetko ukazuje na jedno miesto`,
    text: t`Mapa, hučanie aj teplo smerujú do tej istej doliny na juhovýchode. Pod ľadom je niečo okrúhle a veľké ako celá naša základňa.`,
  },
};

export const CARGO_NAMES: Record<Cargo, string> = {
  material: t`Materiál`,
  fuel: t`Palivo`,
  both: t`Oboje`,
};
export const cargoText = (s: Station, cargo: Cargo) => {
  const { material, fuel } = freight(s, cargo);
  return [material && t`${Math.round(material)} materiálu`, fuel && t`${Math.round(fuel)} paliva`]
    .filter(Boolean)
    .join(t` a `);
};

/** Prečo sa voľba, ktorá chce ľudí, nedá vybrať. */
const idle = (s: Station, people: number) =>
  crew(s).free < people ? t` (nemáme voľných ľudí)` : '';
/** Zradca o svojom bratovi nehovorí. Je to jemná nápoveda, keď je druhá stopa nastražená. */
const photo = (s: Station, one: Suspect, open: string, shut: string) =>
  s.traitor === one ? shut : open;

interface CardText {
  title: Text;
  text: Text;
  options: { label: Text; effect: Text }[];
}
export const NOTES_TOTAL = Object.keys(NOTES).length;
const found = (id: NoteId) => ({ title: NOTES[id].title, text: NOTES[id].text });

export const CARDS: Record<CardId, CardText> = {
  cache: {
    ...found('cache'),
    options: [
      { label: t`Rozobrať debny`, effect: t`+25 materiálu` },
      { label: t`Preštudovať denníky`, effect: t`vysielač hľadá o 60 % rýchlejšie` },
    ],
  },
  wreck: {
    ...found('wreck'),
    options: [
      { label: t`Opraviť vozidlo`, effect: t`−20 materiálu, budeme mať o vozidlo viac` },
      { label: t`Odčerpať nádrž`, effect: t`+30 paliva` },
    ],
  },
  shard: {
    ...found('shard'),
    options: [
      {
        label: t`Zapojiť ho do siete`,
        effect: t`+4 energie natrvalo, ale otrasy budú o polovicu silnejšie`,
      },
      { label: t`Zamknúť do olovenej skrine`, effect: t`teraz nič, neskôr sa môže zísť` },
    ],
  },
  anomaly: {
    ...found('anomaly'),
    options: [{ label: t`Pripraviť vrt`, effect: t`odomkne vrtnú vežu` }],
  },
  camp: {
    ...found('camp'),
    options: [
      {
        label: t`Vziať kachle`,
        effect: t`veliteľstvo aj ubytovne potrebujú v zime o 1 energiu menej`,
      },
      { label: t`Odčerpať nádrže`, effect: t`+35 paliva` },
    ],
  },
  antenna: {
    ...found('antenna'),
    options: [
      {
        label: t`Nechať anténu stáť`,
        effect: t`začujeme aj počasie: búrky poškodia budovy o tretinu menej`,
      },
      { label: t`Rozobrať anténu`, effect: t`+40 materiálu` },
    ],
  },
  pod: {
    ...found('pod'),
    options: [
      {
        label: t`Otvoriť schránku`,
        effect: (s) =>
          t`+70 materiálu${s.material + 70 > RULES.store ? (s.material >= RULES.store ? t` (sklad je plný, prepadne)` : t` (do skladu sa zmestí len ${Math.floor(RULES.store - s.material)})`) : ''}, ale príde silný otras a niekto si to zapamätá`,
      },
      { label: t`Nechať ju zavretú`, effect: t`nič sa nezmení` },
    ],
  },
  metal: {
    title: t`Vrták narazil na kov`,
    text: t`Pod prvou vrstvou ľadu je hladká platňa a vrták z nej odškrabol len malú vzorku. V tej istej chvíli sa v okolí ozvali tri nové signály.`,
    options: [
      { label: t`Vzorku si nechať`, effect: t`laboratórium skúma o štvrtinu rýchlejšie` },
      { label: t`Predať ju ústavu`, effect: t`+40 materiálu` },
    ],
  },
  plan: {
    title: t`Vieme, ako cez kov`,
    text: t`Kov zmäkne, keď ho dlho zahrievame na teplotu ľudského tela. Presne takú teplotu má schránka. Potrebujeme tavič a veľa energie.`,
    options: [{ label: t`Pripraviť tavič`, effect: t`odomkne novú budovu` }],
  },
  hollow: {
    title: t`Pod kovom je dutina`,
    text: (s) =>
      t`Kamera zišla do tmy a hlboko pod ňou svietia malé svetlá, je ich ${below(s)}. Strop nad dutinou praská. Posledná vrstva bude najhoršia.`,
    options: [
      { label: t`Spevniť strop`, effect: t`−40 materiálu, otrasy ostanú rovnaké` },
      { label: t`Vŕtať hneď ďalej`, effect: t`otrasy v poslednej vrstve budú o 40 % silnejšie` },
    ],
  },
  cold: {
    title: t`Dole mrznú`,
    text: t`Vrt pustil do dutiny náš vzduch a svetlá sa zhlukli k sebe. Hadicou by sa im dalo hnať dole teplo, ale zožerie toľko energie čo celá budova. Kým im bude zima, budú nám veriť čoraz menej.`,
    options: [
      {
        label: t`Hriať ich`,
        effect: t`−${RULES.airing} energie až do konca vŕtania, dá sa kedykoľvek vypnúť`,
      },
      {
        label: t`Zatiaľ nie`,
        effect: t`pri každom ďalšom náleze nám jeden človek prestane veriť, zapnúť sa to dá neskôr`,
      },
    ],
  },
  birthday: {
    title: t`Kuchár má narodeniny`,
    text: t`Navrhuje rozkúriť v jedálni a na jeden večer zabudnúť, kde sme.`,
    options: [
      { label: t`Oslavujeme`, effect: t`−8 paliva, +35 % tepla` },
      { label: t`Teraz nie je čas`, effect: t`nič sa nezmení` },
    ],
  },
  guest: {
    title: t`Návšteva z univerzity`,
    text: t`Traja profesori by sa radi pozreli na stanicu. Niekto sa im však bude musieť venovať.`,
    options: [
      { label: t`Pozvať ich`, effect: t`+30 materiálu, na 60 sekúnd o 2 ľudí menej` },
      { label: t`Ospravedlniť sa`, effect: t`nič sa nezmení` },
    ],
  },
  crack: {
    title: t`Trhlina medzi budovami`,
    text: t`Ráno bola na prst, na obed sa do nej zmestí topánka.`,
    options: [
      { label: t`Zasypať a spevniť`, effect: t`−20 materiálu` },
      { label: t`Nechať tak`, effect: t`jedna náhodná budova sa pokazí` },
    ],
  },
  short: {
    title: t`Skrat v rozvodoch`,
    text: t`Elektrikárka chce vypnúť celú stanicu a nájsť chybu. Mechanik tvrdí, že to vydrží.`,
    options: [
      { label: t`Vypnúť a opraviť`, effect: t`−20 % tepla` },
      { label: t`Veriť mechanikovi`, effect: t`v polovici prípadov sa pokazia všetky generátory` },
    ],
  },
  tanker: {
    title: t`Uviaznutá cisterna`,
    text: t`Pár kilometrov od nás zapadla cisterna. Keď ju vytiahneme, vodič sa s nami podelí.`,
    options: [
      {
        label: t`Poslať ľudí`,
        effect: (s) => t`+40 paliva, na 45 sekúnd o 2 ľudí menej${idle(s, 2)}`,
      },
      { label: t`Nemáme koho`, effect: t`nič sa nezmení` },
    ],
  },
  voice: {
    title: t`Hlas vo vysielačke`,
    text: t`Niekto číta čísla. Naše súradnice. Hlas nepoznáme.`,
    options: [
      { label: t`Odpovedať`, effect: t`príde 45 materiálu, alebo búrka` },
      { label: t`Mlčať`, effect: t`nič sa nezmení` },
    ],
  },
  talkKarol: {
    title: t`Karol a starý motor`,
    text: (s) =>
      t`Karol v noci rozobral motor z pásového vozidla, lebo vraj zle dýchal. Nad ponkom má pripnutú rodinnú fotku. ${photo(s, 'karol', t`Pýtaš sa na ňu a Karol vymenuje všetkých aj s prezývkami.`, t`Pýtaš sa na ňu a Karol ju otočí k stene.`)} „Dajte mi súčiastky a prejdem celú stanicu.“`,
    options: [
      { label: t`Dať mu ich`, effect: t`−15 materiálu, opraví štvrtinu opotrebenia všade` },
      { label: t`Poslať ho spať`, effect: t`nič sa nezmení` },
    ],
  },
  talkNina: {
    title: t`Nina má čaj`,
    text: (s) =>
      t`Nina nosí po večeri čaj každému, kto má službu. Dnes si k tebe prisadla. ${photo(s, 'nina', t`Rozpráva o bratoch, ktorí jej do batoha tajne pribalili dvoje teplých ponožiek.`, t`Keď sa spýtaš na rodinu, dlho mieša čaj, hoci si doň cukor nedala.`)} Susedom vraj môže požičať lieky a oni nám niečo dajú.`,
    options: [
      {
        label: t`Vypýtať materiál`,
        effect: (s) =>
          t`+25 materiálu${s.material >= RULES.store ? t` (sklad je plný, prepadne)` : ''}`,
      },
      {
        label: t`Vypýtať palivo`,
        effect: (s) => t`+20 paliva${s.fuel >= RULES.store ? t` (nádrž je plná, prepadne)` : ''}`,
      },
    ],
  },
  talkOskar: {
    title: t`Oskar nespí`,
    text: (s) =>
      t`Oskar sedí pri vysielačke so slúchadlami na jednom uchu. ${photo(s, 'oskar', t`Práve dovolal domov a celá rodina mu naraz kričala do telefónu.`, t`Domov nevolá. Vraj tam už nemá kto zdvihnúť, a hneď zmení tému.`)} „Keď ma tu necháte, vyčítam z praskania, kadiaľ búrka pôjde, a získame čas.“`,
    options: [
      {
        label: t`Nechať ho počúvať`,
        effect: t`o minútu viac času do búrky, na 40 sekúnd o človeka menej`,
      },
      { label: t`Poslať ho spať`, effect: t`nič sa nezmení` },
    ],
  },
  tired: {
    title: t`Ľudia sú na dne`,
    text: t`Niekoľko nocí nikto poriadne nespal. Hučanie počuť aj cez vankúš.`,
    options: [
      { label: t`Dať im voľno`, effect: t`na 40 sekúnd o 3 ľudí menej` },
      { label: t`Zlepšiť ubytovanie`, effect: t`−25 materiálu` },
    ],
  },
  penguin: {
    title: t`Tučniak v garáži`,
    text: t`Prišiel sám, sadol si k ohrievaču a odmieta odísť. Mechanici mu už dali meno.`,
    options: [
      {
        label: t`Nech ostane`,
        effect: t`−10 paliva, ľudia ožijú a opravia štvrtinu opotrebenia všade`,
      },
      { label: t`Odniesť ho k moru`, effect: t`nič sa nezmení` },
    ],
  },
  volunteers: {
    title: t`Hlásia sa dobrovoľníci`,
    text: t`Dvaja ľudia zo susednej stanice počuli, čo tu robíme. Prídu, ak im zaplatíme výstroj.`,
    options: [
      { label: t`Prijať ich`, effect: t`−60 materiálu, natrvalo o 2 ľudí viac` },
      { label: t`Poďakovať`, effect: t`nič sa nezmení` },
    ],
  },
  choir: {
    title: t`Dole spievajú`,
    text: t`Hučanie má dnes melódiu. Eva ju spoznala, stará mama jej ju spievala pred spaním.`,
    options: [
      {
        label: t`Spievať s nimi`,
        effect: (s) => more((gain) => t`na 40 sekúnd o 3 ľudí menej, ${gain}${idle(s, 3)}`)(s),
      },
      { label: t`Nahrať to a predať rádiu`, effect: t`+30 materiálu` },
      { label: t`Len počúvať`, effect: t`nič sa nezmení` },
    ],
  },
  letters: {
    title: t`Listy do prázdna`,
    text: t`Rodiny písali výprave ešte roky po tom, čo zmizla. Eva má tie listy v krabici a chce ich prečítať do ľadu. Treba ich nahrať a spomaliť, je to práca na celú zmenu.`,
    options: [
      {
        label: t`Prečítať ich`,
        effect: (s) => more((gain) => t`na 60 sekúnd o 4 ľudí menej, ${gain}${idle(s, 4)}`)(s),
      },
      { label: t`Teraz nie`, effect: t`nič sa nezmení` },
    ],
  },
  silent: {
    title: t`Dole prestali počítať`,
    text: t`Hučanie stíchlo, prvý raz, odkedy sme tu. Možno im je zima, možno si myslia, že sme odišli.`,
    options: [
      { label: t`Hnať im dole teplý vzduch`, effect: t`−30 paliva, začnú znova počítať` },
      { label: t`Počkať`, effect: less((loss) => loss) },
    ],
  },
  leak: {
    title: t`Nádrž sa nakláňa`,
    text: t`Ľad pod nádržou povolil. Do rána sa prevráti.`,
    options: [
      { label: t`Podoprieť ju`, effect: t`−35 materiálu` },
      { label: t`Zachrániť, čo sa dá`, effect: t`prídeme o dve pätiny paliva` },
    ],
  },
  crew: {
    ...found('crew'),
    options: [{ label: t`Zapamätať si to`, effect: t`nájdeš to v denníku` }],
  },
  trace1: { ...found('trace1'), options: [{ label: t`Zapísať`, effect: t`nájdeš to v denníku` }] },
  trace2: { ...found('trace2'), options: [{ label: t`Zapísať`, effect: t`nájdeš to v denníku` }] },
  cut: {
    title: t`Niekto prestrihol káble`,
    text: t`Vysielač v noci stíchol. Búrka to nebola, káble sú prestrihnuté a nahrávky zmazané. Cudzie vozidlo tu nebolo. Urobil to niekto z nás.`,
    options: [
      { label: t`Pátrať potichu`, effect: t`vysielač treba opraviť` },
      {
        label: t`Povedať to všetkým`,
        effect: t`vysielač treba opraviť, na 40 sekúnd o 2 ľudí menej, ale ďalšia veľká sabotáž bude slabšia`,
      },
    ],
  },
  search: {
    title: t`Kto to robí?`,
    text: (s) =>
      `${s.choices.search === undefined ? t`Eva navrhuje prehľadať okolie vysielača skôr, než stopy zafúka.` : t`V noci pri vysielači zasa niekto bol. Sneh okolo je ešte mäkký, dá sa tam niečo nájsť.`}\n${known(s)}`,
    options: [
      { label: t`Hľadať stopy`, effect: t`na 40 sekúnd o 2 ľudí menej, nájdeme stopu` },
      { label: t`Nemáme na to ľudí`, effect: t`nič sa nezmení` },
    ],
  },
  again: {
    title: t`Stalo sa to znova`,
    text: t`V generátoroch je piesok. Kto to urobil, vie presne, čo robí, a začína sa ponáhľať.`,
    options: [
      {
        label: t`Hľadať stopy`,
        effect: t`generátory treba opraviť, na 40 sekúnd o 2 ľudí menej, nájdeme stopu`,
      },
      { label: t`Dať to do poriadku`, effect: t`generátory treba opraviť` },
    ],
  },
  accuse: {
    title: t`Kto z nás to je?`,
    text: (s) =>
      t`Všetci sedia v jedálni a mlčia. Ak sa pomýlime, odíde nevinný človek a zradca ostane.\n${known(s)}`,
    options: [
      { label: t`Karol`, effect: ROSTER.karol },
      { label: t`Nina`, effect: ROSTER.nina },
      { label: t`Oskar`, effect: ROSTER.oskar },
      { label: t`Neobviniť nikoho`, effect: t`zradca ostane medzi nami` },
    ],
  },
  wrong: {
    title: (s) => t`${NAMES[s.left.at(-1)!]} za to nemôže`,
    text: t`Poslali sme preč nevinného človeka. V tú istú noc zmizli z dielne kliešte. Ten, koho hľadáme, sa na nás ďalej usmieva pri raňajkách.`,
    options: [{ label: t`Pokračovať`, effect: t`posádka má natrvalo o človeka menej` }],
  },
  brother: {
    ...found('brother'),
    options: [
      { label: t`Odpustiť`, effect: (s) => t`${traitor(s)} ostane a bude nám pomáhať` },
      {
        label: t`Poslať preč`,
        effect: t`+30 materiálu z ukrytých zásob, natrvalo o človeka menej, na konci sa preto postaráme o jedného z výpravy menej`,
      },
    ],
  },
  order: {
    title: t`Rozkaz z ústavu`,
    text: t`Volá riaditeľ ústavu, ktorý nám platí lety. „Okamžite prestaňte vŕtať a dieru zasypte. Tí ľudia sú oficiálne mŕtvi a tak to ostane.“`,
    options: [
      {
        label: t`Odmietnuť`,
        effect: more((gain) => t`vrtuľník bude voziť polovicu, ${gain}`),
      },
      {
        label: t`Sľúbiť to a vŕtať ďalej`,
        effect: (s) =>
          less(
            (loss) =>
              t`+40 materiálu, ${s.exposed ? t`ústav sa pravdu nedozvie` : t`zradca to môže ústavu prezradiť`}, ${loss}`,
          )(s),
      },
      {
        label: t`Zverejniť nahrávku`,
        effect: t`vrtuľník bude voziť polovicu, okolité stanice o chvíľu pošlú 60 materiálu a 40 paliva`,
      },
    ],
  },
  raid: {
    title: (s) => (s.exposed ? t`Ticho v dielni` : t`Zradca udrel naplno`),
    text: (s) =>
      s.perks.ally
        ? t`${traitor(s)} celú noc nespí a ráno je na stanici opravená každá skrutka. „Dlžím vám to. A Adamovi tiež.“`
        : s.exposed
          ? t`Prvá noc bez strachu. Nikto nič neprestrihol a kuchár upiekol koláč.`
          : s.order === 'pretend'
            ? t`Ústav vie, že vŕtame ďalej. Niekto im to povedal a potom rozbil vrtnú vežu.`
            : t`Niekto v noci rozbil vrtnú vežu. Na stene je kriedou napísané: „Prestaňte, kým sa dá.“`,
    options: [
      {
        label: t`Do práce`,
        effect: (s) =>
          s.perks.ally
            ? t`všetky budovy sú opravené`
            : s.exposed
              ? t`nič sa nepokazilo`
              : t`vrtnú vežu${s.perks.alert ? '' : t` aj generátory`} treba opraviť${s.order === 'pretend' ? t`, vrtuľník bude voziť polovicu` : ''}`,
      },
    ],
  },
  whom: {
    title: t`Komu veriť?`,
    text: (s) =>
      t`Irena píše: „Je tu cudzí muž. Zavrel nás tu, nepočúvajte ho.“ Potom príde druhá správa: „Som Adam. Mal som tie dvere zavrieť, ale boli za nimi ľudia. Držím ich.“${s.exposed ? t` To meno už poznáme od niekoho iného.` : ''}`,
    options: [
      {
        label: t`Veriť Irene`,
        effect: (s) =>
          t`${s.trust < below(s) ? t`z výpravy nám uverí ďalší človek` : t`výprava nám ohlási ďalší otras, bude slabší`}, Adam nám prestane odpovedať a na konci dvere nepodrží`,
      },
      { label: t`Veriť Adamovi`, effect: less((loss) => t`${loss}, Adam bude pri dverách`) },
    ],
  },
  hinge: {
    title: t`Dvere niekto drží`,
    text: t`Teraz je to jasné. Dvere sa od roku 1958 kúsok po kúsku zatvárajú. Keď dole zišiel dvanásty muž, oprel sa do nich ramenom a odvtedy ich drží. Keď pustí, zavrú sa. V závese chýba kus kovu, asi taký veľký ako ten, čo sme našli na začiatku.`,
    options: [
      {
        label: (s) => (s.perks.shard ? t`Nechať ho v sieti` : t`Rozumieme`),
        effect: (s) =>
          s.perks.shard
            ? t`energia ostane, ale dvere bude musieť podržať niekto iný${s.perks.ally || s.perks.adam ? '' : t` a zatiaľ nemáme koho`}`
            : t`ten kus máme v olovenej skrini, zakliniť ním dvere bude stáť ${RULES.wedge} materiálu`,
      },
      {
        label: t`Odpojiť ho zo siete`,
        effect: t`−4 energie natrvalo, otrasy zoslabnú a dvere sa budú dať zakliniť za ${RULES.wedge} materiálu`,
      },
    ],
  },
  hold: {
    title: t`Kto podrží dvere?`,
    text: t`Výprava sa rozbehla k svetlu, no krídlo dverí sa hýbe. Niekto alebo niečo musí dvere udržať, kým všetci prejdú.`,
    options: [
      {
        label: t`Zakliniť ich kusom kovu`,
        effect: (s) =>
          s.perks.shard
            ? t`nedá sa, kus kovu je zapojený v sieti`
            : t`−${RULES.wedge} materiálu, vyjde každý, kto nám verí a máme preň miesto, aj Adam`,
      },
      {
        label: (s) => (s.perks.ally ? t`Dvere podrží ${traitor(s)}` : t`Dvere podrží niekto z nás`),
        effect: (s) =>
          s.perks.ally
            ? t`vyjde každý, kto nám verí a máme preň miesto, aj Adam; ${traitor(s)} ostane dole namiesto neho`
            : t`nedá sa, z posádky dole nikto ostať nechce`,
      },
      {
        label: t`Dvere podrží Adam`,
        effect: (s) =>
          s.perks.adam
            ? t`vyjde každý, kto nám verí a máme preň miesto, Adam ostane dole`
            : t`nedá sa, Adamovi sme neverili`,
      },
      {
        label: t`Len utekať`,
        effect: t`vyjde polovica z tých, čo nám veria, ak máme pre nich miesto`,
      },
    ],
  },
  glove: {
    ...found('glove'),
    options: [
      { label: t`Nechať ju Eve`, effect: t`Eva sa začne učiť dedovu morzeovku, neskôr sa zíde` },
      { label: t`Poslať ju ústavu`, effect: t`+30 materiálu` },
    ],
  },
  steps: {
    ...found('steps'),
    options: [
      { label: t`Obísť ich`, effect: t`schody ostanú celé, neskôr sa zídu` },
      { label: t`Rozobrať výstuhy`, effect: t`+30 materiálu` },
    ],
  },
  lamp: {
    ...found('lamp'),
    options: [
      { label: t`Doliať petrolej`, effect: t`−10 paliva, niekomu tam dole ostane svetlo` },
      { label: t`Nechať ju tak`, effect: t`nič sa nezmení` },
    ],
  },
  knock: {
    ...found('knock'),
    options: [
      {
        label: t`Zaklopať späť`,
        effect: (s) =>
          t`${['', t`uverí nám ďalší človek`, t`uveria nám ďalší dvaja ľudia`, t`uveria nám ďalší traja ľudia`, t`uveria nám ďalší štyria ľudia`][knockTrust(s)]!}${s.perks.grudge ? t` (bolo by ich viac, keby sme neotvorili schránku)` : ''}, ale príde otras${s.choices.pod === 1 ? t`; schránku teraz otvoríme so súhlasom výpravy, +40 materiálu` : ''}`,
      },
      { label: t`Neodpovedať`, effect: t`nič sa nezmení` },
    ],
  },
  slow: {
    ...found('slow'),
    options: [
      {
        label: t`Poslať im dnešné noviny`,
        effect: more((gain) => t`−15 materiálu na puzdro, ${gain}`),
      },
      { label: t`Zatiaľ im to nehovoriť`, effect: t`nič sa nezmení` },
    ],
  },
  list: {
    ...found('list'),
    options: [
      { label: t`Spustiť im jedlo`, effect: more((gain) => t`−20 materiálu, ${gain}`) },
      { label: t`Vŕtať ďalej`, effect: t`nič nestojí ani nepridá` },
    ],
  },
  photo: {
    ...found('photo'),
    options: [
      { label: t`Zhasnúť reflektor`, effect: more((gain) => gain) },
      {
        label: t`Svietiť a predať zábery`,
        effect: less((loss) => t`+40 materiálu, ${loss}`),
      },
    ],
  },
  cable: {
    ...found('cable'),
    options: [
      {
        label: t`Povedať im pravdu`,
        effect: more((gain) => t`teraz príde otras a poškodí budovy; ${gain}`),
      },
      { label: t`Povedať len, že ideme`, effect: t`nič sa nezmení` },
    ],
  },
  door: {
    ...found('door'),
    options: [
      { label: t`Spustiť im kachle`, effect: more((gain) => t`−25 paliva, ${gain}`) },
      { label: t`Len vŕtať`, effect: t`nič sa nezmení` },
    ],
  },
  stray: {
    title: (s) => t`Zaspali v ľade: ${STRAYS[s.strays - 1]!}`,
    text: (s) =>
      t`${frozen(s) > 0 ? t`Eva sa s nikým nerozpráva, odkedy sme tých predošlých nechali v ľade. ` : ''}${STRAY_PLACES[s.strays - 1]!} Chodba zamŕza. Hore budú spať až do konca a niekto sa o nich musí starať, na každého jeden voľný človek.`,
    options: [
      {
        label: t`Zostúpiť po nich`,
        effect: (s) =>
          less(
            (loss) =>
              t`vyraziť musíme do ${Math.floor(strayTime(s) / 60)} min${strayTime(s) % 60 ? t` ${strayTime(s) % 60} s` : ''}; ak to nestihneme, ostanú v ľade a ${loss}`,
          )(s),
      },
      { label: t`Prevŕtať sa k nim`, effect: t`−60 materiálu, −40 paliva, obaja budú hneď hore` },
      {
        label: t`Nechať ich tam`,
        effect: less((loss) => t`týchto dvoch už nezachránime, ${loss}`),
      },
    ],
  },
  late: {
    title: t`Chodba zamrzla`,
    text: t`Prišli sme neskoro. Dvojica ostala za stenou ľadu. Dýcha a spí ďalej, ale von ju už nedostaneme.`,
    options: [
      { label: t`Pokračovať`, effect: less((loss) => t`zachránime o dvoch menej, ${loss}`) },
    ],
  },
  freeze: {
    title: t`Stanica mrzne`,
    text: (s) => {
      const broken = s.buildings.some((b) => b.type === 'generator' && b.wear >= 1);
      return t`Voda v pohároch dostáva ľadovú kôrku. Chýba energia: ${lacking(s)}. ${broken ? t`Generátor je pokazený, jeho oprava pomôže najviac.` : s.fuel <= 0 ? t`Generátory stoja bez paliva.` : t`Treba nový zdroj, alebo menej budov.`} Keď teplo klesne na nulu, musíme odísť.`;
    },
    options: [
      {
        label: t`Kúriť naftou z nádrže`,
        effect: (s) =>
          t`−40 paliva, +40 % tepla; energia chýba ďalej${s.fuel >= 40 ? t`, v nádrži ostane ${Math.floor(s.fuel - 40)}` : ''}`,
      },
      {
        label: t`Vypnúť, čo sa dá`,
        effect: t`budovy sa vypínajú, kým energia nevystačí; vrt a tavič až nakoniec`,
      },
      { label: t`Vyriešim to inak`, effect: t`nič sa nezmení` },
    ],
  },
  flu: {
    title: t`Chrípka na stanici`,
    text: (s) =>
      t`Dvaja ľudia majú horúčku. ${s.left.includes('nina') ? t`Mali by ostať v posteli` : t`Nina ich chce nechať v posteli`}, ale práce je veľa.`,
    options: [
      { label: t`Nechať ich vyležať`, effect: t`na 45 sekúnd o 2 ľudí menej` },
      { label: t`Pracovať ďalej`, effect: t`v kotolni to nestíhajú, −30 % tepla` },
    ],
  },
  neighbour: {
    title: t`Volanie z ruskej stanice`,
    text: t`Susedom dochádza palivo a prosia o pomoc. Sľubujú, že sa odvďačia dielmi, keď ich dovezie traktor.`,
    options: [
      { label: t`Poslať palivo`, effect: t`−15 paliva, o minútu +45 materiálu` },
      { label: t`Odmietnuť`, effect: t`nič sa nezmení` },
    ],
  },
  pipe: {
    title: t`Prasklo potrubie`,
    text: t`Z nádrže kvapká nafta rovno do snehu.`,
    options: [
      { label: t`Vymeniť celý úsek`, effect: t`−15 materiálu` },
      { label: t`Zalepiť páskou`, effect: t`vytečie 18 paliva` },
    ],
  },
  ministry: {
    title: t`Ministerstvo ponúka výmenu`,
    text: t`Pošlú zásoby navyše, ak im hneď odovzdáme lietadlo, ktoré malo na jeseň voziť posledné náklady.`,
    options: [
      { label: t`Prijať`, effect: t`+35 materiálu, ale zima príde o 45 sekúnd skôr` },
      { label: t`Nechať si lietadlo`, effect: t`nič sa nezmení` },
    ],
  },
  hum: {
    title: t`Hučanie pod podlahou`,
    text: t`V noci sa v pohároch chvela voda. Ľudia sa boja, že sa ľad pod nami pohne.`,
    options: [
      { label: t`Presunúť ich do bezpečia`, effect: t`na 30 sekúnd o 3 ľudí menej` },
      { label: t`Pracovať ďalej`, effect: t`možno príde otras a poškodí budovy` },
    ],
  },
  trader: {
    title: t`Loď pri pobreží`,
    text: t`Zásobovacia loď má miesto a kapitán rád vymieňa.`,
    options: [
      { label: t`Kúpiť palivo`, effect: t`−20 materiálu, +35 paliva` },
      { label: t`Kúpiť materiál`, effect: t`−20 paliva, +30 materiálu` },
      { label: t`Nič nepotrebujeme`, effect: t`nič sa nezmení` },
    ],
  },
  pilot: {
    title: t`Pilot by vzal ešte jeden let`,
    text: t`Fúka, pristátie bude tvrdé. Ale náklad by sme mali hneď.`,
    options: [
      { label: t`Nech priletí`, effect: t`jeden náklad hneď, heliport sa poškodí` },
      { label: t`Radšej nie`, effect: t`nič sa nezmení` },
    ],
  },
  final: {
    title: t`Toto nepostavili ľudia`,
    text: t`Z ľadu sa vynoril trup bez jediného zvaru. V strede má dvere a za nimi stojí výprava z roku 1958. Čoskoro sa zavrú a znova sa už neotvoria.`,
    options: [
      {
        label: t`Priviesť ich domov`,
        effect: (s) =>
          t`${unheld(s) ? t`dvere nemá kto podržať, musia utekať` : t`treba podržať dvere`}${!s.perks.shard && s.material < RULES.wedge ? t`, na klin treba ešte ${Math.ceil(RULES.wedge - s.material)} materiálu` : ''}; teraz by sme zachránili ${rescued(s)} z ${EXPEDITION}${short(s) > 0 ? t`, voľných ľudí chýba ${short(s)}` : ''}`,
      },
      { label: t`Zísť za nimi`, effect: t`dvere sa zavrú a my ostaneme s nimi` },
      {
        label: t`Zavrieť dvere`,
        effect: (s) =>
          told(s) ? t`ostanú dole, hoci o nich svet vie` : t`ostanú dole a svet sa o nich nedozvie`,
      },
      {
        label: t`Ešte sa pripraviť`,
        effect: (s) =>
          s.choices.final === undefined
            ? t`dvere vydržia otvorené ${clock(RULES.doorWait)}, stihneme uvoľniť ľudí alebo zbúrať, čo už netreba, a získať materiál`
            : t`nedá sa, dvere sa už zatvárajú`,
      },
    ],
  },
};

export function ending(s: Station): { title: string; text: string } {
  if (s.over === 'lost')
    return {
      title: t`Stanicu sme opustili`,
      text: [
        s.fuel <= 0
          ? t`Palivo došlo a v budovách zamrzla voda v pohároch.`
          : t`Energia nestačila a v budovách zamrzla voda v pohároch.`,
        t`Vrtuľník odviezol všetkých do bezpečia${s.asleep > 0 ? t`, aj tých z výpravy, čo spali hore` : ''}.`,
        contact(s)
          ? t`K dverám chýbalo ${Math.ceil((1 - s.drilled) * DEPTH)} metrov. Dole niekto ďalej počíta do troch${s.trust > 0 ? t` a verí, že sa vrátime` : ''}.`
          : t`Čo hučí pod ľadom, sme sa nedozvedeli.`,
        abandoned(s),
      ]
        .filter(Boolean)
        .join(' '),
    };
  if (s.over === 'stay')
    return {
      title: t`Zišli sme za nimi`,
      text: [
        t`Dvere sa za nami zavreli. Irena nám naliala čaj a Anton dlho držal Evu za ruky.`,
        t`Adam konečne pustil krídlo a sadol si k ostatným.`,
        s.asleep > 0 &&
          t`Tí, čo spali hore, sa zobudili bez nás a zohriali si raňajky v prázdnej jedálni.`,
        s.perks.ally
          ? t`${traitor(s)} ostáva hore a každé ráno zapíše do denníka, že ešte čaká.`
          : !s.exposed && t`Kto nám strihal káble, sme sa už nedozvedeli.`,
        s.perks.shard && t`Kus kovu ďalej svieti v sieti prázdnej stanice.`,
        abandoned(s),
        t`Na druhý deň sa spoza dverí ozvalo klopanie. Hore medzitým prešlo tridsať zím.`,
      ]
        .filter(Boolean)
        .join(' '),
    };
  if (s.over === 'seal')
    return {
      title: t`Dvere ostali zavreté`,
      text: [
        told(s)
          ? t`Ústav vyhlásil zábery aj nahrávky za podvrh a my sme mlčali.`
          : t`Do hlásenia sme napísali, že je tam len skala.`,
        t`Hučanie prestalo v tú istú noc.`,
        s.asleep > 0 && t`Tí, čo spali hore, sa zobudili a pýtali sa na ostatných.`,
        abandoned(s),
        s.exposed &&
          (s.perks.ally
            ? t`${traitor(s)} chodí každé ráno k ľadu a volá brata.`
            : t`${traitor(s)} nám poslal${traitor(s) === NAMES.nina ? t`a` : ''} pohľadnicu. Bolo na nej len jedno slovo: Adam.`),
        s.perks.eva
          ? t`Eva si zbalila dedovu rukavicu a s nami odvtedy neprehovorila.`
          : t`Eva s nami odvtedy neprehovorila.`,
      ]
        .filter(Boolean)
        .join(' '),
    };
  const { title, text } = home(s);
  const wedge =
    s.twelfth === 'out' && t`Kus kovu v závese vydržal presne tak dlho, ako bolo treba.`;
  const innocent = s.left.filter((one) => one !== s.traitor).map((one) => NAMES[one]);
  const wronged =
    innocent.length > 0 && t`${innocent.join(t` a `)} dostane od nás list s ospravedlnením.`;
  return {
    title,
    text: [text, wedge, abandoned(s), twelfth(s), wronged, institute(s)].filter(Boolean).join(' '),
  };
}

/** Svet sa už o výprave dozvedel od nás. */
const told = (s: Station) => s.order === 'public' || s.choices.photo === 1 || s.choices.choir === 1;
/** Dvojice, po ktoré sme neišli alebo neprišli včas. */
const abandoned = (s: Station) => {
  const left = frozen(s);
  if (left <= 0) return '';
  return t`${left === 2 ? t`Dvoch` : ['', '', '', '', t`Štyroch`, '', t`Šiestich`, '', t`Ôsmich`][left]!}, čo zaspali v bočných chodbách, sme nechali v ľade.`;
};

const COUNT = [
  '',
  t`Jeden`,
  t`Dvaja`,
  t`Traja`,
  t`Štyria`,
  t`Piati`,
  t`Šiesti`,
  t`Siedmi`,
  t`Ôsmi`,
  t`Deviati`,
  t`Desiati`,
  t`Všetci`,
];
/** Prečo ich vyšlo tak málo: koľkí ostali pre nedôveru a čím sme si ju pokazili. */
const doubters = (s: Station) => {
  const many = below(s) - s.trust;
  if (many <= 0 || s.twelfth === 'lost') return '';
  const why = [
    s.perks.grudge && t`že sme im otvorili schránku`,
    s.order === 'pretend' && t`že sme ústavu sľúbili dieru zasypať`,
  ].filter(Boolean);
  return t` ${COUNT[many]!} nám ${many === 1 ? t`neveril` : t`neverili`} a ${many === 1 ? t`ostal` : t`ostali`} dole.${why.length > 0 ? t` Nezabudli, ${why.join(t` a `)}.` : ''}`;
};

function home(s: Station) {
  const { saved } = s;
  // Koľkí prešli dverami; zvyšok zachránených spal už hore.
  const door = saved - s.asleep;
  const crew =
    s.left.length === 0 && s.twelfth !== 'swapped' ? t` Naša posádka sa vrátila domov celá.` : '';
  if (saved === EXPEDITION)
    return {
      title: t`Všetci sú doma`,
      text: t`${s.asleep > 0 ? t`Hore sa zobudili tí, čo spali, a vybehli ostatným oproti. Všetci jedenásti žmurkali do slnka.` : t`Vyšli všetci jedenásti a žmurkali do slnka.`} Anton sa Evy spýtal, či nevidela jeho dcéru. Má šesť rokov. „Čaká ťa,“ povedala Eva. „Má sedemdesiatštyri.“`,
    };
  if (saved === EXPEDITION - 1)
    return {
      title: t`Jeden ostal vo dverách`,
      text: t`Vyšli desiati. Anton si Evu pomýlil s jej babkou. Irena pustila všetkých pred seba a na prahu sa zastavila. ${s.asleep + s.trust > saved ? t`Videla, že o jedného by sa už nemal kto postarať.` : t`Pokrútila hlavou. Neverila nám.`}`,
    };
  if (saved >= 6)
    return {
      title: t`Väčšina je doma`,
      text:
        door === 0
          ? t`Dverami nevyšiel nikto. Tí, čo spali hore, sa zobudili a Eva im musela povedať, že Anton ostal dole.${crew}`
          : t`Anton vyšiel prvý a Evu si pomýlil s jej babkou. ${s.twelfth === 'lost' ? t`Ostatní bežali za ním, ale dvere už nikto nedržal.` : saved === s.asleep + below(s) ? t`Za ním prišli všetci, čo sa k dverám dostali.` : t`Ostatní sa vo dverách zastavili. ${s.asleep + s.trust > saved ? t`Videli, že pre všetkých nemáme dosť rúk, a pustili pred seba tých, čo mali silu.` : t`Neverili nám dosť, aby urobili posledný krok.`}`}`,
    };
  if (saved > 0)
    return {
      title: t`Vyšlo ich len pár`,
      text: `${
        door === 0
          ? t`Dverami nevyšiel nikto. Tí, čo spali hore, sa zobudili a Eva im musela povedať, že Anton ostal dole.`
          : door === 1
            ? t`Dverami stihol prejsť len Anton. Evu si pomýlil s jej babkou a potom sa dlho díval späť, či nejde ešte niekto.`
            : t`Anton prebehol dverami medzi poslednými. Evu si pomýlil s jej babkou a potom sa obzeral za tými, čo ostali.`
      }${doubters(s)}${crew}`,
    };
  return {
    title: t`Z výpravy nevyšiel nikto`,
    text: t`Volali sme na nich, kým sa dvere nezavreli. Pozerali na nás ako na cudzích. Eva Antonovi nestihla povedať, kto je.${crew}`,
  };
}

const twelfth = (s: Station) => {
  switch (s.twelfth) {
    case 'out':
      return s.exposed
        ? t`Adam vyšiel posledný. ${s.perks.ally ? t`Má stále dvadsaťpäť rokov, ${traitor(s)} už sivé vlasy.` : t`Prvé, čo chcel vedieť, bolo, kde je jeho rodina. Museli sme mu povedať, koho sme poslali preč.`}`
        : t`Adam vyšiel posledný a v dave hľadal známu tvár. Našiel ju. ${traitor(s)} je z jeho rodiny. Až vtedy sme pochopili, kto strihal káble a prečo.`;
    case 'swapped':
      return t`Na druhej strane dverí ostáva ${traitor(s)}. Adam chodí každé ráno k ľadu a klope.`;
    case 'stayed':
      return t`Adam držal dvere do poslednej chvíle a ostal dole sám.`;
    default:
      return t`Dvere sa zavreli uprostred behu. Kto nestihol, ostal dole aj s Adamom.`;
  }
};

const institute = (s: Station) => {
  if (s.order === 'public') return t`Celý svet to počúval naživo a ústav už nemal čo zatajiť.`;
  if (s.order === 'pretend')
    return t`Ústav dostal hlásenie, že vrt je zasypaný. Zatiaľ nám to verí.`;
  return t`Vrtuľníky ústavu prileteli na druhý deň. Prišli neskoro.`;
};

/** Kým sa dole nikto neozval, hra neprezradí, že je komu veriť. */
export const contact = (s: Station) => s.diary.includes('knock');
/** Dvere nemá čo ani kto podržať. Pri otvorených dverách už rozhoduje, či je na klin materiál. */
const unheld = (s: Station) =>
  doorless(s) ||
  (s.drilled >= 1 && !s.perks.ally && !s.perks.adam && (s.perks.shard || s.material < RULES.wedge));
/** Koľkých by sme zachránili, keby sa dvere otvorili teraz, a o koľkých by sa nemal kto postarať. */
const rescued = (s: Station) =>
  s.asleep + Math.min(unheld(s) ? Math.floor(s.trust / 2) : s.trust, places(s));
const short = (s: Station) => Math.max(0, s.trust - places(s));
export const trustNow = (s: Station) => t`zachránime ${rescued(s)} z ${EXPEDITION}`;
/** Prečo to nie je všetkých jedenásť. */
export const doubt = (s: Station) =>
  unheld(s)
    ? t`, dvere nemá kto podržať`
    : short(s) > 0
      ? t`, chýbajú voľní ľudia: ${short(s)}`
      : s.trust < below(s)
        ? t`, ostatní nám neveria`
        : frozen(s) > 0
          ? t`, ostatní ostali v ľade`
          : '';
export const trustText = (s: Station) => {
  const beds =
    places(s) >= below(s)
      ? t`postarať sa vieme o každého`
      : t`postarať sa vieme o ${places(s)}, na každého treba jedného voľného človeka`;
  if (s.asleep === 0) return t`${believe(s.trust)} nám ${s.trust} z ${below(s)}, ${beds}`;
  // Dve čísla s rôznym základom mýlili, preto najprv súčet a potom z čoho je.
  return t`Teraz zachránime ${rescued(s)} z ${EXPEDITION}: ${s.asleep} už spia hore, dole nám ${believe(s.trust).toLowerCase()} ${s.trust} z ${below(s)}; ${beds}`;
};
/** Dvaja až štyria „veria“, ostatné počty „verí“. */
const believe = (n: number) => (n > 1 && n < 5 ? t`Veria` : t`Verí`);

/** Čo cieľ zostupu prinesie; `taken` = už ho majú, sklad je teda o jednu návštevu chudobnejší. */
export const relicText = (s: Station, one: Target, taken = false) => {
  if (one !== 'stock') return RELICS[one].effect;
  const { material, fuel } = stockLeft(taken ? { ...s, stocks: s.stocks - 1 } : s);
  return t`+${material} materiálu a +${fuel} paliva${taken ? '' : t`, nabudúce polovica`}`;
};

export const clock = (seconds: number) => {
  if (!Number.isFinite(seconds)) return '–:––';
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export interface Task {
  /** Kde v príbehu sme. */
  step?: string;
  title: string;
  text: string;
  /** 0–1, ak sa na niečo čaká. */
  progress?: number;
  /** Stanici niečo hrozí. */
  urgent?: boolean;
  /** Budova, ktorej sa to týka. */
  building?: Station['buildings'][number];
  /** Budova, ktorú úloha žiada postaviť. */
  build?: BuildingType;
}

/** Koľko energie chýba. */
const lacking = (s: Station) => {
  const { made, used } = power(s);
  return Math.max(0, Math.ceil(used - made));
};

/** Najvážnejšia hrozba, má prednosť pred úlohou. */
export function threat(s: Station): Task | null {
  const { made, used } = power(s);
  const { winter, left } = season(s);
  const urgent = true;
  if (s.fuel === 0 && s.buildings.some((b) => b.type === 'generator'))
    return {
      title: t`Došlo palivo`,
      text: winter
        ? t`Generátory stoja. Vypni, čo netreba, a drž sa turbín.`
        : t`Generátory stoja. Vypni, čo netreba, a objednaj palivo.`,
      urgent,
    };
  const use = fuelUse(s);
  if (use > 0 && s.fuel / use < 45)
    return {
      title: t`Dochádza palivo`,
      text:
        s.sites.dropEast === 'found'
          ? t`Pošli vozidlo po zhodené palivo, na mape má zelenú značku.`
          : winter
            ? t`Vypni, čo netreba, postav turbínu alebo vylepši generátor. Vysielač hľadá zhodené palivo v okolí.`
            : t`Objednaj ho vrtuľníkom. Každá turbína navyše palivo šetrí.`,
      urgent,
    };
  const dead = s.buildings.find((b) => b.type === 'generator' && b.wear >= 1);
  const deadCount = s.buildings.filter((b) => b.type === 'generator' && b.wear >= 1).length;
  if (used > made && dead)
    return {
      building: dead,
      title: t`${deadCount > 1 ? t`Pokazené generátory: ${deadCount}` : t`Pokazený generátor`}, chýba energia ${lacking(s)}`,
      text: t`Stanica chladne. Oprava ${deadCount > 1 ? t`jedného ` : ''}stojí ${Math.ceil(repairCost(s, dead))} materiálu.`,
      urgent,
    };
  if (used > made && s.warmth < 97)
    return {
      title: t`Mrzneme, chýba energia ${lacking(s)}`,
      text: t`Klikni na budovu: tam ju vypneš alebo vylepšíš. Pomôže aj nový zdroj energie.`,
      urgent,
    };
  const rig = s.buildings.find((b) => b.type === 'drill' && b.wear >= 1);
  if (rig && s.drilled < 1)
    return {
      building: rig,
      title: t`Vrtná veža je pokazená`,
      text: t`Vrt stojí a výťah tiež. Cena opravy v materiáli: ${Math.ceil(repairCost(s, rig))}.`,
      urgent,
    };
  if (crew(s).free < 0)
    return {
      title: t`Chýbajú ľudia`,
      text: t`Všetko ide pomalšie. Zautomatizuj niektorú budovu, vypni ju alebo postav ubytovňu.`,
      urgent,
    };
  if (s.layer > 0 && !drillStop(s) && ready(s, 'drill') > 0 && s.material < 1)
    return {
      title: t`Došli náhradné vrtáky`,
      text: t`Bez materiálu ide vrt o polovicu pomalšie. ${winter ? t`Vrtuľník v zime nelieta, zásoby sú pod ľadom alebo ich nájde vysielač.` : t`Objednaj ho vrtuľníkom, alebo choď po zásoby pod ľad.`}`,
      urgent,
    };
  if (s.strayUntil !== null)
    return {
      title: t`Dvojica čaká v ľade, ešte ${clock(s.strayUntil - s.time)}`,
      text:
        nextPair(s) > s.strayUntil - s.time
          ? t`Ľudia ešte oddychujú a skôr to nestihnú. Dvojica ostane v ľade.`
          : t`Zostúp pod ľad a vyber si za cieľ spiacu dvojicu.`,
      urgent,
    };
  if (!winter && left < 120) {
    const missing = Math.ceil(used + winterExtra(s) - made);
    // Celkový nedostatok v zimnej búrke; keď už búrka je, ráta s ňou `missing`.
    const gusts = storm(s) ? 0 : Math.ceil(used + winterExtra(s) + stormExtra(s) - made);
    const fuel = Math.ceil(fuelUse(s) * left + fuelUse(s, winterExtra(s)) * RULES.winter - s.fuel);
    const needs = [
      missing > 0 && t`energia +${missing} aj s kúrením (nový zdroj, vylepšenie alebo niečo vypni)`,
      fuel > 0 && t`palivo +${fuel}`,
    ].filter(Boolean);
    if (needs.length > 0)
      return {
        title: s.time > RULES.summer + RULES.winter ? t`Blíži sa krutejšia zima` : t`Blíži sa zima`,
        text: t`${upgraded(s, 'pad', 'lights') ? t`Vrtuľník bude lietať aj v zime.` : t`Vrtuľník v zime nelieta.`} Ešte treba: ${needs.join(', ')}.${missing > 0 && storm(s) && s.buildings.some((b) => b.type === 'turbine') ? t` Búrka teraz brzdí turbíny.` : ''}${gusts > 0 ? t` V búrke bude chýbať energia ${gusts}.` : ''}`,
        urgent,
      };
  }
  return null;
}

/** Otázka, na ktorú sa v danej časti hľadá odpoveď. */
const CHAPTERS = [
  t`Kam zmizlo jedenásť ľudí?`,
  t`Čo je pod ľadom?`,
  t`Čo to dole hučí?`,
  t`Je tam niekto?`,
  t`Dostaneme ich domov?`,
];

/** Čo má hráč práve robiť. Odvodené zo stavu, nič sa neukladá. */
export function task(s: Station): Task {
  if (s.doorUntil !== null)
    return {
      title:
        s.doorUntil > s.time
          ? t`Dvere sa zavrú o ${clock(s.doorUntil - s.time)}`
          : t`Ideme po nich`,
      text: t`Teraz by sme zachránili ${rescued(s)} z ${EXPEDITION}. ${short(s) > 0 ? t`Chýbajú voľní ľudia: ${short(s)}. Pomôže ubytovňa, automatizácia alebo vypnutá budova.` : t`Postarať sa vieme o každého, kto nám verí.`} ${s.perks.shard ? '' : t`Na zaklinenie dverí treba ${RULES.wedge} materiálu.`}`,
      progress: 1 - (s.doorUntil - s.time) / RULES.doorWait,
    };
  const step =
    s.sites.anomaly === 'hidden'
      ? 1
      : s.layer === 0
        ? 2
        : s.layer === 1
          ? s.perks.plan
            ? 4
            : 3
          : 5;
  return { step: `${step}/5 ${CHAPTERS[step - 1]}`, ...current(s) };
}

function current(s: Station): Task {
  const has = (type: BuildingType) => s.buildings.some((b) => b.type === type);
  const building = (type: BuildingType): Task | null => {
    const b = s.buildings.find((one) => one.type === type)!;
    const name = BUILDINGS[type].name;
    if (b.built < 1)
      return {
        title: t`Stavia sa ${name.toLowerCase()}`,
        text: t`O chvíľu to bude hotové.`,
        progress: b.built,
      };
    if (ready(s, type)) return null;
    return b.on
      ? { building: b, title: t`${name}: porucha`, text: t`Bez opravy to ďalej nepôjde.` }
      : {
          building: b,
          title: t`${name} nebeží`,
          text: t`${s.layer === 1 ? t`V kove musí bežať vrtná veža aj tavič naraz. ` : ''}Klikni na budovu a zapni ${['melter', 'mast', 'lab'].includes(type) ? t`ho` : t`ju`}.`,
        };
  };
  /** Čo treba, aby budova stála a pracovala; null = všetko v poriadku. */
  const need = (type: BuildingType, title: string, text: string): Task | null => {
    if (has(type)) return building(type);
    const { staff } = SPECS[type];
    if (crew(s).free < staff) {
      const habitat = s.buildings.find((b) => b.type === 'habitat' && b.built < 1);
      return {
        title: t`Treba viac ľudí`,
        text: habitat
          ? t`Ubytovňa sa už stavia.`
          : t`${BUILDINGS[type].name} potrebuje ľudí: ${staff}. Postav ubytovňu, alebo klikni na inú hotovú budovu a vypni či zautomatizuj ju.`,
        progress: habitat?.built,
      };
    }
    return { title, text, build: type };
  };

  if (solved(s)) return { title: t`Našli sme to`, text: t`Vrt je hotový.` };
  const mast = need(
    'mast',
    t`Postav vysielač`,
    t`V okolí sa ozýva niečo, čo tu nemá byť. Vysielač to nájde.`,
  );
  if (s.sites.anomaly === 'hidden' || drillStop(s) === 'plan') {
    const signals = SIGNALS.map((id) => s.sites[id]);
    if (signals.includes('found'))
      return idleVehicle(s)
        ? { title: t`Máme signál`, text: t`Klikni na značku na mape a pošli tam vozidlo.` }
        : { title: t`Vozidlo je na ceste`, text: t`Ďalší signál počká, kým sa vráti.` };
    if (s.samples.length > 0)
      return (
        need('lab', t`Vzorky čakajú`, t`Postav laboratórium, aby ich mal kto preskúmať.`) ?? {
          title: t`Laboratórium pracuje`,
          text: t`Skúma, čo vozidlo priviezlo.`,
          progress: s.analysis,
        }
      );
    if (signals.includes('busy'))
      return { title: t`Vozidlo je na ceste`, text: t`Naloží nález a privezie ho na stanicu.` };
    if (mast) return mast;
    return storm(s)
      ? {
          title: t`Búrka ruší príjem`,
          text: t`Vysielač bude hľadať ďalej, keď prejde.`,
          progress: s.scan,
        }
      : {
          title: t`Vysielač hľadá`,
          text:
            s.layer === 0
              ? t`Zatiaľ môžeš stavať.`
              : t`Cez kov sa nedostaneme, kým nepochopíme, čo to je. Vrt zatiaľ stojí, výťah v ňom však funguje.`,
          progress: searching(s) && !isDrop(searching(s)!) ? s.scan : undefined,
        };
  }
  const drill = need(
    'drill',
    t`Prevŕtaj sa dole`,
    t`Postav vrtnú vežu vedľa tmavého kruhu na juhovýchode.`,
  );
  if (drill) return drill;
  if (s.layer === 1) {
    const melter = need(
      'melter',
      t`Roztav kov`,
      t`Postav tavič vedľa tmavého kruhu. Priprav si na to energiu, vrtná veža musí bežať spolu s ním.`,
    );
    if (melter) return melter;
  }
  const { progress, left } = nextFind(s);
  return {
    title: `${s.layer === 1 ? t`Tavíme` : t`Vŕtame`}, ${contact(s) && short(s) > 0 ? t`chýba ľudí: ${short(s)}` : left < Infinity ? t`nález o ${clock(left)}` : t`ale vrt stojí`}${s.time < s.shiftUntil ? t`, dve zmeny` : ''}`,
    text:
      contact(s) && s.trust > places(s)
        ? t`Ďalší nález o ${clock(left)}. Každý zachránený potrebuje jedného voľného človeka. Pomôže ubytovňa.`
        : t`Sme v hĺbke ${Math.floor(s.drilled * DEPTH)} m.${['', t` Vrtáky sa o kov lámu a tavič páli naftu.`, t` Vrtáky sa lámu, berú materiál.`][s.layer]!}${s.choices.hinge !== undefined && !s.perks.shard ? t` Na klin do dverí treba ${RULES.wedge} materiálu, máme ${Math.floor(s.material)}.` : ''}`,
    progress,
  };
}
