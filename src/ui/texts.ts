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
  upgraded,
  type PlaceProblem,
  type Station,
} from '@/game/station';

export const BUILDINGS: Record<BuildingType, { name: string; text: string }> = {
  hq: { name: 'Veliteľstvo', text: 'Srdce stanice. Bývajú tu prví štyria ľudia.' },
  pad: {
    name: 'Heliport',
    text: `Každých ${RULES.supplyEvery} sekúnd sem priletí vrtuľník. Pokazený heliport prijme len polovicu nákladu.`,
  },
  generator: {
    name: 'Generátor',
    text: 'Vyrába najviac energie. Páli len toľko paliva, koľko nepokryjú turbíny.',
  },
  turbine: {
    name: 'Veterná turbína',
    text: 'Energia bez paliva a bez obsluhy. V búrke dá len polovicu.',
  },
  workshop: { name: 'Dielňa', text: 'Priebežne opravuje opotrebenie všetkých budov.' },
  mast: {
    name: 'Vysielač',
    text: 'Hľadá signály a zhodené zásoby v okolí. Počas búrky nepočuje nič.',
  },
  lab: { name: 'Laboratórium', text: 'Skúma všetko, čo vozidlá privezú.' },
  habitat: {
    name: 'Ubytovňa',
    text: 'Miesto pre štyroch ďalších ľudí. V zime berie o niečo viac energie.',
  },
  garage: { name: 'Garáž', text: 'Pridá ďalšie pásové vozidlo.' },
  drill: { name: 'Vrtná veža', text: 'Prevŕta sa ľadom. Musí stáť hneď vedľa anomálie.' },
  melter: {
    name: 'Tavič',
    text: 'Roztaví to, na čo vrták nestačí. Stojí hneď vedľa anomálie a žerie veľa energie.',
  },
};

export const PLACE_PROBLEMS: Record<PlaceProblem, string> = {
  material: 'Chýba materiál. Ďalší privezie vrtuľník.',
  crew: 'Nemá tu kto pracovať. Postav ubytovňu.',
  taken: 'Tu už niečo stojí alebo tadiaľ vedie chodník.',
  terrain: 'Tu je svah, stavať sa dá len na rovine.',
  anomaly: 'Toto patrí hneď vedľa anomálie.',
};

export const UPGRADES: Record<UpgradeId, { name: string; effect: string }> = {
  command: { name: 'Lôžka navyše', effect: 'posádka má o 2 ľudí viac' },
  insulated: { name: 'Hrubšie steny', effect: 'bez energie stanica chladne o polovicu pomalšie' },
  lights: { name: 'Svetlá na pristátie', effect: 'vrtuľník lieta aj v zime' },
  bigger: { name: 'Väčší sklad', effect: 'každý let privezie o 40 % viac' },
  eco: { name: 'Úsporný motor', effect: 'spáli o polovicu menej paliva' },
  turbo: { name: 'Silnejší motor', effect: '+3 energie, ale vie spáliť viac paliva' },
  stormproof: { name: 'Odolné lopatky', effect: 'v búrke dá plný výkon' },
  blades: { name: 'Dlhšie lopatky', effect: '+2 energie' },
  auto: { name: 'Automatika', effect: 'nepotrebuje žiadnych ľudí' },
  reach: { name: 'Silnejší prijímač', effect: 'hľadá o 60 % rýchlejšie' },
  optics: { name: 'Lepší mikroskop', effect: 'skúma o 60 % rýchlejšie' },
  floor: { name: 'Ďalšie poschodie', effect: 'miesto pre 2 ľudí navyše' },
  warm: { name: 'Tepelná izolácia', effect: 'nepotrebuje žiadnu energiu, ani v zime' },
  engine: { name: 'Rýchlejšie motory', effect: 'vozidlá jazdia o 60 % rýchlejšie' },
  spares: { name: 'Sklad dielov', effect: 'všetky opravy stoja polovicu' },
  damper: { name: 'Tlmiče', effect: 'otrasy sú o 40 % slabšie' },
  saver: { name: 'Úspora tepla', effect: 'potrebuje o 2 energie menej' },
};

export const MARKERS: Record<SiteId, string> = {
  cache: 'Slabý signál',
  wreck: 'Kovový odraz',
  shard: 'Teplé miesto',
  camp: 'Zhasnuté svetlo',
  antenna: 'Cudzie vysielanie',
  pod: 'Tlkot pod snehom',
  anomaly: 'Anomália',
  dropWest: 'Zhodený materiál',
  dropEast: 'Zhodené palivo',
};

/** Text, ktorý môže závisieť od toho, čo sa v hre stalo. */
type Text = string | ((s: Station) => string);
export const say = (s: Station, text: Text) => (typeof text === 'string' ? text : text(s));

const NAMES: Record<Suspect, string> = { karol: 'Karol', nina: 'Nina', oskar: 'Oskar' };
const traitor = (s: Station) => NAMES[s.traitor];
const TRACES: Record<Trait, { find: string; short: string; fake: string; doubt: string }> = {
  left: {
    find: 'Káble sú prestrihnuté zľava a kliešte nechali odtlačok naopak. Takto ich drží len ľavák.',
    short: 'kliešte držal ľavák',
    fake: 'Uprostred chodby ležia kliešte pre ľaváka, úhľadne, rukoväťou ku dverám. Námraza pod nimi je neporušená. Neodhodil ich tam nikto v behu, niekto ich tam položil.',
    doubt: 'kliešte pre ľaváka ležali úhľadne uprostred chodby',
  },
  night: {
    find: 'Dvere si pamätajú každú kartu. O tretej ráno ich otvorila karta, ktorú má len nočná služba.',
    short: 'dvere o tretej otvorila karta nočnej služby',
    fake: 'V zápisníku služieb je nočná smena podčiarknutá červeným. Služba bola pred týždňom, ale atrament sa ešte rozmazáva. Niekto to podčiarkol až dnes.',
    doubt: 'nočnú smenu v zápisníku niekto podčiarkol čerstvým atramentom',
  },
  smoke: {
    find: 'Za stenou je v snehu čerstvý ohorok. Kto tam stál, stál tam dlho a fajčil.',
    short: 'pri stene stál niekto, kto fajčí',
    fake: 'Na poličke pri vysielači leží ohorok. Je celý, čistý a studený, popol nikde. Nikto ho tu nefajčil.',
    doubt: 'ohorok na poličke bol čistý a bez popola',
  },
};
const ROSTER: Record<Suspect, string> = {
  karol: 'mechanik, ľavák, nefajčí, slúžil v noci',
  nina: 'lekárka, praváčka, fajčí, slúžila v noci',
  oskar: 'spojár, ľavák, fajčí, slúžil cez deň',
};
export const EXPLORER: Record<Explorer, { name: string; skill: string }> = {
  eva: { name: 'Eva', skill: 'rozumie hlasom v ľade' },
  karol: { name: 'Karol', skill: 'zával ho nestojí teplo navyše' },
  nina: { name: 'Nina', skill: '+2 teplo na začiatku' },
  oskar: { name: 'Oskar', skill: 'zistí, čo je o miestnosť ďalej' },
};
export const RELICS: Record<Target, { name: string; effect: string }> = {
  reactor: { name: 'Starý generátor', effect: '+4 energie natrvalo, bez paliva' },
  spring: { name: 'Teplý prameň', effect: 'kúrenie v zime stojí oveľa menej energie' },
  bunks: { name: 'Kajuty výpravy', effect: 'miesto pre 3 ľudí navyše' },
  robot: { name: 'Údržbársky robot', effect: 'opravuje budovy ako ďalšia dielňa' },
  braces: { name: 'Oceľové výstuhy', effect: 'otrasy sú o polovicu slabšie' },
  tape: { name: 'Nahrávka z tábora', effect: 'z výpravy nám uveria ďalší dvaja' },
  people: { name: 'Spiaca dvojica', effect: 'dvaja z výpravy budú v bezpečí na stanici' },
  stock: { name: 'Zabudnutý sklad', effect: 'zásoby, zakaždým polovica predošlých' },
};
export const ROOMS: Record<RoomKind, { name: string; hint: string }> = {
  entrance: { name: 'Výťah hore', hint: 'koniec zostupu' },
  hall: { name: 'Prázdna sieň', hint: '' },
  crates: { name: 'Debny', hint: `+${TREK.crates} mat.` },
  barrels: { name: 'Sudy', hint: `+${TREK.barrels} pal.` },
  warm: { name: 'Teplý výver', hint: '' },
  rubble: { name: 'Zával', hint: `za ním +${TREK.behindRubble} mat.` },
  gap: {
    name: 'Trhlina',
    hint: `+${TREK.behindGap} mat., v ${TREK.fall * 100} % pád o ${TREK.fallHeat}`,
  },
  voice: { name: 'Hlas v ľade', hint: '' },
  relic: { name: 'Cieľ', hint: 'cieľ zostupu' },
};
/** Čo ešte môže zohriať výpravu; radí len to, čo naozaj vystačí. */
export function help(lack: number, stove: boolean, nurse: boolean) {
  const heat = stove ? 0 : TREK.stoveHeat;
  const care = nurse ? 0 : TREK.nurse;
  if (heat >= lack && care >= lack) return 'Pomôžu kachle alebo Nina.';
  if (heat >= lack) return 'Pomôžu kachle.';
  if (care >= lack) return 'Pomôže Nina.';
  if (heat + care >= lack && heat > 0 && care > 0) return 'Pomôžu len kachle spolu s Ninou.';
  return 'Zachráni ich len teplý výver.';
}

