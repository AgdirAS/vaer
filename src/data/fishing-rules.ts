// Fritidsfiske i Norge: arter (minstemål, fredning), generelle regler i sjøen, ferskvann (lokale regler),
// årstider og fiskeres observasjoner. Tekster [bokmål, nynorsk].
// Kilder (kontrollert 2026-12-01): Fiskeridirektoratet (fiskeridir.no/fritidsfiske: minstemaal, freda-og-delvis-freda-artar,
// kveite-for-fritidsfiskarar, hummar/*, generelle-reglar, Sal-og-utfoersel, fiske-i-oslofjorden/regler-for-fiske-i-oslofjorden),
// Toll (toll.no/no/varer/fisk/kvote: utførselskvote), Miljødirektoratet (fiskeravgift, allemannsrett fiske).
// Felt (`closedSeasons` = fredningstid: da er fangst/fiske forbudt).
// TODO(no): hvis Fiskeridirektoratet endrer reglene (vanligvis fra 1. januar), kontroller minstemål og fredningstider.
import type { Lang } from '../i18n';
import { md as mdL } from '../i18n/fishing';

type T = string | [string, string];
const tr = (v: T, L: Lang) => (typeof v === 'string' ? v : L === 'nn' ? v[1] : v[0]);

export const CHECKED = '2026-12-01';
export type Source = { name: T; url: string };
/** Kilder nederst på siden (alle kontrollert, åpnet 2026-12-01). */
export const SOURCES_RAW: Source[] = [
  { name: 'Fiskeridirektoratet: Minstemål', url: 'https://www.fiskeridir.no/fritidsfiske/minstemaal' },
  { name: ['Fiskeridirektoratet: Fredede og delvis fredede arter', 'Fiskeridirektoratet: Freda og delvis freda artar'], url: 'https://www.fiskeridir.no/fritidsfiske/freda-og-delvis-freda-artar' },
  { name: ['Fiskeridirektoratet: Kveite for fritidsfiskere', 'Fiskeridirektoratet: Kveite for fritidsfiskarar'], url: 'https://www.fiskeridir.no/fritidsfiske/kveite-for-fritidsfiskarar' },
  { name: ['Fiskeridirektoratet: Hummer', 'Fiskeridirektoratet: Hummar'], url: 'https://www.fiskeridir.no/fritidsfiske/hummar' },
  { name: ['Fiskeridirektoratet: Generelle regler for redskap', 'Fiskeridirektoratet: Generelle reglar for reiskap'], url: 'https://www.fiskeridir.no/fritidsfiske/generelle-reglar' },
  { name: ['Fiskeridirektoratet: Regler for fiske i Oslofjorden', 'Fiskeridirektoratet: Reglar for fiske i Oslofjorden'], url: 'https://www.fiskeridir.no/fritidsfiske/fiske-i-oslofjorden/regler-for-fiske-i-oslofjorden' },
  { name: ['Fiskeridirektoratet: Salg og utførsel', 'Fiskeridirektoratet: Sal og utførsel'], url: 'https://www.fiskeridir.no/fritidsfiske/Sal-og-utfoersel' },
  { name: ['Tolletaten: Fiskekvote når du reiser fra Norge', 'Tolletaten: Fiskekvote når du reiser frå Noreg'], url: 'https://www.toll.no/no/varer/fisk/kvote' },
  { name: ['Miljødirektoratet: Betale fiskeravgift', 'Miljødirektoratet: Betale fiskaravgift'], url: 'https://www.miljodirektoratet.no/ansvarsomrader/arter-naturtyper/fiske/nar-kan-jeg-fiske-laks-sjoorret-og-sjoroye/betale-fiskeravgift/' },
  { name: ['Miljødirektoratet: Fiske og allemannsretten', 'Miljødirektoratet: Fiske og allemannsretten'], url: 'https://www.miljodirektoratet.no/ansvarsomrader/friluftsliv/friluftsliv-og-allemannsretten/fiske/' },
  { name: ['Lakseregisteret: fisketider i lakseelvene', 'Lakseregisteret: fisketider i lakseelvane'], url: 'https://lakseregisteret.statsforvalteren.no/' },
];
export const sources = (L: Lang) => SOURCES_RAW.map((a) => ({ name: tr(a.name, L), url: a.url }));

