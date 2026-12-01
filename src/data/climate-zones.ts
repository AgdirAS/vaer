// Klimaområder: navn og kort tekst om klimaet, bokmål og nynorsk, vist under landskapet (PlaceInfo.astro) for steder
// med `zone` i stedsfilen (src/data/places/<slug>/index.ts). Tallene kommer fra src/data/climate.json (scripts/climate.ts); her
// står bare det dataene ikke sier. Tekstene er bevisst forsiktige (uten usikre tall); kontroller før endringer (Store norske
// leksikon, kommunenes nettsider).
import type { Lang } from '../i18n';

export type ClimateZone = 'skagerrak' | 'oslofjord' | 'innland' | 'fjell' | 'vestland' | 'trondelag' | 'nord' | 'finnmark' | 'svalbard';
type T = Record<Lang, string>;

export const ZONES: Record<ClimateZone, { n: T; text: T }> = {
  skagerrak: {
    n: { nb: 'Sørlandskysten', nn: 'Sørlandskysten' },
    text: {
      nb: 'Kysten mot Skagerrak har Norges mildeste og mest solrike klima. Havet gjør vintrene milde og somrene lange, men når kald luft fra øst møter fuktig luft fra havet, kan det komme mye snø på kort tid. Høsten er ofte våt, med kraftige regnskyll fra sør.',
      nn: 'Kysten mot Skagerrak har det mildaste og mest solrike klimaet i Noreg. Havet gjer vintrane milde og somrane lange, men når kald luft frå aust møter fuktig luft frå havet, kan det kome mykje snø på kort tid. Hausten er ofte våt, med kraftige regnbyer frå sør.',
    },
  },
  oslofjord: {
    n: { nb: 'Oslofjorden og Østlandet', nn: 'Oslofjorden og Austlandet' },
    text: {
      nb: 'Rundt Oslofjorden ligger byene i le av fjellene i vest, så nedbøren er langt mindre enn på Vestlandet. Klimaet er mer kontinentalt enn ellers på kysten: varme somre og kalde vintre med snø og is på fjorden i kalde år. Om vinteren kan kald luft bli liggende i lavlandet i dagevis.',
      nn: 'Kring Oslofjorden ligg byane i le av fjella i vest, så nedbøren er langt mindre enn på Vestlandet. Klimaet er meir kontinentalt enn elles på kysten: varme somrar og kalde vintrar med snø og is på fjorden i kalde år. Om vinteren kan kald luft bli liggjande i låglandet i dagevis.',
    },
  },
  innland: {
    n: { nb: 'Innlandet', nn: 'Innlandet' },
    text: {
      nb: 'Innlandet ligger langt fra havet og i le av fjellene, så klimaet er tørt og kontinentalt: varme somre og kalde, stabile vintre med snø. I dalene og rundt de store innsjøene samles kald luft i klare netter, og vinterkulden kan bli streng.',
      nn: 'Innlandet ligg langt frå havet og i le av fjella, så klimaet er tørt og kontinentalt: varme somrar og kalde, stabile vintrar med snø. I dalane og kring dei store innsjøane samlar kald luft seg i klåre netter, og vinterkulda kan bli streng.',
    },
  },
  fjell: {
    n: { nb: 'Fjellbygd', nn: 'Fjellbygd' },
    text: {
      nb: 'Høyt over havet og langt fra kysten er vintrene lange og kalde, og snøen ligger lenge. I klare, stille netter renner kald luft ned i dalbunnen, og temperaturen kan falle svært lavt. Somrene er korte og kjølige.',
      nn: 'Høgt over havet og langt frå kysten er vintrane lange og kalde, og snøen ligg lenge. I klåre, stille netter renn kald luft ned i dalbotnen, og temperaturen kan falle svært lågt. Somrane er korte og kjølige.',
    },
  },
  vestland: {
    n: { nb: 'Vestlandskysten', nn: 'Vestlandskysten' },
    text: {
      nb: 'Vestlandet møter Atlanterhavet og den varme havstrømmen først. Vintrene er milde, ofte uten varig snø ved sjøen, men fuktig luft fra havet presses opp mot fjellene og gir Norges største nedbørmengder. Lavtrykkene fra vest gir hyppige skifter mellom regn, vind og opphold.',
      nn: 'Vestlandet møter Atlanterhavet og den varme havstraumen først. Vintrane er milde, ofte utan varig snø ved sjøen, men fuktig luft frå havet vert pressa opp mot fjella og gjev dei største nedbørmengdene i Noreg. Lågtrykka frå vest gjev hyppige skifte mellom regn, vind og opphald.',
    },
  },
  trondelag: {
    n: { nb: 'Trøndelag', nn: 'Trøndelag' },
    text: {
      nb: 'Trøndelag ligger mellom det milde kystklimaet og det kaldere innlandet. Rundt Trondheimsfjorden er vintrene forholdsvis milde for breddegraden, mens det blir kaldere og mer snø jo lenger inn i landet man kommer.',
      nn: 'Trøndelag ligg mellom det milde kystklimaet og det kaldare innlandet. Kring Trondheimsfjorden er vintrane relativt milde for breiddegraden, medan det blir kaldare og meir snø di lenger inn i landet ein kjem.',
    },
  },
  nord: {
    n: { nb: 'Kysten i Nord-Norge', nn: 'Kysten i Nord-Noreg' },
    text: {
      nb: 'Nord for polarsirkelen holder havet kysten langt mildere enn breddegraden skulle tilsi. Vintrene er snørike og vindfulle, somrene korte og kjølige. Om sommeren er det midnattssol og om vinteren mørketid, da sola ikke kommer over horisonten, men nordlyset ofte gjør det.',
      nn: 'Nord for polarsirkelen held havet kysten langt mildare enn breiddegraden skulle tilseie. Vintrane er snørike og vindfulle, somrane korte og kjølige. Om sommaren er det midnattssol og om vinteren mørketid, då sola ikkje kjem over horisonten, men nordlyset ofte gjer det.',
    },
  },
  finnmark: {
    n: { nb: 'Finnmark', nn: 'Finnmark' },
    text: {
      nb: 'Finnmark er Norges nordligste fylke på fastlandet. Ute ved kysten er klimaet arktisk-maritimt med mye vind, mens innlandet og fjordbunnene har tørt, kontinentalt klima med de kaldeste vintrene i landet. Midnattssola varer lenger her enn ellers på fastlandet, og det samme gjør mørketida.',
      nn: 'Finnmark er det nordlegaste fylket på fastlandet. Ute ved kysten er klimaet arktisk-maritimt med mykje vind, medan innlandet og fjordbotnane har tørt, kontinentalt klima med dei kaldaste vintrane i landet. Midnattssola varer lenger her enn elles på fastlandet, og det same gjer mørketida.',
    },
  },
  svalbard: {
    n: { nb: 'Arktis', nn: 'Arktis' },
    text: {
      nb: 'Svalbard har arktisk klima med lange, kalde vintre og korte, kjølige somre, men er likevel mildere enn andre steder på samme breddegrad på grunn av havstrømmene. Det er lite nedbør, nesten som i en ørken. Fra slutten av oktober til midten av februar står ikke sola opp, og om sommeren går den ikke ned på flere måneder.',
      nn: 'Svalbard har arktisk klima med lange, kalde vintrar og korte, kjølige somrar, men er likevel mildare enn andre stader på same breiddegrad på grunn av havstraumane. Det er lite nedbør, nesten som i ei ørken. Frå slutten av oktober til midten av februar kjem ikkje sola opp, og om sommaren går ho ikkje ned på fleire månader.',
    },
  },
};