/** Čo hráč vie o miestnosti vopred; s človekom na rukách sa zásoby neberú. */
export const roomHint = (t: Trek, kind: RoomKind) => {
  if (kind === 'warm') return `zohreje o ${warmth(warmFound(t))}`;
  if (handsFree(t)) return ROOMS[kind].hint;
  if (kind === 'gap') return `v ${TREK.fall * 100} % pád o ${TREK.fallHeat}`;
  return ['crates', 'barrels', 'rubble'].includes(kind) ? '' : ROOMS[kind].hint;
};
export const PASSAGES: Record<Passage, string> = {
  calm: 'Sonda hlási pokojné chodby.',
  rubble: 'Sonda hlási chodby plné závalov. Zíde sa niekto, kto ich vie prejsť.',
  gaps: 'Sonda hlási samé trhliny. Zíde sa teplo navyše.',
};
export const NEWS: Record<TrekNews, (t: Trek) => string> = {
  start: () => 'Výťah ich spustil do tmy. Svetlo dosiahne len do vedľajších miestností.',
  hall: () => 'Nič, len ich vlastné kroky.',
  crates: () => `Našli debny: +${TREK.crates} materiálu.`,
  barrels: () => `Plné sudy: +${TREK.barrels} paliva.`,
  warm: (t) => `Zo skaly ide para. Zohriali sa: +${warmth(warmFound(t) - 1)} teplo.`,
  rubble: (t) =>
    `Prekopali sa závalom. ${handsFree(t) ? `Za ním bolo ${TREK.behindRubble} materiálu.` : 'Zásoby za ním nechali, ruky majú plné.'}`,
  cleared: (t) =>
    `Karol našiel cestu pomedzi balvany. ${handsFree(t) ? `Za nimi bolo ${TREK.behindRubble} materiálu.` : 'Zásoby za nimi nechali, ruky majú plné.'}`,
  gap: (t) =>
    handsFree(t)
      ? `Trhlinu preskočili a na druhej strane našli ${TREK.behindGap} materiálu.`
      : 'Trhlinu preskočili. Materiál za ňou nechali, ruky majú plné.',
  fell: (t) =>
    `Doska praskla. Vyliezli mokrí: −${TREK.fallHeat} teplo.${handsFree(t) ? ' Materiál za trhlinou však majú.' : ''}`,
  voice: () => 'Eva priložila ucho k ľadu a dlho hovorila. Hučanie na chvíľu stíchlo.',
  silence: () => 'V ľade niečo hučí. Bez Evy tomu nikto nerozumie.',
  collapse: () => 'Ľad sa pohol a chodba, ktorou prišli, sa zasypala. Domov musia inadiaľ.',
  full: () => 'Na zásoby už nemajú voľné ruky.',
  relic: (t) =>
    t.target === 'people'
      ? 'Našli ich. Sú studení, ale dýchajú. Teraz ich treba dostať hore.'
      : `Majú to! ${RELICS[t.target].name}. Teraz už len naspäť.`,
  back: () => 'Tu už boli.',
  rope: () => `Lano za nimi je prerezané. Museli liezť po ľade: −${TREK.rope} teplo.`,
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
              .join(' a '),
          ),
      ),
    ].join(', ');
  return [
    pairs(true) && `Niekto prerezal lano, keď išli: ${pairs(true)}.`,
    pairs(false) && `S celým lanom sa vrátili: ${pairs(false)}. Zradca však neškodí zakaždým.`,
  ]
    .filter(Boolean)
    .join('\n');
};

/** Čo stojí tvrdá voľba; sedí s `harden` v cards.ts. */
const less = (rest: (loss: string) => string) => (s: Station) =>
  rest(
    s.trust > 0
      ? 'jeden človek nám prestane veriť'
      : 'dole nám už neverí nikto a jeden z našich na 40 sekúnd odmietne pracovať',
  );
/** Nová dôvera; keď nám už veria všetci dole, voľba to musí priznať. */
const more =
  (rest: (gain: string) => string, gain = 'uverí nám ďalší človek') =>
  (s: Station) =>
    rest(
      s.trust >= below(s)
        ? 'ďalší otras bude slabší, lebo nás výprava varuje (veria nám už všetci)'
        : gain,
    );

/** Dvojice, ktoré zablúdili od dverí. */
const STRAYS = ['Jozef a Ladislav', 'Oľga a Emil'];
/** Kde ktorá dvojica zaspala; sedí s miestnosťami v `STRAY_KINDS`. */
const STRAY_PLACES = [
  'Nie všetci ostali pokope. Sonda našla dvoch v bočnej chodbe, spia opretí o seba. Chceli sa prekopať von sami, cesta k nim je samý zával.',
  'Títo dvaja ostali kúsok od dverí. Pod chodbou sú trhliny, strop praská a len čo ich zdvihneme, cesta za nami sa zasype.',
];

/** Čo vieme o zradcovi. Závery necháva na hráča, stopa môže byť nastražená. */
const known = (s: Station) =>
  [traits(s), s.evidence.length > 0 && `Pri zostupoch:\n${evidenceText(s)}`]
    .filter(Boolean)
    .join('\n');
const traits = (s: Station) =>
  s.traces === 0
    ? 'Priamu stopu ešte nemáme.'
    : `Stopy: ${clues(s)
        .slice(0, s.traces)
        .map((trait, i) => TRACES[trait][i === 1 && s.planted ? 'doubt' : 'short'])
        .join('; ')}.`;

export const NOTES: Record<NoteId, { title: string; text: Text }> = {
  crew: {
    title: 'Traja podozriví',
    text: (s) =>
      `Von sa vtedy dostali len traja ľudia.\n${SUSPECTS.map((id) => `${NAMES[id]}: ${ROSTER[id]}`).join('\n')}\nKto škodí tu hore, bude škodiť aj pri zostupoch pod ľad.${s.evidence.length > 0 ? `\n${evidenceText(s)}` : ''}`,
  },
  trace1: { title: 'Prvá stopa', text: (s) => TRACES[clues(s)[0]!].find },
  trace2: { title: 'Druhá stopa', text: (s) => TRACES[clues(s)[1]!][s.planted ? 'fake' : 'find'] },
  brother: {
    title: 'Priznanie',
    text: (s) =>
      `„Áno, robím to pre ústav,“ povie ${traitor(s)}. „O tých ľuďoch vedia od začiatku. V roku 2003 poslali dole môjho brata Adama, aby dvere zavrel. Sľúbili, že mi ho vrátia, ak vás zastavím.“`,
  },
  cache: {
    title: 'Debny z roku 1958',
    text: 'Zásoby stratenej výpravy, nedotknuté. V denníku vedúcej Ireny je posledná veta: „Ľad pod táborom v noci hučí. Zajtra ideme dole.“',
  },
  wreck: {
    title: 'Opustené vozidlo',
    text: 'Pásy sú zamrznuté, ale kľúč ostal v zapaľovaní. Jedenásť ľudí jednoducho vystúpilo a odišlo pešo. V kabíne je mapa s krížikom juhovýchodne od nás.',
  },
  shard: {
    title: 'Kus kovu',
    text: 'Nemá zvary ani stopy po nástrojoch. A je o jedenásť stupňov teplejší než ľad, v ktorom ležal.',
  },
  camp: {
    title: 'Tábor bez ľudí',
    text: 'Stany stoja, akoby ich opustili pred hodinou, a kachle sú ešte vlažné. Na stole je rozohraná partia šachu. V kalendári je posledný preškrtnutý deň 2. marec 1958.',
  },
  antenna: {
    title: 'Hučanie je hlas',
    text: 'Stará anténa mieri dole, do ľadu, a jej záznamník nahráva hučanie už desiatky rokov. Eva nahrávku pustila dvanásťtisíckrát rýchlejšie a všetci stíchli. Je to muž. Počíta do troch a znova od začiatku.',
  },
  pod: {
    title: 'Zavretá schránka',
    text: 'Je veľká ako auto a na veku má kriedou napísané: „Pre tých, čo prídu po nás. Neotvárať, kým nezaklopeme.“ Kov je ten istý, na akom sa zastavil náš vrták.',
  },
  glove: {
    title: 'Rukavica v ľade',
    text: 'Uprostred ľadového jadra je zamrznutá rukavica. V podšívke sú vyšité písmená A. B. Eva ich spoznala hneď. Vyšívala ich jej babka.',
  },
  steps: {
    title: 'Schody',
    text: 'Vedľa vrtu sú v ľade vysekané schody, široké akurát pre jedného. Stopy na nich vedú len dole. Jedenásť párov a jeden navyše, z topánok, aké sa v roku 1958 ešte nerobili.',
  },
  lamp: {
    title: 'Lampa, ktorá svieti',
    text: 'V bočnej chodbe visí petrolejka a horí. Nikto z nás ju nezapálil. Podľa hladiny petroleja svieti asi dva dni.',
  },
  knock: {
    title: 'Niekto klope',
    text: 'Tavič na chvíľu stíchol a vtedy sme to počuli. Tri údery do kovu, ticho, tri údery. Medzi prvým a druhým ubehlo dvadsať minút.',
  },
  slow: {
    title: 'Hodiny dole meškajú',
    text: 'Spustili sme do vrtu hodinky. Hore prešla hodina, na nich neprešla ani sekunda. Pre výpravu dole je stále marec 1958. Zišli tam predvčerom.',
  },
  list: {
    title: 'Zoznam mien',
    text: 'V otvore bola plechovka s papierom. Jedenásť mien, jedlo na tri dni a dole veta: „Nevŕtajte naplno, všetko sa tu trasie.“ Odteraz ich každý otras pri vŕtaní naplno vystraší.',
  },
  photo: {
    title: 'Kamera ich vidí',
    text: 'Stoja v kruhu a pozerajú hore do nášho svetla. Eva ich počíta tretíkrát a vždy jej vyjde o jedného viac, než by ich tam malo byť. Ten navyše stojí bokom a opiera sa o dvere.',
  },
  cable: {
    title: 'Počujeme ich',
    text: 'Spustili sme dole mikrofón a dva dni skladali jednu vetu. Je od Antona, Evinho deda. „Ako dlho sme preč? Včera tu hore ešte nikto nebol.“',
  },
  door: {
    title: 'Dvere sa zatvárajú rýchlejšie',
    text: 'Hučanie sa zrýchľuje, lebo čas dole dobieha ten náš. Keď sa stretnú, dvere sa zavrú navždy. Tam dole im začína byť zima.',
  },
  anomaly: {
    title: 'Všetko ukazuje na jedno miesto',
    text: 'Mapa, hučanie aj teplo smerujú do tej istej doliny na juhovýchode. Pod ľadom je niečo okrúhle a veľké ako celá naša základňa.',
  },
};