export type ClosedSeason = { from: string; to: string; where?: string };
export type Species = {
  slug: string;
  name: string;
  /** Hovedminstemål, cm (eller mm for hummer, se minNote). */
  min?: number;
  minNote?: string;
  /** Daglig kvote (i sjøen vanligvis ingen i Norge). */
  limit?: string;
  closedSeasons?: ClosedSeason[];
  /** Totalfredet: forbudt hele året. */
  never?: boolean;
  protectedSp?: boolean;
  /** Hvor den fanges: ferskvann, sjø eller begge. */
  water: 'fresh' | 'sea' | 'both';
  /** I ferskvann gjelder lokale regler (størrelse, sesong). */
  local?: boolean;
  note: string;
};
type L2 = { from: string; to: string; where?: T };
type SpeciesRaw = Omit<Species, 'name' | 'minNote' | 'closedSeasons' | 'note' | 'limit'> & { name: T; minNote?: T; closedSeasons?: L2[]; note: T };

const N62 = ['nord for Stad (62° N)', 'nord for Stad (62° N)'] as [string, string];
const S62 = ['sør for Stad (62° N)', 'sør for Stad (62° N)'] as [string, string];

const RAW: SpeciesRaw[] = [
  { slug: 'torsk', name: 'Torsk', min: 40, minNote: ['sør for 62° N; nord for 62° N 55 cm innenfor og 44 cm utenfor 4 nautiske mil fra grunnlinjene', 'sør for 62° N; nord for 62° N 55 cm innanfor og 44 cm utanfor 4 nautiske mil frå grunnlinjene'],
    closedSeasons: [{ from: '01-01', to: '12-31', where: ['i Oslofjorden (Telemark til svenskegrensen, innenfor grunnlinjene)', 'i Oslofjorden (Telemark til svenskegrensa, innanfor grunnlinjene)'] }, { from: '01-01', to: '04-30', where: ['all fisking i gyteområdene for torsk fra Lindesnes til svenskegrensen', 'alt fiske i gyteområda for torsk frå Lindesnes til svenskegrensa'] }],
    water: 'sea', note: ['Den viktigste fisken i sjøen. Skreien kommer til Lofoten og Vesterålen i januar–april; kysttorsken i sør er svak, derfor strenge regler i Skagerrak.', 'Den viktigaste fisken i sjøen. Skreien kjem til Lofoten og Vesterålen i januar–april; kysttorsken i sør er svak, difor strenge reglar i Skagerrak.'] },
  { slug: 'sei', name: 'Sei', water: 'sea', note: ['Ikke minstemål for fritidsfiskere. Stimer langs hele kysten, fra land og båt; mest om sommeren og høsten.', 'Ikkje minstemål for fritidsfiskarar. Stimar langs heile kysten, frå land og båt; mest om sommaren og hausten.'] },
  { slug: 'makrell', name: 'Makrell', water: 'sea', note: ['Ikke minstemål for fritidsfiskere. Kommer inn til kysten i juni og blir til september; med makrellsluk og paternoster. Maskindrevet jukse: høyst 10 kroker.', 'Ikkje minstemål for fritidsfiskarar. Kjem inn til kysten i juni og blir til september; med makrellsluk og paternoster. Maskindriven jukse: høgst 10 krokar.'] },
  { slug: 'lyr', name: 'Lyr', water: 'sea', note: ['Ikke minstemål. Ved tareskog og skjær, gjerne i skumringen; spinner og sluk.', 'Ikkje minstemål. Ved tareskog og skjer, gjerne i skumringa; spinnar og sluk.'] },
  { slug: 'hyse', name: 'Hyse', min: 32, minNote: ['sør for 62° N; nord for 62° N 40 cm', 'sør for 62° N; nord for 62° N 40 cm'], water: 'sea', note: ['Bunnfisk på sand og mudder; agn på bunnen fra båt.', 'Botnfisk på sand og mudder; agn på botnen frå båt.'] },
  { slug: 'kveite', name: 'Kveite', min: 84,
    minNote: ['kveite over 2 m (1,6 m uten hode) skal settes ut igjen', 'kveite over 2 m (1,6 m utan hovud) skal setjast ut att'],
    closedSeasons: [{ from: '01-01', to: '12-31', where: S62 }, { from: '12-20', to: '04-20', where: N62 }],
    water: 'sea', note: ['Storfisken i nord; fredningen gjelder alle redskap. Sør for Stad er kveite fredet hele året.', 'Storfisken i nord; fredinga gjeld alle reiskapar. Sør for Stad er kveite freda heile året.'] },
  { slug: 'breiflabb', name: 'Breiflabb', min: 60, minNote: ['ved garnfiske', 'ved garnfiske'], water: 'sea', note: ['Nord for Stad forbudt med garn 20. desember–20. mai.', 'Nord for Stad forbode med garn 20. desember–20. mai.'] },
  { slug: 'uer', name: 'Uer', min: 32, minNote: ['innenfor 12 nautiske mil; utenfor 30 cm', 'innanfor 12 nautiske mil; utanfor 30 cm'],
    closedSeasons: [{ from: '09-01', to: '05-31', where: ['nord for Stad (der bare juksa er lov 1. juni–31. august)', 'nord for Stad (der berre juksa er lov 1. juni–31. august)'] }],
    water: 'sea', note: ['Dypt vann; lever lenge og vokser sakte.', 'Djupt vatn; lever lenge og veks sakte.'] },
  { slug: 'kviting', name: 'Kviting', min: 32, water: 'sea', note: ['Vanlig i Skagerrak og Nordsjøen.', 'Vanleg i Skagerrak og Nordsjøen.'] },
  { slug: 'lysing', name: 'Lysing', min: 30, water: 'sea', note: ['Dypere vann i sør og vest.', 'Djupare vatn i sør og vest.'] },
  { slug: 'blakveite', name: 'Blåkveite', min: 45, water: 'sea', note: ['Dypt vann i nord; nord for Stad forbudt med garn 1. september–30. april.', 'Djupt vatn i nord; nord for Stad forbode med garn 1. september–30. april.'] },
  { slug: 'rodspette', name: ['Rødspette', 'Raudspette'], min: 29, closedSeasons: [{ from: '02-01', to: '06-30', where: ['i Borgenfjorden (Trøndelag)', 'i Borgenfjorden (Trøndelag)'] }], water: 'sea', note: ['Flatfisk på sandbunn, fra land og båt.', 'Flatfisk på sandbotn, frå land og båt.'] },
  { slug: 'steinbit', name: 'Steinbit', water: 'sea', note: ['Ikke minstemål.', 'Ikkje minstemål.'] },
  { slug: 'brosme', name: 'Brosme', water: 'sea', note: ['Ikke minstemål. Dypt vann, hard bunn.', 'Ikkje minstemål. Djupt vatn, hard botn.'] },
  { slug: 'rognkjeks', name: 'Rognkjeks', closedSeasons: [{ from: '01-01', to: '12-31', where: ['i Nordland, Troms og Finnmark', 'i Nordland, Troms og Finnmark'] }], water: 'sea', note: ['Fritidsfiske forbudt i Nord-Norge.', 'Fritidsfiske forbode i Nord-Noreg.'] },
  { slug: 'hummer', name: ['Hummer', 'Hummar'], min: 90, minNote: ['ryggskjoldlengde; fra svenskegrensen til og med Agder også maksmål 115 mm', 'ryggskjoldlengd; frå svenskegrensa til og med Agder òg maksmål 115 mm'],
    closedSeasons: [{ from: '12-01', to: '09-30', where: ['fra svenskegrensen til og med Vestland', 'frå svenskegrensa til og med Vestland'] }, { from: '01-01', to: '09-30', where: ['i resten av landet', 'i resten av landet'] }],
    water: 'sea', note: ['Sesongen starter 1. oktober kl. 08.00. Påmelding hvert år, høyst 10 teiner per person og båt, rognhummer er fredet. Ikke i hummerfredningsområdene.', 'Sesongen startar 1. oktober kl. 08.00. Påmelding kvart år, høgst 10 teiner per person og båt, rognhummar er freda. Ikkje i fredingsområda for hummar.'] },
  { slug: 'krabbe', name: 'Krabbe', min: 11, minNote: ['fra svenskegrensen til og med Rogaland; ellers 13 cm', 'frå svenskegrensa til og med Rogaland; elles 13 cm'], water: 'sea', note: ['Teiner (høyst 20 teiner og ruser til sammen, 10 i Oslofjorden); best fra august til oktober.', 'Teiner (høgst 20 teiner og ruser til saman, 10 i Oslofjorden); best frå august til oktober.'] },
  { slug: 'al', name: 'Ål', never: true, water: 'both', note: ['Vanlig ål er totalfredet. Havål (med tydelig overbitt og ryggfinne rett bak brystfinnene) er ikke fredet.', 'Vanleg ål er totalfreda. Havål (med tydeleg overbit og ryggfinne rett bak brystfinnane) er ikkje freda.'] },
  { slug: 'hai', name: ['Pigghå, brugde, håbrann og silkehai', 'Pigghå, brugde, håbrann og silkehai'], never: true, water: 'sea', note: ['Totalfredet: settes straks ut igjen.', 'Totalfreda: blir straks sette ut att.'] },
  // Ferskvann / anadrome arter: lokale regler.
  { slug: 'sjoorret', name: ['Sjøørret', 'Sjøaure'], min: 35, minNote: ['i sjøen; 30 cm i Nordland, Troms og Finnmark', 'i sjøen; 30 cm i Nordland, Troms og Finnmark'], water: 'both', local: true, note: ['I sjøen med stang og håndsnøre etter regionale regler; i elvene bare i fisketida, med fiskeravgift og fiskekort. Forbudt i nullfiskeområdene i Oslofjorden.', 'I sjøen med stong og handsnøre etter regionale reglar; i elvane berre i fisketida, med fiskaravgift og fiskekort. Forbode i nullfiskeområda i Oslofjorden.'] },
  { slug: 'laks', name: 'Laks', water: 'both', local: true, note: ['Elvefiske i sommersesongen etter lokale regler; fiskeravgift (over 18 år) og fiskekort.', 'Elvefiske i sommarsesongen etter lokale reglar; fiskaravgift (over 18 år) og fiskekort.'] },
  { slug: 'orret', name: ['Ørret', 'Aure'], water: 'fresh', local: true, note: ['Den vanligste fisken i vann og bekker over hele landet; fjellfiske når isen går.', 'Den vanlegaste fisken i vatn og bekkar over heile landet; fjellfiske når isen går.'] },
  { slug: 'roye', name: 'Røye', water: 'fresh', local: true, note: ['Kalde, dype vann og fjellvann; populær på isfiske.', 'Kalde, djupe vatn og fjellvatn; populær på isfiske.'] },
  { slug: 'gjedde', name: 'Gjedde', water: 'fresh', local: true, note: ['Østlandet og innlandet; aktiv etter gytinga i mai og om høsten.', 'Austlandet og innlandet; aktiv etter gytinga i mai og om hausten.'] },
  { slug: 'abbor', name: 'Abbor', water: 'fresh', local: true, note: ['Vanlig i innsjøer på Østlandet og Sørlandet; godt isfiske.', 'Vanleg i innsjøar på Austlandet og Sørlandet; godt isfiske.'] },
  { slug: 'sik', name: 'Sik', water: 'fresh', local: true, note: ['Store innsjøer; is og flue.', 'Store innsjøar; is og fluge.'] },
];

