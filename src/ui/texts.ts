import type { CardId } from '@/game/cards';
import {
  CARGO,
  RULES,
  SPECS,
  type BuildingType,
  type Cargo,
  LAYERS,
  SIGNALS,
  isDrop,
  type FindId,
  type SiteId,
} from '@/game/data';
import {
  crew,
  drillStop,
  fuelUse,
  idleVehicle,
  power,
  ready,
  season,
  solved,
  searching,
  storm,
  winterExtra,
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
  turbine: { name: 'Veterná turbína', text: 'Energia bez paliva a bez obsluhy. V búrke stojí.' },
  workshop: { name: 'Dielňa', text: 'Priebežne opravuje opotrebenie všetkých budov.' },
  mast: {
    name: 'Vysielač',
    text: 'Hľadá signály a zhodené zásoby v okolí. Počas búrky nepočuje nič.',
  },
  lab: { name: 'Laboratórium', text: 'Skúma všetko, čo vozidlá privezú.' },
  habitat: {
    name: 'Ubytovňa',
    text: 'Miesto pre štyroch ďalších ľudí. V zime ju treba silno kúriť.',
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
  taken: 'Toto miesto musí ostať voľné.',
  terrain: 'Tu je svah, stavať sa dá len na rovine.',
  anomaly: 'Toto patrí hneď vedľa anomálie.',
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

export const SITES: Record<FindId, { title: string; text: string }> = {
  cache: {
    title: 'Debny z roku 1958',
    text: 'V snehu ležali zásoby výpravy, o ktorej nie je zmienka v žiadnom archíve. V denníku je posledná veta: „Ľad pod táborom v noci hučí.“',
  },
  wreck: {
    title: 'Opustené vozidlo',
    text: 'Motor je v poriadku a kľúč ostal v zapaľovaní. Posádka jednoducho vystúpila a odišla pešo. V kabíne je mapa s krížikom juhovýchodne od nás.',
  },
  shard: {
    title: 'Kus kovu',
    text: 'Nemá zvary ani stopy po nástrojoch. A je o jedenásť stupňov teplejší než ľad, v ktorom ležal.',
  },
  camp: {
    title: 'Tábor bez ľudí',
    text: 'Stany stoja, ako by ich opustili pred hodinou, a kachle sú ešte vlažné. Na stole leží rozohraná partia šachu. Dátum na novinách: 3. marca 1958.',
  },
  antenna: {
    title: 'Anténa, ktorá nevysiela von',
    text: 'Je otočená dole, do ľadu. Na páske je päťdesiat rokov toho istého hučania a každý rok o niečo rýchlejšieho.',
  },
  pod: {
    title: 'Zavretá schránka',
    text: 'Je veľká ako auto a zvnútra niečo pravidelne ťuká. Kov je ten istý, na akom sa zastavil náš vrták.',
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
export const cargoText = (cargo: Cargo) => {
  const { material, fuel } = CARGO[cargo];
  return [material && `${material} materiálu`, fuel && `${fuel} paliva`]
    .filter(Boolean)
    .join(' a ');
};

interface CardText {
  title: string;
  text: string;
  options: { label: string; effect: string }[];
}
const found = (id: FindId) => ({ title: SITES[id].title, text: SITES[id].text });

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
      { label: 'Opraviť vozidlo', effect: '−20 materiálu, budete mať o vozidlo viac' },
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
      { label: 'Zamknúť do olovenej skrine', effect: 'nič sa nezmení' },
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
      { label: 'Počúvať počasie', effect: 'búrky poškodia budovy o tretinu menej' },
      { label: 'Rozobrať ju', effect: '+40 materiálu' },
    ],
  },
  pod: {
    ...found('pod'),
    options: [
      { label: 'Otvoriť schránku', effect: '+70 materiálu, ale príde silný otras' },
      { label: 'Nechať ju zavretú', effect: 'nič sa nezmení' },
    ],
  },
  metal: {
    title: 'Vrták narazil na kov',
    text: 'Pod prvou vrstvou ľadu je hladká platňa a vrták po nej len škriabe. V tej istej chvíli sa v okolí ozvali tri nové signály.',
    options: [
      { label: 'Vzorku si nechať', effect: 'laboratórium skúma o 40 % rýchlejšie' },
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
    text: 'Kamera zišla do tmy a svetlo nenašlo stenu. Strop nad dutinou praská. Posledná vrstva bude najhoršia.',
    options: [
      { label: 'Spevniť strop', effect: '−40 materiálu, otrasy ostanú rovnaké' },
      { label: 'Vŕtať hneď ďalej', effect: 'otrasy v poslednej vrstve budú o 40 % silnejšie' },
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
    text: 'Pár kilometrov od nás zapadla cisterna. Vodič sa rozdelí, keď ho vytiahneme.',
    options: [
      { label: 'Poslať ľudí', effect: '+40 paliva, na 45 sekúnd o 2 ľudí menej' },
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
  tired: {
    title: 'Ľudia sú na dne',
    text: 'Niekoľko nocí nikto poriadne nespal. Hučanie počuť aj cez vankúš.',
    options: [
      { label: 'Dať im voľno', effect: 'na 40 sekúnd o 3 ľudí menej' },
      { label: 'Zlepšiť ubytovanie', effect: '−25 materiálu' },
    ],
  },
  flu: {
    title: 'Chrípka na stanici',
    text: 'Dvaja ľudia majú horúčku. Lekárka ich chce nechať v posteli, ale práce je veľa.',
    options: [
      { label: 'Nechať ich vyležať', effect: 'na 45 sekúnd o 2 ľudí menej' },
      { label: 'Kúriť naplno a pracovať', effect: '−30 % tepla' },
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
    text: 'Vrták sa zastavil v štyridsiatich metroch. Ľad okolo sa začal topiť sám a z hĺbky sa vynoril trup bez jediného zvaru. V oknách sa rozsvietilo svetlo. Všetci čakajú, čo povieš.',
    options: [
      { label: 'Otvoriť ho', effect: 'ideme dnu, hneď a sami' },
      { label: 'Zasypať vrt', effect: 'niektoré veci majú ostať pod ľadom' },
      { label: 'Povedať to svetu', effect: 'pošleme správu všetkým staniciam' },
    ],
  },
};

export const ENDINGS: Record<NonNullable<Station['over']>, { title: string; text: string }> = {
  lost: {
    title: 'Stanicu sme opustili',
    text: 'V budovách mrzla voda v pohároch a nebolo čím kúriť. Vrtuľník odviezol všetkých do bezpečia. Hučanie pod ľadom počuť ďalej.',
  },
  open: {
    title: 'Dvere sa otvorili samy',
    text: 'Vnútri bolo teplo a na stene mapa oblohy, na ktorej svietilo jediné miesto. Naša stanica. Posádka z roku 1958 tam nechala odkaz: „Meškáte.“',
  },
  seal: {
    title: 'Vrt je zasypaný',
    text: 'Do hlásenia sme napísali, že sme našli len skalu. Hučanie prestalo v tú istú noc. Odvtedy nám generátor ide aj bez paliva a nikto sa na to nepýta.',
  },
  report: {
    title: 'Správa išla do sveta',
    text: 'Do rána odpovedalo štyridsať staníc. Na poludnie pristálo prvé lietadlo. Večer prišla ešte jedna odpoveď, ktorá nevyšla zo Zeme.',
  },
};

export const clock = (seconds: number) => {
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
}

/** Najvážnejšia hrozba, má prednosť pred úlohou. */
export function threat(s: Station): Task | null {
  const { made, used } = power(s);
  const { winter, left } = season(s);
  const urgent = true;
  if (s.fuel === 0 && s.buildings.some((b) => b.type === 'generator'))
    return {
      title: 'Došlo palivo',
      text: winter
        ? 'Generátory stoja a vrtuľník v zime nelieta. Vypni, čo netreba, a drž sa turbín.'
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
            ? 'Vypni, čo netreba, alebo postav turbínu. Vysielač hľadá zhodené palivo v okolí.'
            : 'Objednaj ho vrtuľníkom. Každá turbína navyše palivo šetrí.',
      urgent,
    };
  if (used > made && s.warmth < 90)
    return {
      title: 'Stanica chladne',
      text: 'Chýba energia. Vypni niektorú budovu alebo pridaj zdroj.',
      urgent,
    };
  if (crew(s).free < 0)
    return {
      title: 'Chýbajú ľudia',
      text: 'Všetko ide pomalšie. Vypni niektorú budovu, uvoľníš tým posádku.',
      urgent,
    };
  if (!winter && left < 120) {
    const missing = Math.ceil(used + winterExtra(s) - made);
    const fuel = Math.ceil(fuelUse(s) * left + fuelUse(s, winterExtra(s)) * RULES.winter - s.fuel);
    const needs = [
      missing > 0 && `energia +${missing} (turbína, generátor alebo niečo vypni)`,
      fuel > 0 && `palivo +${fuel}`,
    ].filter(Boolean);
    if (needs.length > 0)
      return {
        title: 'Blíži sa zima',
        text: `Vrtuľník v zime nelieta. Ešte treba: ${needs.join(', ')}.`,
        urgent,
      };
  }
  return null;
}

/** Čo má hráč práve robiť. Odvodené zo stavu, nič sa neukladá. */
export function task(s: Station): Task {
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
  return { step: `Časť ${step} z 5`, ...current(s) };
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
      ? { title: `${name}: porucha`, text: 'Bez opravy to ďalej nepôjde.' }
      : { title: `${name}: vypnuté`, text: 'Klikni na budovu a zapni ju, bez nej to nepôjde.' };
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
          : `${BUILDINGS[type].name} potrebuje ľudí: ${staff}. Postav ubytovňu alebo niečo vypni.`,
        progress: habitat?.built,
      };
    }
    return { title, text };
  };

  if (solved(s)) return { title: 'Našli sme to', text: 'Vrt je hotový.' };
  const mast = need(
    'mast',
    'Počúvaj okolie',
    'V okolí sa ozýva niečo, čo tu nemá byť. Postav vysielač.',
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
              : 'Cez kov sa nedostaneme, kým nepochopíme, čo to je. Vrt zatiaľ môžeš vypnúť.',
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
      'Postav tavič vedľa tmavého kruhu. Priprav si na to energiu.',
    );
    if (melter) return melter;
  }
  const layer = `Vrstva ${s.layer + 1} z ${LAYERS}.`;
  return {
    title: s.layer === 1 ? 'Tavíme kov' : 'Vŕtame',
    text:
      s.drilling === 'full'
        ? `${layer} Naplno to ide o 40 % rýchlejšie, otrasy však viac ničia budovy.`
        : `${layer} Otrasy sa opakujú, budovy maj radšej opravené.`,
    progress: s.drilled,
  };
}
