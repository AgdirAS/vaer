// Felles for hele nettstedet: adressen, User-Agent mot eksterne API-er og Cloudflare-konteksten i kanten.
// Ren kode uten Node/Bun-API: brukes av sider, kantkode og scripts/.

export const HOST = 'vaer.agdir.no';
export const SITE = `https://${HOST}`;
/** User-Agent mot met.no, NIBIO, Kartverket og Open-Meteo (met.no krever identifiserende UA med lenke). */
export const UA = `${HOST}/1.0 (+${SITE})`;

export type WaitUntil = (p: Promise<unknown>) => void;

/** `waitUntil` fra Cloudflare-konteksten i `Astro.locals`, eller undefined (lokalt / i bygget). */
export function waitUntilOf(locals: unknown): WaitUntil | undefined {
  const ctx = (locals as { cfContext?: { waitUntil: WaitUntil } } | undefined)?.cfContext;
  return ctx ? (p) => ctx.waitUntil(p) : undefined;
}