export const species = (L: Lang): Species[] => RAW.map((s) => ({
  ...s, name: tr(s.name, L), note: tr(s.note, L),
  minNote: s.minNote ? tr(s.minNote, L) : undefined,
  closedSeasons: s.closedSeasons?.map((l) => ({ from: l.from, to: l.to, where: l.where ? tr(l.where, L) : undefined })),
}));
export const SPECIES: Species[] = species('nb');

/** Generelle regler i sjøen (fiskeridir.no generelle-reglar, Oslofjorden, Sal og utførsel; toll.no). */
const GENERAL: { text: T; from?: string; to?: string }[] = [
  { text: ['Fiske med stang og håndsnøre i sjøen er gratis for alle: du trenger verken fiskekort eller fiskeravgift.', 'Fiske med stong og handsnøre i sjøen er gratis for alle: du treng verken fiskekort eller fiskaravgift.'] },
  { text: ['Redskap per person og båt: håndholdte redskaper, én maskindrevet jukse eller dorg, garn til sammen høyst 210 m (165 m ved torskefiske), line med høyst 300 kroker, høyst 20 teiner og ruser til sammen.', 'Reiskap per person og båt: handhaldne reiskapar, éi maskindriven jukse eller dorg, garn til saman høgst 210 m (165 m ved torskefiske), line med høgst 300 krokar, høgst 20 teiner og ruser til saman.'] },
  { text: ['Ikke fisk nærmere enn 100 m fra et oppdrettsanlegg. Levende dyr eller fisk kan ikke brukes som agn.', 'Ikkje fisk nærare enn 100 m frå eit oppdrettsanlegg. Levande dyr eller fisk kan ikkje brukast som agn.'] },
  { text: ['Oslofjorden: torsk er fredet hele året. I indre Oslofjord, Færder og Hvaler er alt fiske forbudt hele året (nullfiskeområder, også laks og sjøørret). Ellers i fjorden bare håndholdte redskaper og høyst 10 teiner (5 hummerteiner) per person og båt.', 'Oslofjorden: torsk er freda heile året. I indre Oslofjord, Færder og Hvaler er alt fiske forbode heile året (nullfiskeområde, òg laks og sjøaure). Elles i fjorden berre handhaldne reiskapar og høgst 10 teiner (5 hummarteiner) per person og båt.'] },
  { from: '01-01', to: '04-30', text: ['Alt fiske er forbudt i gyteområdene for torsk fra Lindesnes til svenskegrensen (undervannsjakt er lov utenfor nullfiskeområdene).', 'Alt fiske er forbode i gyteområda for torsk frå Lindesnes til svenskegrensa (undervassjakt er lov utanfor nullfiskeområda).'] },
  { text: ['Hummerfiske: meld deg på hos Fiskeridirektoratet hvert år, merk teinene med deltakernummer, navn og adresse, bruk minst to fluktåpninger og røkt teinene minst én gang i uka.', 'Hummarfiske: meld deg på hos Fiskeridirektoratet kvart år, merk teinene med deltakarnummer, namn og adresse, bruk minst to fluktopningar og røkt teinene minst éin gong i veka.'] },
  { text: ['Utførselskvote: turister over 12 år kan ta med seg 15 kg fisk og fiskevarer, høyst to ganger i året, og bare fisk fanget via en registrert turistfiskebedrift. Fra 1. januar 2027 er kvoten 10 kg. Laks, ørret, røye og annen ferskvannsfisk er ikke med i kvoten.', 'Utførselskvote: turistar over 12 år kan ta med seg 15 kg fisk og fiskevarer, høgst to gonger i året, og berre fisk fanga via ei registrert turistfiskeverksemd. Frå 1. januar 2027 er kvoten 10 kg. Laks, aure, røye og annan ferskvassfisk er ikkje med i kvoten.'] },
  { text: ['Fangst kan bare selges gjennom et fiskesalgslag eller en godkjent kjøper (høyst 50 000 kr i året uten registrert fartøy).', 'Fangst kan berre seljast gjennom eit fiskesalslag eller ein godkjend kjøpar (høgst 50 000 kr i året utan registrert fartøy).'] },
];
export const generalRules = (L: Lang) => GENERAL.map((v) => ({ ...v, text: tr(v.text, L) }));
export const GENERAL_RULES = generalRules('nb');