export const CARGO_NAMES: Record<Cargo, string> = {
  material: 'Materiál',
  fuel: 'Palivo',
  both: 'Oboje',
};
export const cargoText = (s: Station, cargo: Cargo) => {
  const { material, fuel } = freight(s, cargo);
  return [material && `${Math.round(material)} materiálu`, fuel && `${Math.round(fuel)} paliva`]
    .filter(Boolean)
    .join(' a ');
};

/** Prečo sa voľba, ktorá chce ľudí, nedá vybrať. */
const idle = (s: Station, people: number) =>
  crew(s).free < people ? ' (nemáme voľných ľudí)' : '';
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
      { label: 'Rozobrať debny', effect: '+25 materiálu' },
      { label: 'Preštudovať denníky', effect: 'vysielač hľadá o 60 % rýchlejšie' },
    ],
  },
  wreck: {
    ...found('wreck'),
    options: [
      { label: 'Opraviť vozidlo', effect: '−20 materiálu, budeme mať o vozidlo viac' },
      { label: 'Odčerpať nádrž', effect: '+30 paliva' },
    ],
  },
  shard: {
    ...found('shard'),
    options: [
      {
        label: 'Zapojiť ho do siete',
        effect: '+4 energie natrvalo, ale otrasy budú o polovicu silnejšie',
      },
      { label: 'Zamknúť do olovenej skrine', effect: 'teraz nič, neskôr sa môže zísť' },
    ],
  },
  anomaly: {
    ...found('anomaly'),
    options: [{ label: 'Pripraviť vrt', effect: 'odomkne vrtnú vežu' }],
  },
  camp: {
    ...found('camp'),
    options: [
      {
        label: 'Vziať kachle',
        effect: 'veliteľstvo aj ubytovne potrebujú v zime o 1 energiu menej',
      },
      { label: 'Odčerpať nádrže', effect: '+35 paliva' },
    ],
  },
  antenna: {
    ...found('antenna'),
    options: [
      {
        label: 'Nechať anténu stáť',
        effect: 'začujeme aj počasie: búrky poškodia budovy o tretinu menej',
      },
      { label: 'Rozobrať anténu', effect: '+40 materiálu' },
    ],
  },
  pod: {
    ...found('pod'),
    options: [
      {
        label: 'Otvoriť schránku',
        effect: (s) =>
          `+70 materiálu${s.material + 70 > RULES.store ? (s.material >= RULES.store ? ' (sklad je plný, prepadne)' : ` (do skladu sa zmestí len ${Math.floor(RULES.store - s.material)})`) : ''}, ale príde silný otras a niekto si to zapamätá`,
      },
      { label: 'Nechať ju zavretú', effect: 'nič sa nezmení' },
    ],
  },
  metal: {
    title: 'Vrták narazil na kov',
    text: 'Pod prvou vrstvou ľadu je hladká platňa a vrták z nej odškrabol len malú vzorku. V tej istej chvíli sa v okolí ozvali tri nové signály.',
    options: [
      { label: 'Vzorku si nechať', effect: 'laboratórium skúma o štvrtinu rýchlejšie' },
      { label: 'Predať ju ústavu', effect: '+40 materiálu' },
    ],
  },
  plan: {
    title: 'Vieme, ako cez kov',
    text: 'Kov zmäkne, keď ho dlho zahrievame na teplotu ľudského tela. Presne takú teplotu má schránka. Potrebujeme tavič a veľa energie.',
    options: [{ label: 'Pripraviť tavič', effect: 'odomkne novú budovu' }],
  },
  hollow: {
    title: 'Pod kovom je dutina',
    text: (s) =>
      `Kamera zišla do tmy a hlboko pod ňou svietia malé svetlá, je ich ${below(s)}. Strop nad dutinou praská. Posledná vrstva bude najhoršia.`,
    options: [
      { label: 'Spevniť strop', effect: '−40 materiálu, otrasy ostanú rovnaké' },
      { label: 'Vŕtať hneď ďalej', effect: 'otrasy v poslednej vrstve budú o 40 % silnejšie' },
    ],
  },
  cold: {
    title: 'Dole mrznú',
    text: 'Vrt pustil do dutiny náš vzduch a svetlá sa zhlukli k sebe. Hadicou by sa im dalo hnať dole teplo, ale zožerie toľko energie čo celá budova. Kým im bude zima, budú nám veriť čoraz menej.',
    options: [
      {
        label: 'Hriať ich',
        effect: `−${RULES.airing} energie až do konca vŕtania, dá sa kedykoľvek vypnúť`,
      },
      {
        label: 'Zatiaľ nie',
        effect: 'pri každom ďalšom náleze nám jeden človek prestane veriť, zapnúť sa to dá neskôr',
      },
    ],
  },
  birthday: {
    title: 'Kuchár má narodeniny',
    text: 'Navrhuje rozkúriť v jedálni a na jeden večer zabudnúť, kde sme.',
    options: [
      { label: 'Oslavujeme', effect: '−8 paliva, +35 % tepla' },
      { label: 'Teraz nie je čas', effect: 'nič sa nezmení' },
    ],
  },
  guest: {
    title: 'Návšteva z univerzity',
    text: 'Traja profesori by sa radi pozreli na stanicu. Niekto sa im však bude musieť venovať.',
    options: [
      { label: 'Pozvať ich', effect: '+30 materiálu, na 60 sekúnd o 2 ľudí menej' },
      { label: 'Ospravedlniť sa', effect: 'nič sa nezmení' },
    ],
  },
  crack: {
    title: 'Trhlina medzi budovami',
    text: 'Ráno bola na prst, na obed sa do nej zmestí topánka.',
    options: [
      { label: 'Zasypať a spevniť', effect: '−20 materiálu' },
      { label: 'Nechať tak', effect: 'jedna náhodná budova sa pokazí' },
    ],
  },
  short: {
    title: 'Skrat v rozvodoch',
    text: 'Elektrikárka chce vypnúť celú stanicu a nájsť chybu. Mechanik tvrdí, že to vydrží.',
    options: [
      { label: 'Vypnúť a opraviť', effect: '−20 % tepla' },
      { label: 'Veriť mechanikovi', effect: 'v polovici prípadov sa pokazia všetky generátory' },
    ],
  },
  tanker: {
    title: 'Uviaznutá cisterna',
    text: 'Pár kilometrov od nás zapadla cisterna. Keď ju vytiahneme, vodič sa s nami podelí.',
    options: [
      {
        label: 'Poslať ľudí',
        effect: (s) => `+40 paliva, na 45 sekúnd o 2 ľudí menej${idle(s, 2)}`,
      },
      { label: 'Nemáme koho', effect: 'nič sa nezmení' },
    ],
  },
  voice: {
    title: 'Hlas vo vysielačke',
    text: 'Niekto číta čísla. Naše súradnice. Hlas nepoznáme.',
    options: [
      { label: 'Odpovedať', effect: 'príde 45 materiálu, alebo búrka' },
      { label: 'Mlčať', effect: 'nič sa nezmení' },
    ],
  },
  talkKarol: {
    title: 'Karol a starý motor',
    text: (s) =>
      `Karol v noci rozobral motor z pásového vozidla, lebo vraj zle dýchal. Nad ponkom má pripnutú rodinnú fotku. ${photo(s, 'karol', 'Pýtaš sa na ňu a Karol vymenuje všetkých aj s prezývkami.', 'Pýtaš sa na ňu a Karol ju otočí k stene.')} „Dajte mi súčiastky a prejdem celú stanicu.“`,
    options: [
      { label: 'Dať mu ich', effect: '−15 materiálu, opraví štvrtinu opotrebenia všade' },
      { label: 'Poslať ho spať', effect: 'nič sa nezmení' },
    ],
  },
  talkNina: {
    title: 'Nina má čaj',
    text: (s) =>
      `Nina nosí po večeri čaj každému, kto má službu. Dnes si k tebe prisadla. ${photo(s, 'nina', 'Rozpráva o bratoch, ktorí jej do batoha tajne pribalili dvoje teplých ponožiek.', 'Keď sa spýtaš na rodinu, dlho mieša čaj, hoci si doň cukor nedala.')} Susedom vraj môže požičať lieky a oni nám niečo dajú.`,
    options: [
      {
        label: 'Vypýtať materiál',
        effect: (s) =>
          `+25 materiálu${s.material >= RULES.store ? ' (sklad je plný, prepadne)' : ''}`,
      },
      {
        label: 'Vypýtať palivo',
        effect: (s) => `+20 paliva${s.fuel >= RULES.store ? ' (nádrž je plná, prepadne)' : ''}`,
      },
    ],
  },
  talkOskar: {
    title: 'Oskar nespí',
    text: (s) =>
      `Oskar sedí pri vysielačke so slúchadlami na jednom uchu. ${photo(s, 'oskar', 'Práve dovolal domov a celá rodina mu naraz kričala do telefónu.', 'Domov nevolá. Vraj tam už nemá kto zdvihnúť, a hneď zmení tému.')} „Keď ma tu necháte, vyčítam z praskania, kadiaľ búrka pôjde, a získame čas.“`,
    options: [
      {
        label: 'Nechať ho počúvať',
        effect: 'o minútu viac času do búrky, na 40 sekúnd o človeka menej',
      },
      { label: 'Poslať ho spať', effect: 'nič sa nezmení' },
    ],
  },
  tired: {
    title: 'Ľudia sú na dne',
    text: 'Niekoľko nocí nikto poriadne nespal. Hučanie počuť aj cez vankúš.',
    options: [
      { label: 'Dať im voľno', effect: 'na 40 sekúnd o 3 ľudí menej' },
      { label: 'Zlepšiť ubytovanie', effect: '−25 materiálu' },
    ],
  },
  penguin: {
    title: 'Tučniak v garáži',
    text: 'Prišiel sám, sadol si k ohrievaču a odmieta odísť. Mechanici mu už dali meno.',
    options: [
      {
        label: 'Nech ostane',
        effect: '−10 paliva, ľudia ožijú a opravia štvrtinu opotrebenia všade',
      },
      { label: 'Odniesť ho k moru', effect: 'nič sa nezmení' },
    ],
  },
  volunteers: {
    title: 'Hlásia sa dobrovoľníci',
    text: 'Dvaja ľudia zo susednej stanice počuli, čo tu robíme. Prídu, ak im zaplatíme výstroj.',
    options: [
      { label: 'Prijať ich', effect: '−60 materiálu, natrvalo o 2 ľudí viac' },
      { label: 'Poďakovať', effect: 'nič sa nezmení' },
    ],
  },
  choir: {
    title: 'Dole spievajú',
    text: 'Hučanie má dnes melódiu. Eva ju spoznala, stará mama jej ju spievala pred spaním.',
    options: [
      {
        label: 'Spievať s nimi',
        effect: (s) => more((gain) => `na 40 sekúnd o 3 ľudí menej, ${gain}${idle(s, 3)}`)(s),
      },
      { label: 'Nahrať to a predať rádiu', effect: '+30 materiálu' },
      { label: 'Len počúvať', effect: 'nič sa nezmení' },
    ],
  },
  letters: {
    title: 'Listy do prázdna',
    text: 'Rodiny písali výprave ešte roky po tom, čo zmizla. Eva má tie listy v krabici a chce ich prečítať do ľadu. Treba ich nahrať a spomaliť, je to práca na celú zmenu.',
    options: [
      {
        label: 'Prečítať ich',
        effect: (s) => more((gain) => `na 60 sekúnd o 4 ľudí menej, ${gain}${idle(s, 4)}`)(s),
      },
      { label: 'Teraz nie', effect: 'nič sa nezmení' },
    ],
  },
  silent: {
    title: 'Dole prestali počítať',
    text: 'Hučanie stíchlo, prvý raz, odkedy sme tu. Možno im je zima, možno si myslia, že sme odišli.',
    options: [
      { label: 'Hnať im dole teplý vzduch', effect: '−30 paliva, začnú znova počítať' },
      { label: 'Počkať', effect: less((loss) => loss) },
    ],
  },
  leak: {
    title: 'Nádrž sa nakláňa',
    text: 'Ľad pod nádržou povolil. Do rána sa prevráti.',
    options: [
      { label: 'Podoprieť ju', effect: '−35 materiálu' },
      { label: 'Zachrániť, čo sa dá', effect: 'prídeme o dve pätiny paliva' },
    ],
  },
  crew: {
    ...found('crew'),
    options: [{ label: 'Zapamätať si to', effect: 'nájdeš to v denníku' }],
  },
  trace1: { ...found('trace1'), options: [{ label: 'Zapísať', effect: 'nájdeš to v denníku' }] },
  trace2: { ...found('trace2'), options: [{ label: 'Zapísať', effect: 'nájdeš to v denníku' }] },
  cut: {
    title: 'Niekto prestrihol káble',
    text: 'Vysielač v noci stíchol. Búrka to nebola, káble sú prestrihnuté a nahrávky zmazané. Cudzie vozidlo tu nebolo. Urobil to niekto z nás.',
    options: [
      { label: 'Pátrať potichu', effect: 'vysielač treba opraviť' },
      {
        label: 'Povedať to všetkým',
        effect:
          'vysielač treba opraviť, na 40 sekúnd o 2 ľudí menej, ale ďalšia veľká sabotáž bude slabšia',
      },
    ],
  },
  search: {
    title: 'Kto to robí?',
    text: (s) =>
      `${s.choices.search === undefined ? 'Eva navrhuje prehľadať okolie vysielača skôr, než stopy zafúka.' : 'V noci pri vysielači zasa niekto bol. Sneh okolo je ešte mäkký, dá sa tam niečo nájsť.'}\n${known(s)}`,
    options: [
      { label: 'Hľadať stopy', effect: 'na 40 sekúnd o 2 ľudí menej, nájdeme stopu' },
      { label: 'Nemáme na to ľudí', effect: 'nič sa nezmení' },
    ],
  },
  again: {
    title: 'Stalo sa to znova',
    text: 'V generátoroch je piesok. Kto to urobil, vie presne, čo robí, a začína sa ponáhľať.',
    options: [
      {
        label: 'Hľadať stopy',
        effect: 'generátory treba opraviť, na 40 sekúnd o 2 ľudí menej, nájdeme stopu',
      },
      { label: 'Dať to do poriadku', effect: 'generátory treba opraviť' },
    ],
  },
  accuse: {
    title: 'Kto z nás to je?',
    text: (s) =>
      `Všetci sedia v jedálni a mlčia. Ak sa pomýlime, odíde nevinný človek a zradca ostane.\n${known(s)}`,
    options: [
      { label: 'Karol', effect: ROSTER.karol },
      { label: 'Nina', effect: ROSTER.nina },
      { label: 'Oskar', effect: ROSTER.oskar },
      { label: 'Neobviniť nikoho', effect: 'zradca ostane medzi nami' },
    ],
  },
  wrong: {
    title: (s) => `${NAMES[s.left.at(-1)!]} za to nemôže`,
    text: 'Poslali sme preč nevinného človeka. V tú istú noc zmizli z dielne kliešte. Ten, koho hľadáme, sa na nás ďalej usmieva pri raňajkách.',
    options: [{ label: 'Pokračovať', effect: 'posádka má natrvalo o človeka menej' }],
  },
  brother: {
    ...found('brother'),
    options: [
      { label: 'Odpustiť', effect: (s) => `${traitor(s)} ostane a bude nám pomáhať` },
      {
        label: 'Poslať preč',
        effect:
          '+30 materiálu z ukrytých zásob, natrvalo o človeka menej, na konci sa preto postaráme o jedného z výpravy menej',
      },
    ],
  },
  order: {
    title: 'Rozkaz z ústavu',
    text: 'Volá riaditeľ ústavu, ktorý nám platí lety. „Okamžite prestaňte vŕtať a dieru zasypte. Tí ľudia sú oficiálne mŕtvi a tak to ostane.“',
    options: [
      {
        label: 'Odmietnuť',
        effect: more((gain) => `vrtuľník bude voziť polovicu, ${gain}`),
      },
      {
        label: 'Sľúbiť to a vŕtať ďalej',
        effect: (s) =>
          less(
            (loss) =>
              `+40 materiálu, ${s.exposed ? 'ústav sa pravdu nedozvie' : 'zradca to môže ústavu prezradiť'}, ${loss}`,
          )(s),
      },
      {
        label: 'Zverejniť nahrávku',
        effect:
          'vrtuľník bude voziť polovicu, okolité stanice o chvíľu pošlú 60 materiálu a 40 paliva',
      },
    ],
  },
  raid: {
    title: (s) => (s.exposed ? 'Ticho v dielni' : 'Zradca udrel naplno'),
    text: (s) =>
      s.perks.ally
        ? `${traitor(s)} celú noc nespí a ráno je na stanici opravená každá skrutka. „Dlžím vám to. A Adamovi tiež.“`
        : s.exposed
          ? 'Prvá noc bez strachu. Nikto nič neprestrihol a kuchár upiekol koláč.'
          : s.order === 'pretend'
            ? 'Ústav vie, že vŕtame ďalej. Niekto im to povedal a potom rozbil vrtnú vežu.'
            : 'Niekto v noci rozbil vrtnú vežu. Na stene je kriedou napísané: „Prestaňte, kým sa dá.“',
    options: [
      {
        label: 'Do práce',
        effect: (s) =>
          s.perks.ally
            ? 'všetky budovy sú opravené'
            : s.exposed
              ? 'nič sa nepokazilo'
              : `vrtnú vežu${s.perks.alert ? '' : ' aj generátory'} treba opraviť${s.order === 'pretend' ? ', vrtuľník bude voziť polovicu' : ''}`,
      },
    ],
  },
  whom: {
    title: 'Komu veriť?',
    text: (s) =>
      `Irena píše: „Je tu cudzí muž. Zavrel nás tu, nepočúvajte ho.“ Potom príde druhá správa: „Som Adam. Mal som tie dvere zavrieť, ale boli za nimi ľudia. Držím ich.“${s.exposed ? ` To meno už poznáme od niekoho iného.` : ''}`,
    options: [
      {
        label: 'Veriť Irene',
        effect: (s) =>
          `${s.trust < below(s) ? 'z výpravy nám uverí ďalší človek' : 'výprava nám ohlási ďalší otras, bude slabší'}, Adam nám prestane odpovedať a na konci dvere nepodrží`,
      },
      { label: 'Veriť Adamovi', effect: less((loss) => `${loss}, Adam bude pri dverách`) },
    ],
  },
  hinge: {
    title: 'Dvere niekto drží',
    text: 'Teraz je to jasné. Dvere sa od roku 1958 kúsok po kúsku zatvárajú. Keď dole zišiel dvanásty muž, oprel sa do nich ramenom a odvtedy ich drží. Keď pustí, zavrú sa. V závese chýba kus kovu, asi taký veľký ako ten, čo sme našli na začiatku.',
    options: [
      {
        label: (s) => (s.perks.shard ? 'Nechať ho v sieti' : 'Rozumieme'),
        effect: (s) =>
          s.perks.shard
            ? `energia ostane, ale dvere bude musieť podržať niekto iný${s.perks.ally || s.perks.adam ? '' : ' a zatiaľ nemáme koho'}`
            : `ten kus máme v olovenej skrini, zakliniť ním dvere bude stáť ${RULES.wedge} materiálu`,
      },
      {
        label: 'Odpojiť ho zo siete',
        effect: `−4 energie natrvalo, otrasy zoslabnú a dvere sa budú dať zakliniť za ${RULES.wedge} materiálu`,
      },
    ],
  },
  hold: {
    title: 'Kto podrží dvere?',
    text: 'Výprava sa rozbehla k svetlu, no krídlo dverí sa hýbe. Niekto alebo niečo musí dvere udržať, kým všetci prejdú.',
    options: [
      {
        label: 'Zakliniť ich kusom kovu',
        effect: (s) =>
          s.perks.shard
            ? 'nedá sa, kus kovu je zapojený v sieti'
            : `−${RULES.wedge} materiálu, vyjde každý, kto nám verí a máme preň miesto, aj Adam`,
      },
      {
        label: (s) => (s.perks.ally ? `Dvere podrží ${traitor(s)}` : 'Dvere podrží niekto z nás'),
        effect: (s) =>
          s.perks.ally
            ? `vyjde každý, kto nám verí a máme preň miesto, aj Adam; ${traitor(s)} ostane dole namiesto neho`
            : 'nedá sa, z posádky dole nikto ostať nechce',
      },
      {
        label: 'Dvere podrží Adam',
        effect: (s) =>
          s.perks.adam
            ? 'vyjde každý, kto nám verí a máme preň miesto, Adam ostane dole'
            : 'nedá sa, Adamovi sme neverili',
      },
      {
        label: 'Len utekať',
        effect: 'vyjde polovica z tých, čo nám veria, ak máme pre nich miesto',
      },
    ],
  },
  glove: {
    ...found('glove'),
    options: [
      { label: 'Nechať ju Eve', effect: 'Eva sa začne učiť dedovu morzeovku, neskôr sa zíde' },
      { label: 'Poslať ju ústavu', effect: '+30 materiálu' },
    ],
  },
  steps: {
    ...found('steps'),
    options: [
      { label: 'Obísť ich', effect: 'schody ostanú celé, neskôr sa zídu' },
      { label: 'Rozobrať výstuhy', effect: '+30 materiálu' },
    ],
  },
  lamp: {
    ...found('lamp'),
    options: [
      { label: 'Doliať petrolej', effect: '−10 paliva, niekomu tam dole ostane svetlo' },
      { label: 'Nechať ju tak', effect: 'nič sa nezmení' },
    ],
  },
  knock: {
    ...found('knock'),
    options: [
      {
        label: 'Zaklopať späť',
        effect: (s) =>
          `${['', 'uverí nám ďalší človek', 'uveria nám ďalší dvaja ľudia', 'uveria nám ďalší traja ľudia', 'uveria nám ďalší štyria ľudia'][knockTrust(s)]}${s.perks.grudge ? ' (bolo by ich viac, keby sme neotvorili schránku)' : ''}, ale príde otras${s.choices.pod === 1 ? '; schránku teraz otvoríme so súhlasom výpravy, +40 materiálu' : ''}`,
      },
      { label: 'Neodpovedať', effect: 'nič sa nezmení' },
    ],
  },
  slow: {
    ...found('slow'),
    options: [
      {
        label: 'Poslať im dnešné noviny',
        effect: more((gain) => `−15 materiálu na puzdro, ${gain}`),
      },
      { label: 'Zatiaľ im to nehovoriť', effect: 'nič sa nezmení' },
    ],
  },
  list: {
    ...found('list'),
    options: [
      { label: 'Spustiť im jedlo', effect: more((gain) => `−20 materiálu, ${gain}`) },
      { label: 'Vŕtať ďalej', effect: 'nič nestojí ani nepridá' },
    ],
  },
  photo: {
    ...found('photo'),
    options: [
      { label: 'Zhasnúť reflektor', effect: more((gain) => gain) },
      {
        label: 'Svietiť a predať zábery',
        effect: less((loss) => `+40 materiálu, ${loss}`),
      },
    ],
  },
  cable: {
    ...found('cable'),
    options: [
      {
        label: 'Povedať im pravdu',
        effect: more((gain) => `teraz príde otras a poškodí budovy; ${gain}`),
      },
      { label: 'Povedať len, že ideme', effect: 'nič sa nezmení' },
    ],
  },
  door: {
    ...found('door'),
    options: [
      { label: 'Spustiť im kachle', effect: more((gain) => `−25 paliva, ${gain}`) },
      { label: 'Len vŕtať', effect: 'nič sa nezmení' },
    ],
  },
  stray: {
    title: (s) => `Zaspali v ľade: ${STRAYS[s.strays - 1]}`,
    text: (s) =>
      `${frozen(s) > 0 ? 'Eva sa s nikým nerozpráva, odkedy sme tých predošlých nechali v ľade. ' : ''}${STRAY_PLACES[s.strays - 1]} Chodba zamŕza. Hore budú spať až do konca a niekto sa o nich musí starať, na každého jeden voľný človek.`,
    options: [
      {
        label: 'Zostúpiť po nich',
        effect: (s) =>
          less(
            (loss) =>
              `vyraziť musíme do ${Math.floor(strayTime(s) / 60)} min${strayTime(s) % 60 ? ` ${strayTime(s) % 60} s` : ''}; ak to nestihneme, ostanú v ľade a ${loss}`,
          )(s),
      },
      { label: 'Prevŕtať sa k nim', effect: '−60 materiálu, −40 paliva, obaja budú hneď hore' },
      { label: 'Nechať ich tam', effect: less((loss) => `týchto dvoch už nezachránime, ${loss}`) },
    ],
  },
  late: {
    title: 'Chodba zamrzla',
    text: 'Prišli sme neskoro. Dvojica ostala za stenou ľadu. Dýcha a spí ďalej, ale von ju už nedostaneme.',
    options: [{ label: 'Pokračovať', effect: less((loss) => `zachránime o dvoch menej, ${loss}`) }],
  },
  freeze: {
    title: 'Stanica mrzne',
    text: (s) => {
      const broken = s.buildings.some((b) => b.type === 'generator' && b.wear >= 1);
      return `Voda v pohároch dostáva ľadovú kôrku. Chýba energia: ${lacking(s)}. ${broken ? 'Generátor je pokazený, jeho oprava pomôže najviac.' : s.fuel <= 0 ? 'Generátory stoja bez paliva.' : 'Treba nový zdroj, alebo menej budov.'} Keď teplo klesne na nulu, musíme odísť.`;
    },
    options: [
      {
        label: 'Kúriť naftou z nádrže',
        effect: (s) =>
          `−40 paliva, +40 % tepla; energia chýba ďalej${s.fuel >= 40 ? `, v nádrži ostane ${Math.floor(s.fuel - 40)}` : ''}`,
      },
      {
        label: 'Vypnúť, čo sa dá',
        effect: 'budovy sa vypínajú, kým energia nevystačí; vrt a tavič až nakoniec',
      },
      { label: 'Vyriešim to inak', effect: 'nič sa nezmení' },
    ],
  },
  flu: {
    title: 'Chrípka na stanici',
    text: (s) =>
      `Dvaja ľudia majú horúčku. ${s.left.includes('nina') ? 'Mali by ostať v posteli' : 'Nina ich chce nechať v posteli'}, ale práce je veľa.`,
    options: [
      { label: 'Nechať ich vyležať', effect: 'na 45 sekúnd o 2 ľudí menej' },
      { label: 'Pracovať ďalej', effect: 'v kotolni to nestíhajú, −30 % tepla' },
    ],
  },
  neighbour: {
    title: 'Volanie z ruskej stanice',
    text: 'Susedom dochádza palivo a prosia o pomoc. Sľubujú, že sa odvďačia dielmi, keď ich dovezie traktor.',
    options: [
      { label: 'Poslať palivo', effect: '−15 paliva, o minútu +45 materiálu' },
      { label: 'Odmietnuť', effect: 'nič sa nezmení' },
    ],
  },
  pipe: {
    title: 'Prasklo potrubie',
    text: 'Z nádrže kvapká nafta rovno do snehu.',
    options: [
      { label: 'Vymeniť celý úsek', effect: '−15 materiálu' },
      { label: 'Zalepiť páskou', effect: 'vytečie 18 paliva' },
    ],
  },
  ministry: {
    title: 'Ministerstvo ponúka výmenu',
    text: 'Pošlú zásoby navyše, ak im hneď odovzdáme lietadlo, ktoré malo na jeseň voziť posledné náklady.',
    options: [
      { label: 'Prijať', effect: '+35 materiálu, ale zima príde o 45 sekúnd skôr' },
      { label: 'Nechať si lietadlo', effect: 'nič sa nezmení' },
    ],
  },
  hum: {
    title: 'Hučanie pod podlahou',
    text: 'V noci sa v pohároch chvela voda. Ľudia sa boja, že sa ľad pod nami pohne.',
    options: [
      { label: 'Presunúť ich do bezpečia', effect: 'na 30 sekúnd o 3 ľudí menej' },
      { label: 'Pracovať ďalej', effect: 'možno príde otras a poškodí budovy' },
    ],
  },
  trader: {
    title: 'Loď pri pobreží',
    text: 'Zásobovacia loď má miesto a kapitán rád vymieňa.',
    options: [
      { label: 'Kúpiť palivo', effect: '−20 materiálu, +35 paliva' },
      { label: 'Kúpiť materiál', effect: '−20 paliva, +30 materiálu' },
      { label: 'Nič nepotrebujeme', effect: 'nič sa nezmení' },
    ],
  },
  pilot: {
    title: 'Pilot by vzal ešte jeden let',
    text: 'Fúka, pristátie bude tvrdé. Ale náklad by sme mali hneď.',
    options: [
      { label: 'Nech priletí', effect: 'jeden náklad hneď, heliport sa poškodí' },
      { label: 'Radšej nie', effect: 'nič sa nezmení' },
    ],
  },
  final: {
    title: 'Toto nepostavili ľudia',
    text: 'Z ľadu sa vynoril trup bez jediného zvaru. V strede má dvere a za nimi stojí výprava z roku 1958. Čoskoro sa zavrú a znova sa už neotvoria.',
    options: [
      {
        label: 'Priviesť ich domov',
        effect: (s) =>
          `${unheld(s) ? 'dvere nemá kto podržať, musia utekať' : 'treba podržať dvere'}${!s.perks.shard && s.material < RULES.wedge ? `, na klin treba ešte ${Math.ceil(RULES.wedge - s.material)} materiálu` : ''}; teraz by sme zachránili ${rescued(s)} z ${EXPEDITION}${short(s) > 0 ? `, voľných ľudí chýba ${short(s)}` : ''}`,
      },
      { label: 'Zísť za nimi', effect: 'dvere sa zavrú a my ostaneme s nimi' },
      {
        label: 'Zavrieť dvere',
        effect: (s) =>
          told(s) ? 'ostanú dole, hoci o nich svet vie' : 'ostanú dole a svet sa o nich nedozvie',
      },
      {
        label: 'Ešte sa pripraviť',
        effect: (s) =>
          s.choices.final === undefined
            ? `dvere vydržia otvorené ${clock(RULES.doorWait)}, stihneme uvoľniť ľudí alebo zbúrať, čo už netreba, a získať materiál`
            : 'nedá sa, dvere sa už zatvárajú',
      },
    ],
  },
};

