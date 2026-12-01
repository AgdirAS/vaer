// Punkter (adresser, stedsnavn, «min posisjon»): ID-er for /data, adressene til sidene og omformingen av Kartverket-svar.
import { describe, expect, test } from 'bun:test';
import { pointId, pointPlace } from '../src/lib/grid-cells';
import { dataTarget } from '../src/lib/data-edge';
import { metnoUrl } from '../src/lib/metno';
import {
  addressHits, addressId, addressPoint, cleanQuery, nameHits, parseAddressId, parsePointPath, placeLoc, placePoint,
  pointPath, positionPoint, subOf, titleCase,
} from '../src/lib/kartverket';

describe('punkt-ID for /data', () => {
  test('0,02° og høyde i trinn på 25 m', () => {
    expect(pointId(58.46042, 8.76818, 2.4)).toBe('p2923-438-0');
    expect(pointId(59.47468, 7.41522, 737)).toBe('p2974-371-725');
    expect(pointId(59.47468, 7.41522, 740)).toBe('p2974-371-750');
    expect(pointId(78.22, 15.65, null)).toBe('p3911-783');
    expect(pointId(61.6365, 8.3125, 9000)).toBe('p3082-416-2500');
    expect(pointId(58, 8, -3)).toBe('p2900-400-0');
  });
  test('tilbake til sted med høyde', () => {
    expect(pointPlace('p2974-371-725')).toEqual({ slug: 'p2974-371-725', name: 'p2974-371-725', loc: '', lat: 59.48, lon: 7.42, alt: 725 });
    expect(pointPlace('p3911-783')?.alt).toBeUndefined();
  });
  test('bare gyldige punkter i Norge på normalform', () => {
    for (const id of ['p2000-400-0', 'p2923-438-10', 'p2923-438-2525', 'p02923-438', 'p2923-0438', 'p2923-438-00', 'c599-107', 'p2923', 'p2923-438-']) {
      expect(pointPlace(id)).toBeNull();
    }
  });
  test('/data godtar punkter', () => {
    expect(dataTarget('p2974-371-725.json')).toMatchObject({ lat: 59.48, lon: 7.42, alt: 725 });
    expect(dataTarget('p2974-371-724.json')).toBeNull();
  });
  test('met.no får høyden, og høyst 4 desimaler', () => {
    expect(metnoUrl({ slug: 'x', name: 'x', loc: '', lat: 59.48, lon: 7.42, alt: 725 })).toEndWith('lat=59.48&lon=7.42&altitude=725');
    expect(metnoUrl({ slug: 'x', name: 'x', loc: '', lat: 59.123456, lon: 7.1 })).toEndWith('lat=59.1235&lon=7.1');
  });
});

describe('adressene til punktsidene', () => {
  test('adresse-ID', () => {
    expect(addressId({ muni: '4203', code: 55115, nr: 1, letter: 'B' })).toBe('4203-55115-1b');
    expect(parseAddressId('4203-55115-1b')).toEqual({ muni: '4203', code: 55115, nr: 1, letter: 'b' });
    for (const id of ['4203-55115', '423-1-1', '4203-55115-1B', '4203-55115-1bb', '../x']) expect(parseAddressId(id)).toBeNull();
  });
  test('posisjon med desimalkomma og tre desimaler', () => {
    expect(pointPath(58.46042, 8.76818)).toBe('punkt/58,460/8,768');
    expect(parsePointPath('58,460', '8,768')).toEqual({ lat: 58.46, lon: 8.768 });
    for (const [a, b] of [['58.460', '8,768'], ['58,46', '8,768'], ['58,4604', '8,768'], ['-58,460', '8,768']]) expect(parsePointPath(a!, b!)).toBeNull();
  });
  test('søketeksten renses', () => {
    expect(cleanQuery('  Langbryggen*  1 "Arendal" ')).toBe('langbryggen 1 arendal');
    expect(cleanQuery('x'.repeat(100))).toHaveLength(60);
  });
});

