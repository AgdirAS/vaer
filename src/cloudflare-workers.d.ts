// Bindingene workeren bruker fra `cloudflare:workers` (Cloudflare Pages: ASSETS = de statiske filene).
declare module 'cloudflare:workers' {
  export const env: { ASSETS?: { fetch(req: Request): Promise<Response> } };
}