export function ending(s: Station): { title: string; text: string } {
  if (s.over === 'lost')
    return {
      title: 'Stanicu sme opustili',
      text: [
        s.fuel <= 0
          ? 'Palivo došlo a v budovách zamrzla voda v pohároch.'
          : 'Energia nestačila a v budovách zamrzla voda v pohároch.',
        `Vrtuľník odviezol všetkých do bezpečia${s.asleep > 0 ? ', aj tých z výpravy, čo spali hore' : ''}.`,
        contact(s)
          ? `K dverám chýbalo ${Math.ceil((1 - s.drilled) * DEPTH)} metrov. Dole niekto ďalej počíta do troch${s.trust > 0 ? ' a verí, že sa vrátime' : ''}.`
          : 'Čo hučí pod ľadom, sme sa nedozvedeli.',
        abandoned(s),
      ]
        .filter(Boolean)
        .join(' '),
    };
  if (s.over === 'stay')
    return {
      title: 'Zišli sme za nimi',
      text: [
        'Dvere sa za nami zavreli. Irena nám naliala čaj a Anton dlho držal Evu za ruky.',
        'Adam konečne pustil krídlo a sadol si k ostatným.',
        s.asleep > 0 &&
          'Tí, čo spali hore, sa zobudili bez nás a zohriali si raňajky v prázdnej jedálni.',
        s.perks.ally
          ? `${traitor(s)} ostáva hore a každé ráno zapíše do denníka, že ešte čaká.`
          : !s.exposed && 'Kto nám strihal káble, sme sa už nedozvedeli.',
        s.perks.shard && 'Kus kovu ďalej svieti v sieti prázdnej stanice.',
        abandoned(s),
        'Na druhý deň sa spoza dverí ozvalo klopanie. Hore medzitým prešlo tridsať zím.',
      ]
        .filter(Boolean)
        .join(' '),
    };
  if (s.over === 'seal')
    return {
      title: 'Dvere ostali zavreté',
      text: [
        told(s)
          ? 'Ústav vyhlásil zábery aj nahrávky za podvrh a my sme mlčali.'
          : 'Do hlásenia sme napísali, že je tam len skala.',
        'Hučanie prestalo v tú istú noc.',
        s.asleep > 0 && 'Tí, čo spali hore, sa zobudili a pýtali sa na ostatných.',
        abandoned(s),
        s.exposed &&
          (s.perks.ally
            ? `${traitor(s)} chodí každé ráno k ľadu a volá brata.`
            : `${traitor(s)} nám poslal${traitor(s) === 'Nina' ? 'a' : ''} pohľadnicu. Bolo na nej len jedno slovo: Adam.`),
        s.perks.eva
          ? 'Eva si zbalila dedovu rukavicu a s nami odvtedy neprehovorila.'
          : 'Eva s nami odvtedy neprehovorila.',
      ]
        .filter(Boolean)
        .join(' '),
    };
  const { title, text } = home(s);
  const wedge = s.twelfth === 'out' && 'Kus kovu v závese vydržal presne tak dlho, ako bolo treba.';
  const innocent = s.left.filter((one) => one !== s.traitor).map((one) => NAMES[one]);
  const wronged =
    innocent.length > 0 && `${innocent.join(' a ')} dostane od nás list s ospravedlnením.`;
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
  return `${left === 2 ? 'Dvoch' : ['', '', '', '', 'Štyroch', '', 'Šiestich', '', 'Ôsmich'][left]}, čo zaspali v bočných chodbách, sme nechali v ľade.`;
};