/** Ferskvann: lokale regler og hvor du finner dem (kontrollerte lenker). */
export const ferskvann = (L: Lang): { text: string; link?: [string, string] }[] => [
  { text: tr(['I ferskvann eier grunneieren fisket. For innlandsfisk (ørret, røye, gjedde, abbor, sik) trenger du fiskekort fra grunneieren eller det lokale fiskelaget, og der gjelder lokale regler for minstemål, redskap og fisketid.', 'I ferskvatn eig grunneigaren fisket. For innlandsfisk (aure, røye, gjedde, abbor, sik) treng du fiskekort frå grunneigaren eller det lokale fiskelaget, og der gjeld lokale reglar for minstemål, reiskap og fisketid.'], L) },
  { text: tr(['Barn under 16 år kan fiske gratis etter innlandsfisk med stang og håndsnøre fra 1. januar til 20. august, men ikke i vassdrag med laks, sjøørret og sjørøye.', 'Born under 16 år kan fiske gratis etter innlandsfisk med stong og handsnøre frå 1. januar til 20. august, men ikkje i vassdrag med laks, sjøaure og sjørøye.'], L), link: [tr(['Miljødirektoratet: fiske og allemannsretten', 'Miljødirektoratet: fiske og allemannsretten'], L), 'https://www.miljodirektoratet.no/ansvarsomrader/friluftsliv/friluftsliv-og-allemannsretten/fiske/'] },
  { text: tr(['Laks, sjøørret og sjørøye i vassdrag: over 18 år betaler du den statlige fiskeravgiften, og i tillegg trenger du fiskekort. Ha kvitteringen med deg når du fisker.', 'Laks, sjøaure og sjørøye i vassdrag: over 18 år betaler du den statlege fiskaravgifta, og i tillegg treng du fiskekort. Ha kvitteringa med deg når du fiskar.'], L), link: [tr(['Betal fiskeravgift (Miljødirektoratet)', 'Betal fiskaravgift (Miljødirektoratet)'], L), 'https://www.miljodirektoratet.no/ansvarsomrader/arter-naturtyper/fiske/nar-kan-jeg-fiske-laks-sjoorret-og-sjoroye/betale-fiskeravgift/'] },
  { text: tr(['Fisketider og regler for hver lakseelv: Lakseregisteret.', 'Fisketider og reglar for kvar lakseelv: Lakseregisteret.'], L), link: ['Lakseregisteret', 'https://lakseregisteret.statsforvalteren.no/'] },
  { text: tr(['Fiskekort for elver og vann over hele landet kan kjøpes på inatur.no; mange fiskelag selger også egne kort.', 'Fiskekort for elvar og vatn over heile landet kan kjøpast på inatur.no; mange fiskelag sel òg eigne kort.'], L), link: ['inatur.no', 'https://www.inatur.no/fiske'] },
  { text: tr(['Lokale fiskeregler og forskrifter for innlandsfiske finner du hos Statsforvalteren i fylket.', 'Lokale fiskereglar og forskrifter for innlandsfiske finn du hos Statsforvaltaren i fylket.'], L), link: ['statsforvalteren.no', 'https://www.statsforvalteren.no'] },
];

