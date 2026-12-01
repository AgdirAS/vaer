// Værsidens skript (WeatherPage.astro): henter /data/<slug>.json og tegner været for den valgte tiden.
// Delene: glidebryteren (slider.ts) over tidsaksen (timeline.ts) med spor (track.ts), dagsvalget (day-strip.ts),
// "Hele dagen" (day-dialog.ts), nå-panelet (now.ts, wear.ts, fish-panel.ts, official-alerts.ts, warning-chips.ts) og indikatorene
// (stats.ts, hourly-lists.ts). Stedsvalg og søk: Search.astro (åpnes av [data-open-search]).
import { langOf } from '../../i18n';
import { dayKey, feelsLike, hhmm, hourly, type CityData, type Hour } from '../weather';
import { pageContext, type PageCtx } from './context';
import { initDayDialog } from './day-dialog';
import { initDayStrip, type DayStrip } from './day-strip';
import { fishCache, type FishCache } from './fish';
import { showFish } from './fish-panel';
import { initHeaderButtons } from './header-buttons';
import { hourlyLists, type HourlyLists } from './hourly-lists';
import type { Nowcast } from '../nowcast';
import type { Sea } from '../sea';
import { eveLineOf, precipChip, showNow, type PrecipChip } from './now';
import { initScene } from './scene';
import { createSlider } from './slider';
import { initStatMenus, showStats } from './stats';
import { createTimeline } from './timeline';
import { createTrack } from './track';
import { auroraChip, type AuroraChip } from './aurora-chip';
import { officialAlerts } from './official-alerts';
import { warningChips, type WarningChips } from './warning-chips';
import { showWear } from './wear';

export function initWeatherPage(root: HTMLElement) {
  const ctx = pageContext(root, langOf(location));
  const slug = root.dataset.place!;
  initHeaderButtons(ctx);
  const fish = fishCache(ctx.lat, ctx.lon, ctx.L);
  const draw = initScene(root);
  const warn = warningChips(ctx);
  // Farevarslene hentes parallelt med været; de er uavhengige av værdataene.
  officialAlerts(ctx, warn).load(root.dataset.src || slug);
  // Radar de neste 90 min (MET Nowcast); uten den (Svalbard, radar nede) brukes timesvarselet.
  const cast = precipChip(ctx);
  fetch(`/data/nowcast/${root.dataset.src || slug}.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((n: { nowcast: Nowcast | null } | null) => cast.nowcast(n?.nowcast ?? null))
    .catch(() => {});
  const hp = hourlyLists(ctx);
  const aurora = auroraChip(ctx);

  // Kp (nordlys) hentes sammen med værdataene, så første tegning har det; uten Kp tegnes ikke nordlys.
  const kpLoaded = aurora.load();
  // Havet (tidevann, bølger, sjøtemperatur) bare for steder ved sjøen; brukes i fiskepanelet og fiskevurderingen.
  const seaLoaded = root.dataset.coast == null ? Promise.resolve() : fetch(`/data/sea/${root.dataset.src || slug}.json`)
    .then((r) => (r.ok ? r.json() : null)).then((s: { sea: Sea } | null) => fish.setSea(s?.sea ?? null)).catch(() => {});
  fetch(`/data/${root.dataset.src || slug}.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d: CityData) => Promise.all([kpLoaded, seaLoaded]).then(() => d))
    // Bare feil ved henting gir «datafeil»; feil i render() skal synes i konsollen, ikke skjules som datafeil.
    .then((d: CityData) => render(ctx, d, { fish, warn, hp, draw, cast, aurora }), (e) => { console.warn('vaer: /data', e); ctx.$('[data-msg]').textContent = ctx.UI.error; });
}

interface Parts {
  fish: FishCache;
  warn: WarningChips;
  cast: PrecipChip;
  aurora: AuroraChip;
  hp: HourlyLists;
  draw: ReturnType<typeof initScene>;
}

function render(ctx: PageCtx, d: CityData, { fish, warn, hp, draw, cast, aurora }: Parts) {
  const { $, UI, lat, lon } = ctx;
  const raw = d.hours;
  d.hours = hourly(d.hours); // 6 t-steg → timer, slik at hver dag har 24
  fish.setHours(d.hours);
  const now = Date.now();
  warn.start(raw);
  const idx = Math.max(0, d.hours.findLastIndex((h) => new Date(h.time).valueOf() <= now));
  const hs = d.hours.slice(idx);
  // Siste met.no-steg har ingen symbol (ingen neste 6 t): uten det ville landskap og ikon vært tomme.
  while (hs.length > 1 && hs.at(-1)!.symbol == null) hs.pop();
  if (!hs.length) return;

  const tl = createTimeline(d, hs);
  const eveLine = eveLineOf(tl, UI);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const track = createTrack(ctx, tl, fish);
  // Dagsvalget lages etter glidebryteren (det trenger den); glidebryteren tegner første gang i start().
  let strip: DayStrip | undefined;
  const slider = createSlider(ctx, tl, {
    show: (h, t, live) => { show(ctx, d, h, t, live, { fish, warn, hp, eveLine, cast }); aurora.show(raw, live); },
    draw: (t, hour) => draw({ t, hour, lat, lon, uvDay: null, aurora: aurora.activity(t) }),
    twilight: track.twilight,
    day: (wk) => {
      if (wk !== track.key()) { track.buildTicks(wk); track.buildSky(wk); strip!.showDay(wk); track.buildBand(wk); }
      strip!.select(wk);
    },
  }, reduce);
  initDayDialog(ctx, tl, d, slider);
  strip = initDayStrip(ctx, tl, d, fish, slider, reduce);
  initStatMenus(ctx, hp.setEach);
  $('[data-scrub]').removeAttribute('data-wait');
  $('[data-fetched]').textContent = UI.updated(hhmm(d.fetched));
  slider.start();
}

/** Nå-panelet, "Hva ta på", fiskevinduet og indikatorene for timen `h` (øyeblikket `t`; `live` — nå). */
function show(ctx: PageCtx, d: CityData, h: Hour, t: Date, live: boolean, p: { fish: FishCache; warn: WarningChips; hp: HourlyLists; eveLine: string; cast: PrecipChip }) {
  p.warn.at(live ? undefined : t.valueOf());
  const today = d.days.find((x) => x.date === dayKey(t)) ?? d.days[0];
  const fl = feelsLike(h.temp, h.wind, h.hum);
  showNow(ctx, h, today, fl, live, p.eveLine, p.warn.raw(), p.cast);
  showWear(ctx, h, t, fl);
  showFish(ctx, p.fish, t, live);
  p.hp.update(d, h);
  showStats(ctx, d, h, t, today, fl);
}
