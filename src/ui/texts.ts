import type { CardId } from '@/game/cards';
import { CARGO, RULES, SPECS, type BuildingType, type Cargo, type SiteId } from '@/game/data';
import {
  crew,
  idleVehicle,
  power,
  ready,
  season,
  solved,
  storm,
  type PlaceProblem,
  type Station,
} from '@/game/station';

export const BUILDINGS: Record<BuildingType, { name: string; text: string }> = {
  hq: { name: 'Veliteľstvo', text: 'Srdce stanice. Bývajú tu prví štyria ľudia.' },
  pad: {
    name: 'Heliport',
    text: `Každých ${RULES.supplyEvery} sekúnd sem priletí vrtuľník. Pokazený heliport prijme len polovicu nákladu.`,
  },
  generator: { name: 'Generátor', text: 'Vyrába najviac energie, ale páli palivo.' },
  turbine: { name: 'Veterná turbína', text: 'Energia bez paliva a bez obsluhy. V búrke stojí.' },
  workshop: { name: 'Dielňa', text: 'Priebežne opravuje opotrebenie všetkých budov.' },
  mast: { name: 'Vysielač', text: 'Počúva okolie a hľadá signály. Počas búrky nepočuje nič.' },
  lab: { name: 'Laboratórium', text: 'Skúma všetko, čo vozidlá privezú.' },
  habitat: {
    name: 'Ubytovňa',
    text: 'Miesto pre štyroch ďalších ľudí. V zime ju treba silno kúriť.',
  },
  garage: { name: 'Garáž', text: 'Pridá ďalšie pásové vozidlo.' },
  drill: { name: 'Vrtná veža', text: 'Prevŕta sa ľadom. Musí stáť hneď vedľa anomálie.' },
};

export const PLACE_PROBLEMS: Record<PlaceProblem, string> = {
  material: 'Chýba materiál. Ďalší privezie vrtuľník.',
  crew: 'Nemá tu kto pracovať. Postav ubytovňu.',
  taken: 'Toto miesto musí ostať voľné.',
  terrain: 'Tu je svah, stavať sa dá len na rovine.',
  anomaly: 'Vrtná veža patrí hneď vedľa anomálie.',
};

export const SITES: Record<SiteId, { signal: string; title: string; text: string }> = {
  cache: {
    signal: 'Slabý signál',
    title: 'Debny z roku 1958',
    text: 'V snehu ležali zásoby výpravy, o ktorej nie je zmienka v žiadnom archíve. V denníku je posledná veta: „Ľad pod táborom v noci hučí.“',
  },
  wreck: {
    signal: 'Kovový odraz',
    title: 'Opustené vozidlo',
    text: 'Motor je v poriadku a kľúč ostal v zapaľovaní. Posádka jednoducho vystúpila a odišla pešo. V kabíne je mapa s krížikom juhovýchodne od nás.',
  },
  shard: {
    signal: 'Teplé miesto',
    title: 'Kus kovu',
    text: 'Nemá zvary ani stopy po nástrojoch. A je o jedenásť stupňov teplejší než ľad, v ktorom ležal.',
  },
  anomaly: {
    signal: 'Anomália',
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
const found = (id: SiteId) => ({ title: SITES[id].title, text: SITES[id].text });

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
  if (used > made && s.warmth < 70)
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
  if (!winter && left < 75 && s.fuel < 60)
    return {
      title: 'Blíži sa zima',
      text: 'Vrtuľník v zime nelieta a kúrenie zožerie viac. Zásob sa palivom.',
      urgent,
    };
  return null;
}

/** Čo má hráč práve robiť. Odvodené zo stavu, nič sa neukladá. */
export function task(s: Station): Task {
  const has = (type: BuildingType) => s.buildings.some((b) => b.type === type);
  const building = (type: BuildingType): Task => ({
    title: `Stavia sa ${BUILDINGS[type].name.toLowerCase()}`,
    text: 'O chvíľu to bude hotové.',
    progress: s.buildings.find((b) => b.type === type)!.built,
  });
  if (solved(s)) return { title: 'Našli sme to', text: 'Vrt je hotový.' };
  if (!has('mast'))
    return {
      title: 'Počúvaj okolie',
      text: 'V okolí sa ozýva niečo, čo tu nemá byť. Postav vysielač.',
    };
  if (!ready(s, 'mast')) return building('mast');
  if (s.sites.anomaly === 'hidden') {
    if (Object.values(s.sites).includes('found'))
      return idleVehicle(s)
        ? { title: 'Máme signál', text: 'Klikni na značku na mape a pošli tam vozidlo.' }
        : { title: 'Vozidlo je na ceste', text: 'Ďalší signál počká, kým sa vráti.' };
    if (s.samples.length > 0) {
      if (!has('lab'))
        return { title: 'Vzorky čakajú', text: 'Postav laboratórium, aby ich mal kto preskúmať.' };
      if (!ready(s, 'lab')) return building('lab');
      return {
        title: 'Laboratórium pracuje',
        text: 'Skúma, čo vozidlo priviezlo.',
        progress: s.analysis,
      };
    }
    if (Object.values(s.sites).includes('busy'))
      return { title: 'Vozidlo je na ceste', text: 'Naloží nález a privezie ho na stanicu.' };
    return storm(s)
      ? {
          title: 'Búrka ruší príjem',
          text: 'Vysielač bude hľadať ďalej, keď prejde.',
          progress: s.scan,
        }
      : { title: 'Vysielač hľadá', text: 'Zatiaľ môžeš stavať.', progress: s.scan };
  }
  if (!has('drill')) {
    if (crew(s).free < SPECS.drill.staff)
      return has('habitat') && !ready(s, 'habitat')
        ? building('habitat')
        : {
            title: 'Treba viac ľudí',
            text: `Vrtnú vežu obsluhujú ${SPECS.drill.staff} ľudia. Postav ubytovňu.`,
          };
    return {
      title: 'Prevŕtaj sa dole',
      text: 'Postav vrtnú vežu vedľa tmavého kruhu na juhovýchode.',
    };
  }
  if (!ready(s, 'drill')) return building('drill');
  return {
    title: 'Vŕtame',
    text:
      s.drilling === 'full'
        ? 'Naplno ide vrták dvakrát rýchlejšie, otrasy však viac ničia budovy.'
        : 'Po každej pätine vrtu príde otras. Budovy maj radšej opravené.',
    progress: s.drilled,
  };
}
