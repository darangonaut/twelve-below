import { RULES, SPECS, type BuildingType, type SiteId } from '@/game/data';
import {
  crew,
  idleVehicle,
  power,
  ready,
  solved,
  storm,
  type PlaceProblem,
  type Station,
} from '@/game/station';

export const BUILDINGS: Record<BuildingType, { name: string; text: string }> = {
  hq: { name: 'Veliteľstvo', text: 'Srdce stanice. Bývajú tu prví štyria ľudia.' },
  pad: {
    name: 'Heliport',
    text: `Vrtuľník sem každých ${RULES.supplyEvery} sekúnd privezie ${RULES.supply} materiálu.`,
  },
  generator: { name: 'Generátor', text: 'Vyrába energiu pre celú stanicu.' },
  mast: { name: 'Vysielač', text: 'Počúva okolie a hľadá signály. Počas búrky nepočuje nič.' },
  lab: { name: 'Laboratórium', text: 'Skúma všetko, čo vozidlá privezú.' },
  habitat: { name: 'Ubytovňa', text: 'Miesto pre štyroch ďalších ľudí.' },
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

export const ENDING = {
  title: 'Toto nepostavili ľudia',
  text: 'Vrták sa zastavil v štyridsiatich metroch. Ľad okolo sa začal topiť sám a z hĺbky sa vynoril trup bez jediného zvaru. V oknách sa po našom príchode rozsvietilo svetlo.',
};

export interface Task {
  title: string;
  text: string;
  /** 0–1, ak sa na niečo čaká. */
  progress?: number;
}

/** Čo má hráč práve robiť. Odvodené zo stavu, nič sa neukladá. */
export function task(s: Station): Task {
  const has = (type: BuildingType) => s.buildings.some((b) => b.type === type);
  const building = (type: BuildingType): Task => ({
    title: `Stavia sa ${BUILDINGS[type].name.toLowerCase()}`,
    text: 'O chvíľu to bude hotové.',
    progress: s.buildings.find((b) => b.type === type)!.built,
  });
  if (solved(s)) return { title: 'Koniec ukážky', text: 'Stanicu môžeš ďalej rozširovať.' };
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
  const { made, used } = power(s);
  return {
    title: 'Vŕtame',
    text:
      used > made
        ? 'Ide to pomaly, stanici chýba energia. Pomohol by generátor.'
        : 'Ľad pod nami hučí čoraz hlasnejšie.',
    progress: s.drilled,
  };
}