/** Måned-dag "MM-DD" ligger i intervallet [from, to] (begge inkludert). */
const inRange = (md: string, from: string, to: string) => (from <= to ? md >= from && md <= to : md >= from || md <= to);
const allYear = (l: ClosedSeason) => l.from === '01-01' && l.to === '12-31';

/** Fredning som gjelder på dagen `key` (ÅÅÅÅ-MM-DD); fredning hele året regnes ikke som "akkurat nå". */
export function activeBans(key: string, L: Lang = 'nb'): { fish: Species; l: ClosedSeason }[] {
  const d = key.slice(5);
  return species(L).flatMap((fish) => (fish.closedSeasons ?? []).filter((l) => !allYear(l) && inRange(d, l.from, l.to)).map((l) => ({ fish, l })));
}
export const activeGeneral = (key: string, L: Lang = 'nb') => generalRules(L).filter((v) => v.from && v.to && inRange(key.slice(5), v.from, v.to));

/** "03-01" → "1. mars". */
export const md = (s: string, L: Lang = 'nb') => mdL(L, s);
export const closedSeasonText = (l: ClosedSeason, L: Lang = 'nb') => (allYear(l) ? (L === 'nn' ? 'heile året' : 'hele året') : `${md(l.from, L)}–${md(l.to, L)}`) + (l.where ? ` ${l.where}` : '');

