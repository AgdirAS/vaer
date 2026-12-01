// Kodeversjon i bunnteksten: 1.GMMDD.HHMM (året bare siste siffer) etter siste commit-tid (Oslo-tid). Ved bygg; uten git — byggetid.
import { execSync } from 'node:child_process';

function when(): Date {
  try { return new Date(execSync('git log -1 --format=%cI', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()); } catch { return new Date(); }
}

export function version(d = when()): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return `1.${p.year!.slice(-1)}${p.month}${p.day}.${p.hour}${p.minute}`;
}
