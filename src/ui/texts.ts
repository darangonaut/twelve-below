import type { MoveProblem } from '@/game/game';
import type { EventId, FindId, HeroId, Kind, OptionId, State, Weather } from '@/game/rules';

export const daysText = (n: number) => `${n} ${n === 1 ? 'deň' : n < 5 && n > 0 ? 'dni' : 'dní'}`;

export const HEROES: Record<HeroId, { name: string; job: string; perk: string }> = {
  olav: { name: 'Olav', job: 'prieskumník', perk: 'Vidí o políčko ďalej ako ostatní.' },
  runa: { name: 'Runa', job: 'psovodka', perk: 'Jej psy vládzu o 2 ťahy viac.' },
  emil: { name: 'Emil', job: 'kuchár', perk: 'Na sane zmestí o 3 jedlá viac.' },
  tonka: { name: 'Tonka', job: 'horolezkyňa', perk: 'Trhliny a ľadovce ju nespomalia.' },
};

export const WEATHER: Record<Weather, { name: string; effect: string }> = {
  sun: { name: 'Slnečno', effect: 'ideálne na cestu' },
  wind: { name: 'Vietor', effect: 'na ceste −1 teplo' },
  blizzard: { name: 'Vánica', effect: 'na ceste −3 teplo' },
};

export const KINDS: Record<Kind, string> = {
  snow: 'sneh',
  glacier: 'strmý ľadovec, stojí 2 sily psov',
  crevasse: 'trhliny',
  mountain: 'hory, tadiaľ sa nedá',
  sea: 'more',
};

export const PROBLEMS: Record<MoveProblem, string> = {
  far: 'Tam je to priďaleko. Ísť sa dá len na susedné políčko.',
  blocked: 'Tadiaľ sa prejsť nedá, treba to obísť.',
  tired: 'Psy už nevládzu. Utáborme sa.',
  cold: 'Dnes by sme tam zamrzli. Radšej sa utáborme.',
};

export const FINDS: Record<FindId, { title: string; text: string; fact: string; reward: string }> =
  {
    fishing: {
      title: 'Diera v ľade',
      text: 'Spustili sme udice a ryby berú jedna radosť.',
      fact: 'Niektoré antarktické ryby majú v krvi látku, ktorá im nedovolí zamrznúť.',
      reward: '+5 jedla',
    },
    crate: {
      title: 'Zabudnutá debna',
      text: 'Niekto tu bol pred nami! V debne sú sušienky, čokoláda a čaj.',
      fact: 'V chatách starých polárnikov sa našlo jedlo, ktoré v mraze vydržalo sto rokov.',
      reward: '+5 jedla',
    },
    penguins: {
      title: 'Tučniaky cisárske',
      text: 'Celá kolónia sa prišla pozrieť, čo sme zač. Psy od radosti zabudli na únavu.',
      fact: 'Vajce si tučniaky cisárske držia na nohách, aby nezamrzlo. Stará sa oň otec.',
      reward: 'psy sú oddýchnuté',
    },
    cave: {
      title: 'Ľadová jaskyňa',
      text: 'Vnútri nefúka a steny svietia namodro. Konečne sme sa poriadne zohriali.',
      fact: 'Ľad vyzerá modrý, lebo červenú časť svetla pohltí a modrú prepustí.',
      reward: 'teplo je na maxime',
    },
    meteorite: {
      title: 'Kameň z vesmíru',
      text: 'Čierny kameň uprostred bielej pláne. Spadol z oblohy!',
      fact: 'Najviac meteoritov na svete sa našlo práve v Antarktíde, na snehu ich dobre vidno.',
      reward: 'nový objav',
    },
    fossil: {
      title: 'Skamenený list',
      text: 'V skale je odtlačok listu. Tu, kde dnes nerastie ani jeden strom.',
      fact: 'Antarktída bola kedysi teplá a rástli v nej lesy.',
      reward: 'nový objav',
    },
    aurora: {
      title: 'Polárna žiara',
      text: 'Obloha sa rozsvietila nazeleno. Nikto z nás nepovedal ani slovo.',
      fact: 'Polárna žiara vzniká, keď častice zo Slnka narazia do vzduchu vysoko nad nami.',
      reward: 'nový objav',
    },
    whale: {
      title: 'Veľryba pod ľadom',
      text: 'V prasklinke sa vynorila veľryba, vyfúkla vodu a zase zmizla.',
      fact: 'Vráskavec obrovský je najväčšie zviera, aké kedy žilo. V lete sa chodí kŕmiť práve sem.',
      reward: 'nový objav',
    },
  };

export const EVENTS: Record<EventId, { title: string; text: string }> = {
  crevasse: {
    title: 'Pozor, trhlina!',
    text: 'Pred saňami sa otvorila hlboká puklina. Ako cez ňu?',
  },
  lostDog: {
    title: 'Kde je Bruno?',
    text: 'Jeden zo psov sa odviazal a zmizol za kopcom. Počuť ho štekať.',
  },
  sled: {
    title: 'Praskla sanica',
    text: 'Sane sa nakláňajú na jednu stranu. Treba s tým niečo urobiť.',
  },
  fog: { title: 'Biela tma', text: 'Hmla je taká hustá, že nevidno ani predného psa.' },
};

const OPTION_TEXT: Record<OptionId, string> = {
  careful: 'Postaviť snehový most',
  jump: 'Preskočiť to!',
  wait: 'Počkať',
  hurry: 'Ísť hneď ďalej',
};
const SPECIAL: Partial<Record<`${EventId}:${OptionId}`, string>> = {
  'lostDog:wait': 'Ísť ho hľadať',
  'lostDog:hurry': 'Pískať a ísť, dobehne nás',
  'sled:wait': 'Opraviť sane',
  'sled:hurry': 'Ťahať ich takto',
  'fog:wait': 'Počkať, kým sa zdvihne',
  'fog:hurry': 'Ísť pomaly podľa kompasu',
};
export const optionText = (event: EventId, option: OptionId) =>
  SPECIAL[`${event}:${option}`] ?? OPTION_TEXT[option];
export const OPTION_COST: Record<OptionId, string> = {
  careful: 'stojí to 1 deň',
  jump: 'buď sa podarí, alebo stratíte 3 jedlá',
  wait: 'stojí to 1 deň',
  hurry: 'psy stratia 2 sily',
};

export const RESULTS: Record<NonNullable<State['result']>, { title: string; text: string }> = {
  home: {
    title: 'Sme doma!',
    text: 'Pól je zdolaný a celá výprava sa vrátila. Loď už húka na privítanie.',
  },
  cold: {
    title: 'Záchrana dorazila',
    text: 'Boli sme premrznutí na kosť, ale priatelia z lode nás našli. Všetci aj psy sú v poriadku.',
  },
  night: {
    title: 'Slnko zapadlo',
    text: 'Začala sa polárna noc a loď po nás poslala záchranné sane. Všetci aj psy sú v poriadku.',
  },
};