describe('Kartverket-svar', () => {
  test('poststed og «i/på/ved»', () => {
    expect(titleCase('MO I RANA')).toBe('Mo i Rana');
    expect(titleCase('ÅLGÅRD-HOLE')).toBe('Ålgård-Hole');
    expect(placeLoc('Steinsland', 'Gard')).toBe('på Steinsland');
    expect(placeLoc('Åløya', 'Øy i sjø')).toBe('på Åløya');
    expect(placeLoc('Tinnsjøen', 'Innsjø')).toBe('ved Tinnsjøen');
    expect(placeLoc('Steinsland hyttegrend', 'Adressenavn')).toBe('i Steinsland hyttegrend');
    expect(subOf('4222')).toBe('Bykle, Agder');
    expect(subOf('0301')).toBe('Oslo');
  });
  const steinsland = { stedsnummer: 1054752, skrivemåte: 'Steinsland hyttegrend', navneobjekttype: 'Adressenavn', stedstatus: 'aktiv', representasjonspunkt: { nord: 59.47468, øst: 7.41522 }, kommuner: [{ kommunenummer: '4222' }] };
  test('stedsnavn: ett treff per nummer, kjente bygder til bygdesiden', () => {
    const hits = nameHits({ navn: [steinsland, { ...steinsland, skrivemåte: 'Steinsland hyttegrend (alt.)' }, { ...steinsland, stedsnummer: 80886, skrivemåte: 'Abelsborg' }, { ...steinsland, stedsnummer: 5, stedstatus: 'historisk' }] }, (nr) => (nr === 80886 ? 'abelsborg' : undefined));
    expect(hits.map((h) => [h.n, h.path, h.sub])).toEqual([['Steinsland hyttegrend', 'sted/1054752', 'adressenavn, Bykle, Agder'], ['Abelsborg', 'abelsborg', 'adressenavn, Bykle, Agder']]);
    expect(placePoint({ navn: [{ ...steinsland, skrivemåte: undefined, stedsnavn: [{ skrivemåte: 'Steinsland hyttegrend' }] }] }, 1054752)).toMatchObject({ kind: 'sted', path: 'sted/1054752', name: 'Steinsland hyttegrend', loc: 'i Steinsland hyttegrend', muni: '4222', county: '42' });
    expect(placePoint({ navn: [] }, 1)).toBeNull();
  });
  const langbryggen = { adressetekst: 'Langbryggen 1', adressenavn: 'Langbryggen', adressekode: 55115, nummer: 1, bokstav: '', kommunenummer: '4203', postnummer: '4841', poststed: 'ARENDAL', objtype: 'Vegadresse', representasjonspunkt: { lat: 58.46042, lon: 8.76818 } };
  test('adresser: bare vegadresser', () => {
    expect(addressHits({ adresser: [langbryggen, { ...langbryggen, objtype: 'Matrikkeladresse' }] })).toEqual([{ n: 'Langbryggen 1', path: 'adresse/4203-55115-1', sub: '4841 Arendal', lat: 58.46042, lon: 8.76818 }]);
    expect(addressPoint({ adresser: [langbryggen] }, '4203-55115-1')).toMatchObject({ kind: 'adresse', name: 'Langbryggen 1', loc: 'ved Langbryggen 1', what: '4841 Arendal' });
  });
  test('min posisjon: gaten uten husnummer, ellers nærmeste bygd', () => {
    expect(positionPoint({ adresser: [langbryggen] }, 58.46, 8.768, { n: 'Arendal' })).toMatchObject({ path: 'punkt/58,460/8,768', name: 'Langbryggen', loc: 'ved Langbryggen' });
    expect(positionPoint({}, 61.636, 8.312, { n: 'Spiterstulen', muni: '3434' })).toMatchObject({ name: 'Spiterstulen', loc: 'nær Spiterstulen', muni: '3434' });
  });
});
