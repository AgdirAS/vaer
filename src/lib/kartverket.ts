// Kartverkets åpne API-er for søk på alle stedsnavn og adresser (CC BY 4.0, uten nøkkel). Ren kode uten nettverk:
// adresser til API-ene og omforming av svarene. Hentingen skjer bare i kanten (src/lib/geo-edge.ts), aldri fra nettleseren,
// så Kartverket ikke ser hvem som søker etter hvilken adresse.
//  - stedsnavn: api.kartverket.no/stedsnavn/v1 (alle navn i Sentralt stedsnavnregister: gårder, hyttefelt, fjell, vann …)
//  - adresser: ws.geonorge.no/adresser/v1 (alle vegadresser, med koordinat)
//  - høyde: ws.geonorge.no/hoydedata/v1 (terrengmodellen; null utenfor fastlandet, f.eks. på Svalbard)
import { countyOf, municipalityOf } from './locality-base';

const NAMES = 'https://api.kartverket.no/stedsnavn/v1';
const ADDR = 'https://ws.geonorge.no/adresser/v1';
const HEIGHT = 'https://ws.geonorge.no/hoydedata/v1';

/** Søketekst slik den sendes videre og brukes som hurtigbuffernøkkel: små bokstaver, ett mellomrom, høyst 60 tegn. */
export const cleanQuery = (q: string) => q.toLowerCase().replace(/[*?%"<>\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

/** Prefiks-søk (`*` til slutt): «langbry» finner Langbryggen, «steinsland h» finner Steinsland hyttegrend. */
export const namesUrl = (q: string, n = 20) => `${NAMES}/navn?sok=${encodeURIComponent(q)}*&treffPerSide=${n}&utkoordsys=4258`;
export const placeUrl = (nr: number) => `${NAMES}/sted?stedsnummer=${nr}&utkoordsys=4258`;
export const addressesUrl = (q: string, n = 10) => `${ADDR}/sok?sok=${encodeURIComponent(q)}*&treffPerSide=${n}&utkoordsys=4258`;
export const heightUrl = (lat: number, lon: number) => `${HEIGHT}/punkt?nord=${lat}&ost=${lon}&koordsys=4258`;
/** Nærmeste adresse innenfor `radius` meter (for «min posisjon»). */
export const nearAddressUrl = (lat: number, lon: number, radius = 250) => `${ADDR}/punktsok?lat=${lat}&lon=${lon}&radius=${radius}&treffPerSide=1&utkoordsys=4258`;

/** Adressens ID i våre adresser: kommunenummer-adressekode-husnummer[bokstav], f.eks. "4203-55115-1" eller "301-12345-12b". */
export type AddressKey = { muni: string; code: number; nr: number; letter: string };
export const addressId = (a: AddressKey) => `${a.muni}-${a.code}-${a.nr}${a.letter.toLowerCase()}`;
export function parseAddressId(id: string): AddressKey | null {
  const m = /^(\d{4})-(\d{1,6})-(\d{1,5})([a-z]?)$/.exec(id);
  return m ? { muni: m[1]!, code: Number(m[2]), nr: Number(m[3]), letter: m[4]! } : null;
}
export const addressUrl = (a: AddressKey) =>
  `${ADDR}/sok?kommunenummer=${a.muni}&adressekode=${a.code}&nummer=${a.nr}${a.letter ? `&bokstav=${a.letter.toUpperCase()}` : ''}&treffPerSide=1&utkoordsys=4258`;

// Svarene (bare feltene vi bruker).
type RawName = { stedsnummer: number; skrivemåte?: string; stedsnavn?: { skrivemåte: string }[]; navneobjekttype: string; stedstatus?: string; representasjonspunkt: { nord: number; øst: number }; kommuner?: { kommunenummer: string }[] };
type RawAddress = { adressetekst: string; adressenavn?: string; adressekode: number; nummer: number; bokstav: string; kommunenummer: string; postnummer: string; poststed: string; objtype: string; representasjonspunkt: { lat: number; lon: number } };
export type NamesBody = { navn?: RawName[] };
export type AddressesBody = { adresser?: RawAddress[] };
export type HeightBody = { punkter?: { z: number | null }[] };

/** Et sted vi kan vise vær for: et stedsnavn, en adresse eller et punkt («min posisjon»). `path` er adressen uten språk. */
export type Point = {
  kind: 'sted' | 'adresse' | 'punkt';
  path: string;
  name: string;
  /** "i Steinsland hyttegrend", "på Steinsland", "ved Langbryggen 1" (som Place.loc). */
  loc: string;
  /** Kartverkets navneobjekttype for stedsnavn ("Gard", "Fjell" …), postnummer og -sted for adresser. */
  what: string;
  muni?: string;
  county?: string;
  lat: number;
  lon: number;
};

/** Søketreff i nettleseren (kompakt): navn, adresse (uten språk), undertekst og koordinat. */
export type GeoHit = { n: string; path: string; sub: string; lat: number; lon: number };

/** "ARENDAL" → "Arendal", "MO I RANA" → "Mo i Rana" (Kartverket skriver poststed med store bokstaver). */
export const titleCase = (s: string) =>
  s.toLowerCase().split(/(\s+|-)/).map((w, i) => (i > 0 && /^(i|og|på)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join('');

// Stedsnavn der "på" eller "ved" passer bedre enn "i" (Været på Steinsland, ved Tinnsjøen).
const ON = new Set(['Gard', 'Bruk', 'Navnegard', 'Fjell', 'Topp', 'Fjellområde', 'Øy', 'Holme', 'Skjær', 'Halvøy', 'Nes', 'Ås', 'Hei', 'Haug', 'Vidde', 'Bre', 'Bakke', 'Rygg', 'Egg', 'Fjellside', 'Seter', 'Stølsområde']);
const BY = new Set(['Innsjø', 'Vann', 'Tjern', 'Elv', 'Bekk', 'Fjord', 'Vik', 'Bukt', 'Sund', 'Havområde', 'Kanal', 'Foss', 'Os', 'Strand', 'Fjellvann', 'Kilde']);
export function placeLoc(name: string, type: string): string {
  const t = type.split(' ')[0]!; // "Øy i sjø" → Øy
  return `${ON.has(t) ? 'på' : BY.has(t) ? 'ved' : 'i'} ${name}`;
}

const nameOf = (r: RawName) => r.skrivemåte ?? r.stedsnavn?.[0]?.skrivemåte ?? '';
const muniOf = (knr?: string) => (knr ? municipalityOf({ muni: knr }) : undefined);
/** "Bykle, Agder" (kommune, fylke; bare én når de heter det samme). */
export function subOf(knr?: string): string {
  const pg = muniOf(knr), nv = knr ? countyOf({ county: knr.slice(0, 2) }) : undefined;
  return [...new Set([pg?.n, nv?.n].filter(Boolean))].join(', ');
}

/** Stedsnavn → treff (ett per stedsnummer; navn vi allerede har som bygd lenker dit i stedet, `known`). */
export function nameHits(body: NamesBody, known: (nr: number) => string | undefined): GeoHit[] {
  const seen = new Set<number>(), out: GeoHit[] = [];
  for (const r of body.navn ?? []) {
    if (seen.has(r.stedsnummer) || (r.stedstatus && r.stedstatus !== 'aktiv')) continue;
    seen.add(r.stedsnummer);
    const knr = r.kommuner?.[0]?.kommunenummer, where = subOf(knr);
    out.push({ n: nameOf(r), path: known(r.stedsnummer) ?? `sted/${r.stedsnummer}`, sub: [r.navneobjekttype.toLowerCase(), where].filter(Boolean).join(', '), lat: r.representasjonspunkt.nord, lon: r.representasjonspunkt.øst });
  }
  return out;
}

/** Adresser → treff (bare vegadresser; matrikkeladresser har ikke gatenavn og nummer). */
export function addressHits(body: AddressesBody): GeoHit[] {
  return (body.adresser ?? []).filter((a) => a.objtype === 'Vegadresse' && a.adressekode != null && a.nummer != null).map((a) => ({
    n: a.adressetekst,
    path: `adresse/${addressId({ muni: a.kommunenummer, code: a.adressekode, nr: a.nummer, letter: a.bokstav ?? '' })}`,
    sub: `${a.postnummer} ${titleCase(a.poststed)}`,
    lat: a.representasjonspunkt.lat, lon: a.representasjonspunkt.lon,
  }));
}

/** Ett stedsnavn (oppslag på stedsnummer) → punkt. */
export function placePoint(body: NamesBody, nr: number): Point | null {
  const r = body.navn?.find((x) => x.stedsnummer === nr);
  if (!r) return null;
  const name = nameOf(r), knr = r.kommuner?.[0]?.kommunenummer;
  return { kind: 'sted', path: `sted/${nr}`, name, loc: placeLoc(name, r.navneobjekttype), what: r.navneobjekttype, muni: knr, county: knr?.slice(0, 2), lat: r.representasjonspunkt.nord, lon: r.representasjonspunkt.øst };
}

/** Én adresse → punkt. */
export function addressPoint(body: AddressesBody, id: string): Point | null {
  const a = body.adresser?.find((x) => x.objtype === 'Vegadresse');
  if (!a) return null;
  return { kind: 'adresse', path: `adresse/${id}`, name: a.adressetekst, loc: `ved ${a.adressetekst}`, what: `${a.postnummer} ${titleCase(a.poststed)}`, muni: a.kommunenummer, county: a.kommunenummer.slice(0, 2), lat: a.representasjonspunkt.lat, lon: a.representasjonspunkt.lon };
}

/** Høyden i punktet (m), eller null (utenfor terrengmodellen). */
export const heightOf = (body: HeightBody): number | null => body.punkter?.[0]?.z ?? null;

/** «Min posisjon»: koordinater i adressen med tre desimaler (~100 m) og desimalkomma: /punkt/58,460/8,768. */
export const pointPath = (lat: number, lon: number) => `punkt/${lat.toFixed(3).replace('.', ',')}/${lon.toFixed(3).replace('.', ',')}`;
export function parsePointPath(lat: string, lon: string): { lat: number; lon: number } | null {
  const ok = /^\d{1,2},\d{3}$/;
  if (!ok.test(lat) || !ok.test(lon)) return null;
  return { lat: Number(lat.replace(',', '.')), lon: Number(lon.replace(',', '.')) };
}

/** «Min posisjon» → punkt. Navnet er gaten (uten husnummer: posisjonen er avrundet til ~100 m) eller nærmeste bygd. */
export function positionPoint(body: AddressesBody, lat: number, lon: number, near: { n: string; muni?: string; county?: string }): Point {
  const a = body.adresser?.[0], path = pointPath(lat, lon);
  if (a?.adressenavn) {
    return { kind: 'punkt', path, name: a.adressenavn, loc: `ved ${a.adressenavn}`, what: `${a.postnummer} ${titleCase(a.poststed)}`, muni: a.kommunenummer, county: a.kommunenummer.slice(0, 2), lat, lon };
  }
  return { kind: 'punkt', path, name: near.n, loc: `nær ${near.n}`, what: '', muni: near.muni, county: near.county, lat, lon };
}
