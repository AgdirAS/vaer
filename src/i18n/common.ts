// Felles tekster: Base/PageLayout (topptekst, bunntekst), språkvelger, 404.
import { dict, type Lang } from './index';

export const t = dict({
  crumbs: 'Brødsmulesti',
  share: 'Del',
  find: 'Finn sted',
  navMain: 'Sider',
  navLegal: 'Juridisk',
  nav: { home: 'Været i Norge', places: 'Alle steder', sun: 'Soloppgang og solnedgang', moon: 'Månefaser', fish: 'Fiskekalender', climate: 'Klima' },
  legal: { about: 'Om oss', terms: 'Vilkår', privacy: 'Personvern', cookies: 'Informasjonskapsler' },
  footNote: 'Sol- og månetider er beregnet etter stedets koordinater, i norsk tid (vinter UTC+1, sommer UTC+2). Soloppgang og solnedgang er når solens øvre kant er ved horisonten. Nord for polarsirkelen går ikke sola ned midt på sommeren (midnattssol), og midt på vinteren står den ikke opp (mørketid).',
  lang: 'Språk',
  notFoundTitle: 'Ikke funnet',
  notFoundDesc: 'Denne siden finnes ikke.',
  notFoundH1: 'Utenfor dette vinduet er det ingenting',
  notFoundHome: 'Til forsiden',
  appTitle: 'Været',
  siteName: 'Været fra Agdir',
  madeBy: 'Et produkt fra',
}, {
  crumbs: 'Brødsmulesti',
  share: 'Del',
  find: 'Finn stad',
  navMain: 'Sider',
  navLegal: 'Juridisk',
  nav: { home: 'Vêret i Noreg', places: 'Alle stader', sun: 'Soloppgang og solnedgang', moon: 'Månefasar', fish: 'Fiskekalender', climate: 'Klima' },
  legal: { about: 'Om oss', terms: 'Vilkår', privacy: 'Personvern', cookies: 'Informasjonskapslar' },
  footNote: 'Sol- og månetidene er rekna ut etter koordinatane til staden, i norsk tid (vinter UTC+1, sommar UTC+2). Soloppgang og solnedgang er når øvre kant av sola er ved horisonten. Nord for polarsirkelen går ikkje sola ned midt på sommaren (midnattssol), og midt på vinteren står ho ikkje opp (mørketid).',
  lang: 'Mål',
  notFoundTitle: 'Ikkje funne',
  notFoundDesc: 'Denne sida finst ikkje.',
  notFoundH1: 'Utanfor dette vindauget er det ingenting',
  notFoundHome: 'Til framsida',
  appTitle: 'Været',
  siteName: 'Været frå Agdir',
  madeBy: 'Eit produkt frå',
});

/** Sidetittel med nettstedsnavnet: «Oslo · Været fra Agdir». Brukes av Base.astro og nettleserskript som endrer document.title. */
export const pageTitle = (L: Lang, s: string) => `${s} · ${t(L).siteName}`;
