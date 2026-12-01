// Klima for de siste 10 hele årene (2016–2025) for hver av de 35 byene i Norge → src/data/climate.json (i repoet, kjøres sjelden: `bun scripts/climate.ts`).
// Kilde: Open-Meteo historiske data (ERA5 / ERA5-Land reanalyse, CC BY 4.0). Reanalysen er et ~10 km rutenett, ikke en stasjon:
// den glatter ut rekorder, så vi tar bare gjennomsnitt, ikke rekorder. 10 år, ikke 30: Open-Meteos gratisgrense teller
// forespørsler etter antall dager (30 år ≈ 780 enheter, 10 000 per døgn), så skriptet venter på grensen og fortsetter fra den delvise filen.
import { places } from '../src/data/places';

const FROM = '2016-01-01', TO = '2025-12-31', YEARS = 10;
const OUT = 'src/data/climate.json';
const MINUTE = 65_000, HOUR = 15 * 60_000;
const DAILY = ['temperature_2m_mean', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_sum', 'snowfall_sum', 'wind_speed_10m_mean', 'wind_gusts_10m_max', 'sunshine_duration', 'cloud_cover_mean', 'shortwave_radiation_sum'];
// Termiske årstider som hos met.no: vinter når døgnmiddelet er < 0 °C, sommer når det er > 10 °C.
const WINTER = 0, SUMMER = 10;
const STRONG_GUST = 15; // m/s, sterke vindkast
const SNOW_DAY = 1; // cm snø i døgnet
const HOT = 25; // °C, «sommerdag»
const CLEAR = 20, OVERCAST = 80; // %, døgnmiddel for skydekke: klar / overskyet dag
const MJ_PER_KWH = 3.6;

type Daily = Record<string, number[]> & { time: string[] };
const r1 = (x: number) => Math.round(x * 10) / 10;
const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const perYear = (d: Daily, ok: (i: number) => boolean) => Math.round(d.time.filter((_, i) => ok(i)).length / YEARS);
const monthMean = (d: Daily, m: number) => r1(avg(d.temperature_2m_mean!.filter((_, i) => +d.time[i]!.slice(5, 7) === m)));

// Årsgang: middel for hver dag i året (MM-DD) over 10 år, glattet ±15 dager; antall dager under 0 / over 10.
function seasons(d: Daily) {
  const by = new Map<string, number[]>();
  d.time.forEach((t, i) => { const k = t.slice(5); if (k !== '02-29') { (by.get(k) ?? by.set(k, []).get(k)!).push(d.temperature_2m_mean![i]!); } });
  const raw = [...by.keys()].sort().map((k) => avg(by.get(k)!));
  const n = raw.length;
  const smooth = raw.map((_, i) => avg(Array.from({ length: 31 }, (_, j) => raw[(i + j - 15 + n) % n]!)));
  return { winterDays: smooth.filter((x) => x < WINTER).length, summerDays: smooth.filter((x) => x > SUMMER).length };
}

// 429: minuttgrensen venter ett minutt, timesgrensen et kvarter; døgngrensen stopper (kjør på nytt i morgen, fortsetter da).
async function get(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { 'User-Agent': 'vaer.agdir.no/1.0 (+https://vaer.agdir.no)' } });
  if (res.ok) { return res.json(); }
  const reason = (await res.text()).toLowerCase();
  if (res.status !== 429 || reason.includes('daily')) { throw new Error(`${res.status} ${reason}`); }
  console.log('grense:', reason);
  await Bun.sleep(reason.includes('hourly') ? HOUR : MINUTE);
  return get(url);
}

async function city(lat: number, lon: number) {
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${FROM}&end_date=${TO}&daily=${DAILY.join(',')}&wind_speed_unit=ms&timezone=Europe%2FOslo`;
  const j = (await get(url)) as { elevation: number; daily: Daily };
  const d = j.daily;
  const sum = (k: string) => d[k]!.reduce((s, x) => s + (x ?? 0), 0) / YEARS;
  return {
    elevation: Math.round(j.elevation),
    jan: monthMean(d, 1),
    jul: monthMean(d, 7),
    year: r1(avg(d.temperature_2m_mean!)),
    precip: Math.round(sum('precipitation_sum') / 10) * 10,
    sun: Math.round(sum('sunshine_duration') / 3600 / 10) * 10,
    wind: r1(avg(d.wind_speed_10m_mean!)),
    gustDays: perYear(d, (i) => d.wind_gusts_10m_max![i]! >= STRONG_GUST),
    snowDays: perYear(d, (i) => d.snowfall_sum![i]! >= SNOW_DAY),
    frostDays: perYear(d, (i) => d.temperature_2m_min![i]! < 0),
    hotDays: perYear(d, (i) => d.temperature_2m_max![i]! >= HOT),
    clearDays: perYear(d, (i) => d.cloud_cover_mean![i]! < CLEAR),
    overcastDays: perYear(d, (i) => d.cloud_cover_mean![i]! > OVERCAST),
    solar: Math.round(sum('shortwave_radiation_sum') / MJ_PER_KWH),
    ...seasons(d),
  };
}

const prev = (await Bun.file(OUT).exists()) ? await Bun.file(OUT).json() : null;
const out: Record<string, Awaited<ReturnType<typeof city>>> = prev?.periods === `${FROM}…${TO}` ? prev.cities : {};
// Steder som ikke lenger står i listen fjernes.
for (const s of Object.keys(out)) { if (!places.some((p) => p.slug === s)) { delete out[s]; } }
// Oppføringer beregnet med en annen sommerterskel (roten av den gamle filen mangler `summer: SUMMER`) beholdes som
// reserve, men beregnes på nytt etter at alle steder har noe (slik at døgngrensen først fyller ut de manglende).
const stale = new Set(prev?.summer === SUMMER ? [] : Object.keys(out));
const order = [...places.filter((p) => !out[p.slug]), ...places.filter((p) => stale.has(p.slug))];
for (const p of order) {
  out[p.slug] = await city(p.lat, p.lon);
  stale.delete(p.slug);
  console.log(p.slug, JSON.stringify(out[p.slug]));
  await save();
}
await save();
async function save() {
  // Samme rekkefølge som places, slik at filen ikke endrer seg fra kjøring til kjøring.
  const sorted = Object.fromEntries(places.filter((p) => out[p.slug]).map((p) => [p.slug, out[p.slug]!]));
  await Bun.write(OUT, JSON.stringify({ source: 'Open-Meteo (ERA5 reanalyse, CC BY 4.0)', periods: `${FROM}…${TO}`, ...(stale.size ? {} : { summer: SUMMER }), cities: sorted }, null, 1) + '\n');
}