const COUNT = [
  '',
  'Jeden',
  'Dvaja',
  'Traja',
  'Štyria',
  'Piati',
  'Šiesti',
  'Siedmi',
  'Ôsmi',
  'Deviati',
  'Desiati',
  'Všetci',
];
/** Prečo ich vyšlo tak málo: koľkí ostali pre nedôveru a čím sme si ju pokazili. */
const doubters = (s: Station) => {
  const many = below(s) - s.trust;
  if (many <= 0 || s.twelfth === 'lost') return '';
  const why = [
    s.perks.grudge && 'že sme im otvorili schránku',
    s.order === 'pretend' && 'že sme ústavu sľúbili dieru zasypať',
  ].filter(Boolean);
  return ` ${COUNT[many]} nám ${many === 1 ? 'neveril' : 'neverili'} a ${many === 1 ? 'ostal' : 'ostali'} dole.${why.length > 0 ? ` Nezabudli, ${why.join(' a ')}.` : ''}`;
};

function home(s: Station) {
  const { saved } = s;
  // Koľkí prešli dverami; zvyšok zachránených spal už hore.
  const door = saved - s.asleep;
  const crew =
    s.left.length === 0 && s.twelfth !== 'swapped' ? ' Naša posádka sa vrátila domov celá.' : '';
  if (saved === EXPEDITION)
    return {
      title: 'Všetci sú doma',
      text: `${s.asleep > 0 ? 'Hore sa zobudili tí, čo spali, a vybehli ostatným oproti. Všetci jedenásti žmurkali do slnka.' : 'Vyšli všetci jedenásti a žmurkali do slnka.'} Anton sa Evy spýtal, či nevidela jeho dcéru. Má šesť rokov. „Čaká ťa,“ povedala Eva. „Má sedemdesiatštyri.“`,
    };
  if (saved === EXPEDITION - 1)
    return {
      title: 'Jeden ostal vo dverách',
      text: `Vyšli desiati. Anton si Evu pomýlil s jej babkou. Irena pustila všetkých pred seba a na prahu sa zastavila. ${s.asleep + s.trust > saved ? 'Videla, že o jedného by sa už nemal kto postarať.' : 'Pokrútila hlavou. Neverila nám.'}`,
    };
  if (saved >= 6)
    return {
      title: 'Väčšina je doma',
      text:
        door === 0
          ? `Dverami nevyšiel nikto. Tí, čo spali hore, sa zobudili a Eva im musela povedať, že Anton ostal dole.${crew}`
          : `Anton vyšiel prvý a Evu si pomýlil s jej babkou. ${s.twelfth === 'lost' ? 'Ostatní bežali za ním, ale dvere už nikto nedržal.' : saved === s.asleep + below(s) ? 'Za ním prišli všetci, čo sa k dverám dostali.' : `Ostatní sa vo dverách zastavili. ${s.asleep + s.trust > saved ? 'Videli, že pre všetkých nemáme dosť rúk, a pustili pred seba tých, čo mali silu.' : 'Neverili nám dosť, aby urobili posledný krok.'}`}`,
    };
  if (saved > 0)
    return {
      title: 'Vyšlo ich len pár',
      text: `${
        door === 0
          ? 'Dverami nevyšiel nikto. Tí, čo spali hore, sa zobudili a Eva im musela povedať, že Anton ostal dole.'
          : door === 1
            ? 'Dverami stihol prejsť len Anton. Evu si pomýlil s jej babkou a potom sa dlho díval späť, či nejde ešte niekto.'
            : 'Anton prebehol dverami medzi poslednými. Evu si pomýlil s jej babkou a potom sa obzeral za tými, čo ostali.'
      }${doubters(s)}${crew}`,
    };
  return {
    title: 'Z výpravy nevyšiel nikto',
    text: `Volali sme na nich, kým sa dvere nezavreli. Pozerali na nás ako na cudzích. Eva Antonovi nestihla povedať, kto je.${crew}`,
  };
}