/** Hva som fanges i hvilken årstid (generelle observasjoner, ikke regler). `months` er måneder 1–12. */
const SEASONS_RAW: { name: T; loc: T; months: number[]; text: T }[] = [
  { name: 'Vår', loc: ['om våren', 'om våren'], months: [3, 4, 5], text: [
    'Skreifisket i Lofoten og Vesterålen holder på ut april. Langs kysten er våren sjøørretens tid: fisk fra land i fjæra med sluk eller flue når vannet blir varmere. På fjellet er mars og april høysesong for isfiske etter røye og ørret. Gjedda gyter tidlig, og etter gytinga i mai er den sulten. Husk at gyteområdene for torsk i Skagerrak er stengt til 30. april, og kveite i nord er fredet til 20. april.',
    'Skreifisket i Lofoten og Vesterålen held på ut april. Langs kysten er våren tida for sjøauren: fisk frå land i fjøra med sluk eller fluge når vatnet blir varmare. På fjellet er mars og april høgsesong for isfiske etter røye og aure. Gjedda gyt tidleg, og etter gytinga i mai er ho svolten. Hugs at gyteområda for torsk i Skagerrak er stengde til 30. april, og kveite i nord er freda til 20. april.'] },
  { name: ['Sommer', 'Sommar'], loc: ['om sommeren', 'om sommaren'], months: [6, 7, 8], text: [
    'Makrellen kommer inn til kysten i juni, og sei og lyr biter fra land og båt langs hele kysten. Havfiske etter torsk og kveite (i nord) fra båt. I elvene er det laksesesong med lokale fisketider, og på fjellet fisker man ørret når isen har gått. I varme dager biter fisken best tidlig om morgenen og om kvelden; i nord gir midnattssola lyse fiskenetter.',
    'Makrellen kjem inn til kysten i juni, og sei og lyr bit frå land og båt langs heile kysten. Havfiske etter torsk og kveite (i nord) frå båt. I elvane er det laksesesong med lokale fisketider, og på fjellet fiskar ein aure når isen har gått. På varme dagar bit fisken best tidleg om morgonen og om kvelden; i nord gir midnattssola lyse fiskenetter.'] },
  { name: ['Høst', 'Haust'], loc: ['om høsten', 'om hausten'], months: [9, 10, 11], text: [
    'Makrellen holder seg ofte til september. Lyr og torsk trekker nærmere land, og sjøørreten er aktiv igjen i fjæra. Krabbe er best fra august til oktober, og hummersesongen starter 1. oktober kl. 08.00. I innsjøene er høsten tid for stor gjedde og abbor; røye og ørret gyter, og mange vann har fredningstid da.',
    'Makrellen held seg ofte til september. Lyr og torsk trekkjer nærare land, og sjøauren er aktiv att i fjøra. Krabbe er best frå august til oktober, og hummarsesongen startar 1. oktober kl. 08.00. I innsjøane er hausten tida for stor gjedde og abbor; røye og aure gyt, og mange vatn har fredingstid då.'] },
  { name: 'Vinter', loc: ['om vinteren', 'om vinteren'], months: [12, 1, 2], text: [
    'Skreien (gytemoden torsk) kommer fra Barentshavet til Lofoten og Vesterålen fra januar: årets store torskefiske. Fjordtorsk og sei biter også om vinteren. Når isen ligger, er det isfiske etter abbor, røye, sik og ørret, men sjekk alltid isen. Sør for Lindesnes er gyteområdene for torsk stengt fra 1. januar, og kveite i nord er fredet fra 20. desember.',
    'Skreien (gytemoden torsk) kjem frå Barentshavet til Lofoten og Vesterålen frå januar: det store torskefisket i året. Fjordtorsk og sei bit òg om vinteren. Når isen ligg, er det isfiske etter abbor, røye, sik og aure, men sjekk alltid isen. Sør for Lindesnes er gyteområda for torsk stengde frå 1. januar, og kveite i nord er freda frå 20. desember.'] },
];
export const seasons = (L: Lang) => SEASONS_RAW.map((s) => ({ name: tr(s.name, L), loc: tr(s.loc, L), months: s.months, text: tr(s.text, L) }));
export const SEASONS = seasons('nb');
export const seasonOf = (month: number, L: Lang = 'nb') => seasons(L).find((s) => s.months.includes(month))!;

