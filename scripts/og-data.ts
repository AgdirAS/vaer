// OG-bildedata for denne timen (scripts/og.py leser fra stdin): for hver by med eget landskapsbilde gjeldende vær, solhøyde,
// himmelfarger og årstidsbilde. Tekstene er på bokmål (OG-bildet er felles for begge språk). Bygges hver time: bun scripts/og-data.ts | python3 scripts/og.py
import { existsSync } from 'node:fs';
import QR from 'qrcode';
import { places, type Season } from '../src/data/places';
import { bestSeason, seasonOf } from '../src/lib/seasons';
import { nowOf } from '../src/lib/weather-text';
import { cityData } from '../src/lib/data-fs';
import { dayKey, dayName, hhmm, hourly, temp, TZ } from '../src/lib/weather';
import { fishDay } from '../src/lib/fishing';
import { sunPosition } from '../src/lib/sky/astro';
import { overcast, skyColors } from '../src/lib/sky/colors';

const now = new Date();
const month = Number(now.toLocaleString('en-GB', { timeZone: TZ, month: 'numeric' }));
const SEASONS: Season[] = ['winter', 'spring', 'summer', 'autumn'];
// Bildene ligger i stedets mappe (src/data/places/<slug>/); et sted kan låne et annet steds bilde (`image`).
const img = (slug: string, s: string, dn = 'day') => `src/data/places/${slug}/${s}-${dn}.webp`;

// Fiske til kortene (<slug>-fishing.jpg, fishing.jpg): dagens vurdering, neste hovedperiode
// og dato.
const today = dayKey(now);
const dn = dayName(today, today, 'nb');
const date = `${dn.wd}, ${dn.date}`;
const fishOf = (p: (typeof places)[number]) => {
  const d = cityData(p.slug);
  const f = fishDay(today, p.lat, p.lon, d ? hourly(d.hours) : null, 'nb');
  const majors = f.periods.filter((x) => x.kind === 'major');
  const next = majors.find((x) => x.end > now) ?? majors[0];
  return { score: f.score, raw: f.raw, word: f.word, best: next ? `${hhmm(next.start)}–${hhmm(next.end)}` : null, date };
};

const out = places.flatMap((p) => {
  const from = p.image ?? p.slug;
  const season = bestSeason(seasonOf(month, p.seasons), SEASONS.filter((s) => existsSync(img(from, s))));
  if (!season) return [];
  const n = (() => { const d = cityData(p.slug); return d ? nowOf(d, now, 'nb') : null; })();
  const alt = sunPosition(now, p.lat, p.lon).alt;
  const cloud = n ? n.hour.cloud / 100 : 0.3;
  const { zenith, horizon } = skyColors(alt);
  return [{
    slug: p.slug,
    name: p.name,
    day: img(from, season),
    night: existsSync(img(from, season, 'night')) ? img(from, season, 'night') : null,
    alt,
    zenith: overcast(zenith, cloud).map(Math.round),
    horizon: overcast(horizon, cloud).map(Math.round),
    temp: n ? temp(n.hour.temp) : null,
    what: n ? n.what : null,
    fish: fishOf(p),
  }];
});
// /fiske (fishing.jpg): Oslo-landskapet (eller det første som finnes), tekst om de beste stedene i dag.
const best = [...out].sort((a, b) => b.fish.raw - a.fish.raw).slice(0, 3);
const ref = out.find((x) => x.slug === 'oslo') ?? out[0];
const fishingCard = ref ? [{ ...ref, slug: 'fishing', name: 'Fiskekalender', best: best.map((x) => x.name), fish: { ...best[0]!.fish } }] : [];
// QR-koder (modulmatrise som en '0'/'1'-streng): og.py tegner dem nederst til høyre.
const qr = (url: string) => { const m = QR.create(url, { errorCorrectionLevel: 'M' }).modules; return { size: m.size, bits: Array.from(m.data, (b) => (b ? '1' : '0')).join('') }; };
for (const it of out) { (it as Record<string, unknown>).qr = qr(`https://vaer.agdir.no/${it.slug}`); (it as Record<string, unknown>).qrFish = qr(`https://vaer.agdir.no/${it.slug}/fiske`); }
for (const it of fishingCard) (it as Record<string, unknown>).qrFish = qr('https://vaer.agdir.no/fiske');
console.log(JSON.stringify([...out, ...fishingCard]));