const twelfth = (s: Station) => {
  switch (s.twelfth) {
    case 'out':
      return s.exposed
        ? `Adam vyšiel posledný. ${s.perks.ally ? `Má stále dvadsaťpäť rokov, ${traitor(s)} už sivé vlasy.` : 'Prvé, čo chcel vedieť, bolo, kde je jeho rodina. Museli sme mu povedať, koho sme poslali preč.'}`
        : `Adam vyšiel posledný a v dave hľadal známu tvár. Našiel ju. ${traitor(s)} je z jeho rodiny. Až vtedy sme pochopili, kto strihal káble a prečo.`;
    case 'swapped':
      return `Na druhej strane dverí ostáva ${traitor(s)}. Adam chodí každé ráno k ľadu a klope.`;
    case 'stayed':
      return 'Adam držal dvere do poslednej chvíle a ostal dole sám.';
    default:
      return 'Dvere sa zavreli uprostred behu. Kto nestihol, ostal dole aj s Adamom.';
  }
};

const institute = (s: Station) => {
  if (s.order === 'public') return 'Celý svet to počúval naživo a ústav už nemal čo zatajiť.';
  if (s.order === 'pretend')
    return 'Ústav dostal hlásenie, že vrt je zasypaný. Zatiaľ nám to verí.';
  return 'Vrtuľníky ústavu prileteli na druhý deň. Prišli neskoro.';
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
export const trustShort = (s: Station) =>
  `Teraz zachránime ${rescued(s)} z ${EXPEDITION}${unheld(s) ? ', dvere nemá kto podržať' : short(s) > 0 ? `, chýbajú voľní ľudia: ${short(s)}` : s.trust < below(s) ? ', ostatní nám neveria' : frozen(s) > 0 ? ', ostatní ostali v ľade' : ''}`;
export const trustText = (s: Station) => {
  const beds =
    places(s) >= below(s)
      ? 'postarať sa vieme o každého'
      : `voľných ľudí máme ${places(s) < s.trust ? 'len ' : ''}pre ${places(s)}`;
  if (s.asleep === 0) return `${believe(s.trust)} nám ${s.trust} z ${below(s)}, ${beds}`;
  // Dve čísla s rôznym základom mýlili, preto najprv súčet a potom z čoho je.
  return `Teraz zachránime ${rescued(s)} z ${EXPEDITION}: ${s.asleep} už spia hore, dole nám ${believe(s.trust).toLowerCase()} ${s.trust} z ${below(s)}; ${beds}`;
};
/** Dvaja až štyria „veria“, ostatné počty „verí“. */
const believe = (n: number) => (n > 1 && n < 5 ? 'Veria' : 'Verí');

/** Čo cieľ zostupu prinesie; `taken` = už ho majú, sklad je teda o jednu návštevu chudobnejší. */
export const relicText = (s: Station, one: Target, taken = false) => {
  if (one !== 'stock') return RELICS[one].effect;
  const { material, fuel } = stockLeft(taken ? { ...s, stocks: s.stocks - 1 } : s);
  return `+${material} materiálu a +${fuel} paliva${taken ? '' : ', nabudúce polovica'}`;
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
      title: 'Došlo palivo',
      text: winter
        ? 'Generátory stoja. Vypni, čo netreba, a drž sa turbín.'
        : 'Generátory stoja. Vypni, čo netreba, a objednaj palivo.',
      urgent,
    };
  const use = fuelUse(s);
  if (use > 0 && s.fuel / use < 45)
    return {
      title: 'Dochádza palivo',
      text:
        s.sites.dropEast === 'found'
          ? 'Pošli vozidlo po zhodené palivo, na mape má zelenú značku.'
          : winter
            ? 'Vypni, čo netreba, postav turbínu alebo vylepši generátor. Vysielač hľadá zhodené palivo v okolí.'
            : 'Objednaj ho vrtuľníkom. Každá turbína navyše palivo šetrí.',
      urgent,
    };
  const dead = s.buildings.find((b) => b.type === 'generator' && b.wear >= 1);
  const deadCount = s.buildings.filter((b) => b.type === 'generator' && b.wear >= 1).length;
  if (used > made && dead)
    return {
      building: dead,
      title: `${deadCount > 1 ? `Pokazené generátory: ${deadCount}` : 'Pokazený generátor'}, chýba energia ${lacking(s)}`,
      text: `Stanica chladne. Oprava ${deadCount > 1 ? 'jedného ' : ''}stojí ${Math.ceil(repairCost(s, dead))} materiálu.`,
      urgent,
    };
  if (used > made && s.warmth < 97)
    return {
      title: `Mrzneme, chýba energia ${lacking(s)}`,
      text: 'Klikni na budovu: tam ju vypneš alebo vylepšíš. Pomôže aj nový zdroj energie.',
      urgent,
    };
  const rig = s.buildings.find((b) => b.type === 'drill' && b.wear >= 1);
  if (rig && s.drilled < 1)
    return {
      building: rig,
      title: 'Vrtná veža je pokazená',
      text: `Vrt stojí a výťah tiež. Cena opravy v materiáli: ${Math.ceil(repairCost(s, rig))}.`,
      urgent,
    };
  if (crew(s).free < 0)
    return {
      title: 'Chýbajú ľudia',
      text: 'Všetko ide pomalšie. Zautomatizuj niektorú budovu, vypni ju alebo postav ubytovňu.',
      urgent,
    };
  if (s.layer > 0 && !drillStop(s) && ready(s, 'drill') > 0 && s.material < 1)
    return {
      title: 'Došli náhradné vrtáky',
      text: `Bez materiálu ide vrt o polovicu pomalšie. ${winter ? 'Vrtuľník v zime nelieta, zásoby sú pod ľadom alebo ich nájde vysielač.' : 'Objednaj ho vrtuľníkom, alebo choď po zásoby pod ľad.'}`,
      urgent,
    };
  if (s.strayUntil !== null)
    return {
      title: `Dvojica čaká v ľade, ešte ${clock(s.strayUntil - s.time)}`,
      text:
        nextPair(s) > s.strayUntil - s.time
          ? 'Ľudia ešte oddychujú a skôr to nestihnú. Dvojica ostane v ľade.'
          : 'Zostúp pod ľad a vyber si za cieľ spiacu dvojicu.',
      urgent,
    };
  if (!winter && left < 120) {
    const missing = Math.ceil(used + winterExtra(s) - made);
    const fuel = Math.ceil(fuelUse(s) * left + fuelUse(s, winterExtra(s)) * RULES.winter - s.fuel);
    const needs = [
      missing > 0 && `energia +${missing} aj s kúrením (nový zdroj, vylepšenie alebo niečo vypni)`,
      fuel > 0 && `palivo +${fuel}`,
    ].filter(Boolean);
    if (needs.length > 0)
      return {
        title: s.time > RULES.summer + RULES.winter ? 'Blíži sa krutejšia zima' : 'Blíži sa zima',
        text: `${upgraded(s, 'pad', 'lights') ? 'Vrtuľník bude lietať aj v zime.' : 'Vrtuľník v zime nelieta.'} Ešte treba: ${needs.join(', ')}.${missing > 0 && storm(s) && s.buildings.some((b) => b.type === 'turbine') ? ' Búrka teraz brzdí turbíny.' : ''}`,
        urgent,
      };
  }
  return null;
}

