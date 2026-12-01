/** Kontakt-e-post på de juridiske sidene (/om-oss, /vilkar, /personvern, /informasjonskapsler). */
export const CONTACT_EMAIL = 'hei@agdir.no';

/** Eier (Enhetsregisteret, data.brreg.no, kontrollert 2026-12-01). */
const gate = 'Waglesgårdveien 38', postnr = '4844', poststed = 'Arendal';
export const SELSKAP = {
  navn: 'Agdir Drift AS',
  orgnr: '921 893 639',
  gate, postnr, poststed,
  adresse: `${gate}, ${postnr} ${poststed}`,
  brreg: 'https://virksomhet.brreg.no/nb/oppslag/enheter/921893639',
} as const;
