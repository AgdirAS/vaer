// Offisielle farevarsler fra MET på værsiden (src/lib/weather-page/official-alerts.ts). Varselteksten selv kommer fra
// MET og er på bokmål på begge språk; her er bare våre egne merkelapper.
import { dict } from './index';

export const t = dict({
  official: 'Farevarsel',
  level: { yellow: 'gult nivå', orange: 'oransje nivå', red: 'rødt nivå' },
  sea: 'til sjøs',
  until: (s: string) => `til ${s}`,
  from: (s: string) => `fra ${s}`,
  advice: 'Råd',
  more: 'Mer hos Meteorologisk institutt',
  source: 'Farevarsel fra MET Norway',
  close: 'Lukk',
  nve: { flood: 'Flom', landslide: 'Jordskred', avalanche: 'Snøskred' },
  degree: (n: number) => `faregrad ${n} (${['', 'liten', 'moderat', 'betydelig', 'stor', 'meget stor'][n] ?? ''})`,
  sourceNve: 'Varsel fra NVE (varsom.no)',
  moreNve: 'Mer på varsom.no',
}, {
  official: 'Farevarsel',
  level: { yellow: 'gult nivå', orange: 'oransje nivå', red: 'raudt nivå' },
  sea: 'til sjøs',
  until: (s: string) => `til ${s}`,
  from: (s: string) => `frå ${s}`,
  advice: 'Råd',
  more: 'Meir hos Meteorologisk institutt',
  source: 'Farevarsel frå MET Norway',
  close: 'Lukk',
  nve: { flood: 'Flaum', landslide: 'Jordskred', avalanche: 'Snøskred' },
  degree: (n: number) => `faregrad ${n} (${['', 'liten', 'moderat', 'betydeleg', 'stor', 'svært stor'][n] ?? ''})`,
  sourceNve: 'Varsel frå NVE (varsom.no)',
  moreNve: 'Meir på varsom.no',
});
