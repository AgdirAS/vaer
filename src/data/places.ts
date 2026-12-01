// Kuraterte steder med egen værside (/<slug>): byer, men også fjell, øyer, skisentre, nasjonalparker osv.
// Ett sted = én mappe src/data/places/<slug>/ (mappenavnet er slug-en, adressen) med alt som hører til stedet:
//   index.ts                       – dataene (under)
//   <årstid>-day.webp, -night.webp – landskapsbildet (valgfritt), pluss -960-utgaver for mobil (scripts/landscape-finish.py)
// Mappen leses inn automatisk, den trenger ikke registreres andre steder. Mal og forklaring: CONTRIBUTING.md.
//
// De ~4 700 Kartverket-stedene (src/data/localities.json) har sider uten egen fil. Et sted som også finnes der, må
// bruke samme slug (ellers får det to adresser), og filen her vinner.
//
// index.ts eksporterer:
//   place  – grunndata (denne typen, PlaceData). Brukes også i nettleseren, så hold den liten.
//   about  – historie / kort omtale, bokmål og nynorsk (valgfri). Bare ved bygg (src/data/place-texts.ts).
//   poster – beskrivelse av landskapsbildet på engelsk, for scripts/gen-landscape.ts (valgfri).
import type { ClimateZone } from './climate-zones';

/** Hva slags sted. Bestemmer bl.a. hvilke undersider stedet får (se PAGES_BY_KIND). */
export const KINDS = ['by', 'tettsted', 'fjell', 'øy', 'hytteområde', 'skisenter', 'nasjonalpark'] as const;
export type PlaceKind = (typeof KINDS)[number];

/** Landsdeler for «Været i ord» på forsiden (src/lib/summary.ts). */
export const REGION_IDS = ['ostlandet', 'sorlandet', 'vestlandet', 'trondelag', 'nord-norge'] as const;
export type RegionId = (typeof REGION_IDS)[number];

/** Undersider et sted kan ha: /<slug>/sol og /<slug>/fiske (med /fiske/<år>). */
export type SubPage = 'sol' | 'fiske';
export const PAGES_BY_KIND: Record<PlaceKind, SubPage[]> = {
  by: ['sol', 'fiske'],
  tettsted: ['sol', 'fiske'],
  øy: ['sol', 'fiske'],
  hytteområde: ['sol', 'fiske'],
  fjell: ['sol'],
  skisenter: ['sol'],
  nasjonalpark: ['sol'],
};

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
/** Måneder (1–12, begge med) for en årstid, f.eks. [11, 4] = november til og med april. */
export type MonthRange = [number, number];

export type PlaceData = {
  name: string;
  /** Preposisjonsuttrykk, likt på nb og nn: «i Oslo», «på Hamar», «på Galdhøpiggen». */
  loc: string;
  /** Høyst 4 desimaler (met.no-krav). */
  lat: number;
  lon: number;
  kind: PlaceKind;
  /** Landsdel for «Været i ord». Utelatt = ikke med i sammendraget (f.eks. Svalbard). */
  region?: RegionId;
  /** Klimaområde (tekst i src/data/climate-zones.ts) under landskapet. */
  zone?: ClimateZone;
  /** Ligger ved saltvann (brukes til «X km fra havet» for andre steder). */
  coast?: boolean;
  /** Merke på forsidekartet: 'big' = med navn og større, 'small' = vanlig. Utelatt = ikke på kartet. */
  map?: 'big' | 'small';
  /** Hvilken side av punktet navnet står på (standard høyre), hvis det kolliderer med et nabomerke. */
  side?: 'l' | 'r' | 't' | 'b';
  /** Bruk landskapsbildet til et annet sted (slug), f.eks. en bydel som deler bilde med byen. */
  image?: string;
  /** Horisonten i bildet: px fra toppen ved bildehøyde 1024 (standard 440). Settes med /dev/horizons i `bun dev`. */
  horizon?: number;
  /** Egne måneder for årstidene, f.eks. { winter: [11, 4] } i nord. Ellers des–feb, mar–mai, jun–aug, sep–nov. */
  seasons?: Partial<Record<Season, MonthRange>>;
  /** Overstyrer undersidene fra PAGES_BY_KIND. */
  pages?: SubPage[];
};

export type PlaceTexts = { nb: string; nn: string };

export type Place = PlaceData & {
  slug: string;
  /** Stort merke på kartet; prioriteres i _routes.json og på /steder. */
  big: boolean;
  pages: SubPage[];
};

export type PlaceModule = { place: PlaceData; about?: PlaceTexts; poster?: string };

// Vite (Astro, worker og nettleser) leser mappen med import.meta.glob, og bare eksporten `place`, så tekstene ikke
// havner i nettleserens JavaScript. Skriptene kjører i Bun, som ikke har import.meta.glob: der leses filene direkte.
declare const require: (id: string) => unknown;
/** Alle stedsfiler i Bun (skript), nøkkel som i import.meta.glob: './places/<slug>/index.ts'. */
export const bunPlaceModules = (): Record<string, PlaceModule> =>
  Object.fromEntries([...new Bun.Glob('*/index.ts').scanSync(`${import.meta.dir}/places`)].map((f) => [`./places/${f}`, require(`./places/${f}`) as PlaceModule]));
const data: Record<string, PlaceData> = typeof Bun === 'undefined'
  ? import.meta.glob<PlaceData>('./places/*/index.ts', { eager: true, import: 'place' })
  : Object.fromEntries(Object.entries(bunPlaceModules()).map(([k, m]) => [k, m.place]));

/** './places/oslo/index.ts' → 'oslo'. */
export const slugOfPath = (path: string) => path.split('/').at(-2)!;

export const places: Place[] = Object.entries(data)
  .map(([path, p]) => ({ ...p, slug: slugOfPath(path), big: p.map === 'big', pages: p.pages ?? PAGES_BY_KIND[p.kind] }))
  .sort((a, b) => Number(b.big) - Number(a.big) || a.name.localeCompare(b.name, 'nb'));

export const placeBySlug = (s: string) => places.find((p) => p.slug === s);
/** Steder som har undersiden (sol / fiske). */
export const placesWith = (page: SubPage) => places.filter((p) => p.pages.includes(page));
/** Steder med merke på forsidekartet. */
export const mapPlaces = places.filter((p) => p.map);
/** Byene (kind 'by'): nærmeste by for bygder uten egne data. */
export const cities = places.filter((p) => p.kind === 'by');

/** Det minste et sted trenger for vær, sol og SEO: kuraterte steder, Kartverket-steder og rutenettceller. */
export type Spot = Pick<Place, 'slug' | 'name' | 'loc' | 'lat' | 'lon'>;