/** Otázka, na ktorú sa v danej časti hľadá odpoveď. */
const CHAPTERS = [
  'Kam zmizlo jedenásť ľudí?',
  'Čo je pod ľadom?',
  'Čo to dole hučí?',
  'Je tam niekto?',
  'Dostaneme ich domov?',
];

/** Čo má hráč práve robiť. Odvodené zo stavu, nič sa neukladá. */
export function task(s: Station): Task {
  if (s.doorUntil !== null)
    return {
      title:
        s.doorUntil > s.time ? `Dvere sa zavrú o ${clock(s.doorUntil - s.time)}` : 'Ideme po nich',
      text: `Teraz by sme zachránili ${rescued(s)} z ${EXPEDITION}. ${short(s) > 0 ? `Chýbajú voľní ľudia: ${short(s)}. Pomôže ubytovňa, automatizácia alebo vypnutá budova.` : 'Postarať sa vieme o každého, kto nám verí.'} ${s.perks.shard ? '' : `Na zaklinenie dverí treba ${RULES.wedge} materiálu.`}`,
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
        title: `Stavia sa ${name.toLowerCase()}`,
        text: 'O chvíľu to bude hotové.',
        progress: b.built,
      };
    if (ready(s, type)) return null;
    return b.on
      ? { building: b, title: `${name}: porucha`, text: 'Bez opravy to ďalej nepôjde.' }
      : {
          building: b,
          title: `${name} nebeží`,
          text: `${s.layer === 1 ? 'V kove musí bežať vrtná veža aj tavič naraz. ' : ''}Klikni na budovu a zapni ${['melter', 'mast', 'lab'].includes(type) ? 'ho' : 'ju'}.`,
        };
  };
  /** Čo treba, aby budova stála a pracovala; null = všetko v poriadku. */
  const need = (type: BuildingType, title: string, text: string): Task | null => {
    if (has(type)) return building(type);
    const { staff } = SPECS[type];
    if (crew(s).free < staff) {
      const habitat = s.buildings.find((b) => b.type === 'habitat' && b.built < 1);
      return {
        title: 'Treba viac ľudí',
        text: habitat
          ? 'Ubytovňa sa už stavia.'
          : `${BUILDINGS[type].name} potrebuje ľudí: ${staff}. Postav ubytovňu, alebo klikni na inú hotovú budovu a vypni či zautomatizuj ju.`,
        progress: habitat?.built,
      };
    }
    return { title, text };
  };

  if (solved(s)) return { title: 'Našli sme to', text: 'Vrt je hotový.' };
  const mast = need(
    'mast',
    'Postav vysielač',
    'V okolí sa ozýva niečo, čo tu nemá byť. Vysielač to nájde.',
  );
  if (s.sites.anomaly === 'hidden' || drillStop(s) === 'plan') {
    const signals = SIGNALS.map((id) => s.sites[id]);
    if (signals.includes('found'))
      return idleVehicle(s)
        ? { title: 'Máme signál', text: 'Klikni na značku na mape a pošli tam vozidlo.' }
        : { title: 'Vozidlo je na ceste', text: 'Ďalší signál počká, kým sa vráti.' };
    if (s.samples.length > 0)
      return (
        need('lab', 'Vzorky čakajú', 'Postav laboratórium, aby ich mal kto preskúmať.') ?? {
          title: 'Laboratórium pracuje',
          text: 'Skúma, čo vozidlo priviezlo.',
          progress: s.analysis,
        }
      );
    if (signals.includes('busy'))
      return { title: 'Vozidlo je na ceste', text: 'Naloží nález a privezie ho na stanicu.' };
    if (mast) return mast;
    return storm(s)
      ? {
          title: 'Búrka ruší príjem',
          text: 'Vysielač bude hľadať ďalej, keď prejde.',
          progress: s.scan,
        }
      : {
          title: 'Vysielač hľadá',
          text:
            s.layer === 0
              ? 'Zatiaľ môžeš stavať.'
              : 'Cez kov sa nedostaneme, kým nepochopíme, čo to je. Vrt zatiaľ stojí, výťah v ňom však funguje.',
          progress: searching(s) && !isDrop(searching(s)!) ? s.scan : undefined,
        };
  }
  const drill = need(
    'drill',
    'Prevŕtaj sa dole',
    'Postav vrtnú vežu vedľa tmavého kruhu na juhovýchode.',
  );
  if (drill) return drill;
  if (s.layer === 1) {
    const melter = need(
      'melter',
      'Roztav kov',
      'Postav tavič vedľa tmavého kruhu. Priprav si na to energiu, vrtná veža musí bežať spolu s ním.',
    );
    if (melter) return melter;
  }
  const { progress, left } = nextFind(s);
  return {
    title: `${s.layer === 1 ? 'Tavíme' : 'Vŕtame'}, ${contact(s) && short(s) > 0 ? `chýba ľudí: ${short(s)}` : left < Infinity ? `nález o ${clock(left)}` : 'ale vrt stojí'}${s.time < s.shiftUntil ? ', dve zmeny' : ''}`,
    text:
      contact(s) && s.trust > places(s)
        ? `Ďalší nález o ${clock(left)}. Každý zachránený potrebuje jedného voľného človeka. Pomôže ubytovňa.`
        : `Sme v hĺbke ${Math.floor(s.drilled * DEPTH)} m.${['', ' Vrtáky sa o kov lámu a tavič páli naftu.', ' Vrtáky sa lámu, berú materiál.'][s.layer]}${s.choices.hinge !== undefined && !s.perks.shard ? ` Na klin do dverí treba ${RULES.wedge} materiálu, máme ${Math.floor(s.material)}.` : ''}`,
    progress,
  };
}