/** Fiskeres observasjoner om vær (en del er tatt med i vurderingen). */
export const observations = (L: Lang) => L === 'nn' ? {
  good: ['overskya dag utan vind, stille vatn', 'før og like etter torevêr', 'når det byrjar å småregne etter ein lang tørkeperiode', 'tidvasskiftet, særleg straumen rundt fjøre og flo', 'litt regn og små krusningar på vatnet', 'grålysing og skumring'],
  bad: ['nordavind og austavind', 'vasstand som stig eller søkk raskt i elva', 'svært sterk vind, kraftig regn eller snøfokk', 'varme og sterk sol midt på dagen', 'rask avkjøling uansett årstid', 'stilleståande straum midt mellom fjøre og flo'],
} : {
  good: ['overskyet dag uten vind, stille vann', 'før og like etter tordenvær', 'når det begynner å småregne etter en lang tørkeperiode', 'tidevannsskiftet, særlig strømmen rundt fjære og flo', 'litt regn og små krusninger på vannet', 'grålysning og skumring'],
  bad: ['nordavind og østavind', 'vannstand som stiger eller synker raskt i elva', 'svært sterk vind, kraftig regn eller snøfokk', 'varme og sterk sol midt på dagen', 'rask avkjøling uansett årstid', 'stillestående strøm midt mellom fjære og flo'],
};
export const OBSERVATIONS = observations('nb');
