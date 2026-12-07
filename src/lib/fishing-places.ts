// Alle steder med fiskeside: store byer (places) og Kartverket-steder (for bygder hentes været fra nærmeste by).
import { placesWith } from '../data/places';
import { locative, nearestCity, type Locality } from './locality-base';

export type FishingPlace = {
  slug: string; name: string;
  /** "i Oslo", "på Hamar"; hvis stedsmodulen ikke gir preposisjon: "i <navn>". */
  loc: string;
  /** Har preposisjonsuttrykk (til overskriften "Fiske [i Oslo ▾]"). */
  hasLoc: boolean;
  lat: number; lon: number;
  city: boolean;
  /** Nærmeste av de 31 (for en by den selv) som værvarselet hentes fra. */
  near: string; nearName: string; km: number;
  v?: Locality;
};

/** Fiskested for en bygd (ikke en by). */
export function fishingPlaceOf(v: Locality): FishingPlace {
  const l = locative(v.n), nc = nearestCity(v);
  return { slug: v.slug, name: v.n, loc: l ?? `i ${v.n}`, hasLoc: !!l, lat: v.lat, lon: v.lon, city: false, near: nc.place.slug, nearName: nc.place.name, km: nc.km, v };
}

let cache: FishingPlace[] | null = null;
/** `pageLocalities` fra src/lib/localities.ts (bare ved bygg; denne filen brukes også i workeren). */
export function fishingPlaces(pageLocalities: readonly Locality[]): FishingPlace[] {
  cache ??= [
    ...placesWith('fiske').map((p) => ({ slug: p.slug, name: p.name, loc: p.loc, hasLoc: true, lat: p.lat, lon: p.lon, city: true, near: p.slug, nearName: p.name, km: 0 })),
    ...pageLocalities.map(fishingPlaceOf),
  ];
  return cache;
}
