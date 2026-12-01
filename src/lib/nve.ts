// Farevarsler fra NVE (Varsom, api01.nve.no, NLOD): flom og jordskred (per kommune, hele landet i én fil) og snøskred
// (per varslingsregion, etter stedets koordinater). Ren kode: kanten (src/lib/nve-edge.ts) slanker NVE-svarene, og
// nettleseren gjør dem om til samme form som METs farevarsler (src/lib/metalerts.ts), så de vises som de samme merkene.
// NVE oppgir tider i norsk lokaltid uten tidssone; her blir de UTC.
import type { Lang } from '../i18n';
import { t as ta } from '../i18n/alerts';
import { osloLocal } from './sky/time';
import type { Alert, AlertLevel } from './metalerts';

export type NveWarning = {
  type: 'flood' | 'landslide' | 'avalanche';
  /** Flom og jordskred: aktivitetsnivå 2–4 (gult, oransje, rødt). Snøskred: faregrad 1–5. */
  level: number;
  from: string;
  to: string;
  /** Kommunenummer (flom, jordskred); tomt for snøskred. */
  munis: string[];
  /** Fylker (flom, jordskred) eller varslingsregion (snøskred). */
  area: string;
  text: string;
  advice: string;
};

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const iso = (local: unknown) => new Date(osloLocal(str(local))).toISOString();

/** NVE flom/jordskred (Warning/1/<fra>/<til>): bare varsler over grønt nivå. */
export function slimFloodSlide(rows: unknown, type: 'flood' | 'landslide'): NveWarning[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Raw[]).flatMap((r): NveWarning[] => {
    const level = Number(r.ActivityLevel);
    if (!(level >= 2)) return [];
    const counties = Array.isArray(r.CountyList) ? (r.CountyList as Raw[]).map((c) => str(c.Name)).filter(Boolean) : [];
    return [{
      type, level, from: iso(r.ValidFrom), to: iso(r.ValidTo),
      munis: str(r.MunicipalityCsvString).split(';').filter(Boolean),
      area: counties.join(', '),
      text: [str(r.MainText), str(r.WarningText)].filter((s) => s && s !== 'None').join(' '),
      advice: [str(r.AdviceText), str(r.ConsequenceText)].filter((s) => s && s !== 'None').join(' '),
    }];
  });
}

/** NVE snøskred etter koordinater (AvalancheWarningByCoordinates/Simple): regioner uten varsler (faregrad 0) tas ikke med. */
export function slimAvalanche(rows: unknown): NveWarning[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Raw[]).flatMap((r): NveWarning[] => {
    const level = Number(r.DangerLevel);
    if (!(level >= 1)) return [];
    return [{ type: 'avalanche', level, from: iso(r.ValidFrom), to: iso(r.ValidTo), munis: [], area: str(r.RegionName), text: str(r.MainText), advice: '' }];
  });
}

const WEB = { flood: 'https://www.varsom.no/flom-og-jordskred/varsling/', landslide: 'https://www.varsom.no/flom-og-jordskred/varsling/', avalanche: 'https://www.varsom.no/snoskred/varsling/' };

/** Snøskred faregrad → farge: 2 gult, 3 oransje, 4–5 rødt. Flom og jordskred: nivå 2–4 direkte. */
const colour = (w: NveWarning): AlertLevel =>
  w.type === 'avalanche' ? (w.level >= 4 ? 'red' : w.level === 3 ? 'orange' : 'yellow') : w.level >= 4 ? 'red' : w.level === 3 ? 'orange' : 'yellow';

/** NVE varsler per døgn: like varsler (type, nivå, område) som følger etter hverandre blir ett med hele tidsrommet. */
export function mergeDays(ws: NveWarning[]): NveWarning[] {
  const key = (w: NveWarning) => `${w.type}|${w.level}|${w.area}|${w.munis.join(';')}`;
  const out: NveWarning[] = [];
  for (const w of [...ws].sort((a, b) => key(a).localeCompare(key(b)) || a.from.localeCompare(b.from))) {
    const last = out.at(-1);
    // Neste døgn begynner der forrige sluttet (NVE: 06:59:59 → 07:00:00), med et minutts slingringsmonn.
    if (last && key(last) === key(w) && Date.parse(w.from) - Date.parse(last.to) <= 120e3) last.to = w.to;
    else out.push({ ...w });
  }
  return out;
}

/**
 * NVE-varsler → samme form som METs. Snøskred faregrad 1 er ikke et varsel; faregrad 2 (moderat) er vanlig hele vinteren
 * i fjellet og vises bare når stedet selv er fjell (`mountain`), faregrad 3 og over overalt i regionen.
 */
export function nveAlerts(ws: NveWarning[], L: Lang, mountain: boolean): Alert[] {
  const T = ta(L);
  return mergeDays(ws).filter((w) => w.type !== 'avalanche' || w.level >= (mountain ? 2 : 3)).map((w) => ({
    id: `nve-${w.type}-${w.from}-${w.area}`,
    kind: w.type,
    level: colour(w),
    event: w.type === 'avalanche' ? `${T.nve.avalanche}, ${T.degree(w.level)}` : T.nve[w.type],
    area: w.area,
    sea: false,
    from: w.from,
    to: w.to,
    description: w.text,
    instruction: w.advice,
    web: WEB[w.type],
    munis: w.munis,
    rings: [],
    src: 'nve',
  }));
}
