// Språk: bokmål (nb) i roten, nynorsk (nn) under /nn/. Samme adresser for begge språk: /oslo ↔ /nn/oslo.
// nn-sidene er tynne filer i src/pages/nn/** som importerer nb-siden som komponent (Astros fallback-rewrite virker ikke i statisk bygg).
// Komponentene henter språket fra adressen: `const L = langOf(Astro.url)`; nettleserskript: `langOf(location)`.
// Tekster: hvert område har sin fil src/i18n/<område>.ts med `dict({...nb}, {...nn})`; nn-typen = nb-typen, så astro check
// melder fra hvis en nynorsk-tekst mangler.
export type Lang = 'nb' | 'nn';
export const LANGS: Lang[] = ['nb', 'nn'];
export const DEFAULT: Lang = 'nb';

const NN = /^\/nn(\/|\.html$|$)/;
/** Språk ut fra adressen (URL, Location eller sti). */
export function langOf(u: URL | Location | string): Lang {
  return NN.test(typeof u === 'string' ? u : u.pathname) ? 'nn' : 'nb';
}
/** Sti uten språkprefiks: /nn/oslo → /oslo, /nn → /. */
export function bare(path: string): string {
  return path.replace(/^\/nn(?=\/|$)/, '') || '/';
}
/** Intern lenke på språket: href('nn', '/oslo') → /nn/oslo, href('nn', '/') → /nn. */
export function href(lang: Lang, path: string): string {
  const p = bare(path);
  return lang === 'nn' ? (p === '/' ? '/nn' : `/nn${p}`) : p;
}
/** <html lang> og og:locale. */
export const HTML_LANG: Record<Lang, string> = { nb: 'nb', nn: 'nn' };
export const OG_LOCALE: Record<Lang, string> = { nb: 'nb_NO', nn: 'nn_NO' };
/** Intl-locale for datoer og tall. */
export const INTL: Record<Lang, string> = { nb: 'nb-NO', nn: 'nn-NO' };
export const LANG_NAME: Record<Lang, string> = { nb: 'Bokmål', nn: 'Nynorsk' };

/** Ordbok for begge språk; nn må ha nøyaktig samme form som nb. */
export function dict<D>(nb: D, nn: NoInfer<D>): (l: Lang) => D {
  return (l) => (l === 'nn' ? nn : nb);
}
/** Én tekst på begge språk der en egen ordbok ville vært for mye. */
export const tx = <V>(l: Lang, nb: V, nn: V): V => (l === 'nn' ? nn : nb);
