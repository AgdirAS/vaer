// Landskapsbilder for vaer.agdir.no (/<sted>): utsikt over stedet med de mest kjente landemerkene i stil med en norsk
// reiseplakat fra 1930-tallet (NSB-litografi), med gjennomsiktig himmel. Himmel, sol, måne, skyer, nedbør, gress og vindpølse
// tegner siden selv (src/components/Landscape.astro). Nattbildet lages fra dagbildet (images/edits), så komposisjonen er den samme.
//
//   OPENAI_API_KEY=… bun scripts/gen-landscape.ts oslo                      # dagbilde, deretter natt fra den (SEASON=winter)
//   OPENAI_API_KEY=… bun scripts/gen-landscape.ts oslo night                # bare natt (fra eksisterende dagbilde)
//   OPENAI_API_KEY=… SEASON=summer bun scripts/gen-landscape.ts arendal     # annen årstid
//   OPENAI_API_KEY=… bun scripts/gen-landscape.ts all                       # alle steder med `poster` som ikke har bilde ennå
//   bun scripts/gen-landscape.ts oslo prompt                                # skriv ut promptene (for ChatGPT, uten API-nøkkel)
//   OPENAI_API_KEY=… bun scripts/gen-landscape.ts scene:fjord               # felles scene (src/data/scenes.ts); `scenes` = alle
// Ca. 0,45 $ per sted (dag + natt, gpt-image-1.5 high). Modell kan byttes med IMAGE_MODEL=….
// Kilder (PNG) i design/src/<slug>-<årstid>-day|night.png (gitignored); til siden: python3 scripts/landscape-finish.py → src/data/places/<slug>/*.webp.
// Slik bidrar du med et bilde av ditt sted: CONTRIBUTING.md.
import { placeBySlug, places } from '../src/data/places';
import { posterOf } from '../src/data/place-texts';
import { SCENES, SCENE_IDS, type SceneId } from '../src/data/scenes';

const key = process.env.OPENAI_API_KEY;
const MODEL = process.env.IMAGE_MODEL ?? 'gpt-image-1.5';
const OUT = 'design/src';
const SIZE = '1536x1024';
const SEASON = process.env.SEASON ?? 'winter';

// De mest kjente landemerkene (en kollasj, ikke nøyaktig geografi), på engelsk: `poster` i stedsfilen
// src/data/places/<slug>/index.ts.
// Felles scener (`scene:<id>`) har sin beskrivelse i src/data/scenes.ts.
const sceneOf = (slug: string) => (slug.startsWith('scene:') ? SCENES[slug.slice(6) as SceneId] : undefined);
const POI = (slug: string) => sceneOf(slug)?.poster ?? posterOf(slug);

// Godkjent stil (prototyp 2026-11/12: Oslo og Arendal om vinteren). Ikke endre uten å lage alle bildene på nytt.
const STYLE = 'A vintage 1930s Norwegian travel poster lithograph: flat bold colors, simplified geometric shapes, clean outlines, a limited palette, subtle print grain, art deco feeling.';

// Årstid: forgrunn og lys. Vinter = teksten fra prototypen.
const SEASONS: Record<string, { ground: string; season: string; night: string }> = {
  winter: {
    ground: 'snow-covered shore rocks with a few dry grass stalks',
    season: 'Season: deep winter: fresh snow on roofs, hills and fir trees, thin ice and slush along the shore. Light: soft low winter daylight, no strong shadows, no sunset colors.',
    night: 'a winter night: the scene is deep dark blue, lit by moonlight on the snow',
  },
  spring: {
    ground: 'shore rocks with fresh green grass and a few spring flowers',
    season: 'Season: spring: fresh light-green birch leaves, last patches of snow only high on the far hills, green grass. Light: soft clear daylight, no strong shadows, no sunset colors.',
    night: 'a spring night: the scene is dark blue, lit by moonlight',
  },
  summer: {
    ground: 'sunny shore rocks with tall green grass and wildflowers',
    season: 'Season: midsummer: lush deep green trees and meadows, wildflowers in the grass. Light: soft bright daylight, no strong shadows, no sunset colors.',
    night: 'a summer night: the scene is dark blue, lit by moonlight',
  },
  autumn: {
    ground: 'shore rocks with golden dry grass and a few red rowan leaves',
    season: 'Season: autumn: birches and rowans in yellow, orange and red, darker green spruce, golden grass. Light: soft neutral daylight, no strong shadows, no sunset colors.',
    night: 'an autumn night: the scene is dark blue, lit by moonlight',
  },
};
const S = SEASONS[SEASON];
if (!S) throw new Error(`SEASON: ${Object.keys(SEASONS).join('|')}`);

const layoutFor = (water: boolean) => [
  'Wide landscape view looking across the scenery. The horizon (hill line behind the town) sits at about 55% of the image height.',
  water
    ? `The town stands in the middle distance; the water spreads from the middle toward the viewer. The lower 25% is a simple, darker foreground of ${S.ground}, so text can be placed over it.`
    : `The buildings and mountains stand in the middle distance; open snowy ground spreads from the middle toward the viewer. The lower 25% is a simple, darker foreground of ${S.ground.replace('shore ', '')}, so text can be placed over it.`,
  'The sky must be fully transparent: cut out cleanly along hilltops, trees, roofs and towers. Nothing in the sky: no sun, no moon, no clouds, no birds, no stars. The water and land are fully opaque.',
  'No text, no letters, no logos, no watermarks, no people, no cars, no boats, no frame, no border.',
  S.season,
].join(' ');
const prompt = (slug: string) => `${POI(slug)}. ${STYLE} ${layoutFor(sceneOf(slug)?.water ?? true)}`;
const nightPrompt = `Keep exactly the same composition, buildings, water, rocks and the same 1930s travel poster lithograph style (flat colors, clean outlines, print grain) as in the input image; change only the light to ${S.night}, warm glowing yellow windows and a few street lamps, the main landmarks softly floodlit, gentle warm reflections on the water. The water and land stay fully opaque; only the sky stays transparent. No moon, no stars, no aurora, no text.`;

// scene:fjord → design/src/scene-fjord-<årstid>-…png; scripts/landscape-finish.py legger den i src/data/scenes/fjord/.
const file = (slug: string, t: string) => `${OUT}/${slug.replace(':', '-')}-${SEASON}-${t}.png`;

async function call(url: string, init: { headers?: Record<string, string>; body: BodyInit }, name: string) {
  const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${key}`, ...(init.headers ?? {}) }, body: init.body });
  const body = (await res.json()) as { data?: { b64_json: string }[]; error?: { message: string } };
  if (!res.ok || !body.data?.[0]) throw new Error(`${name}: ${body.error?.message ?? res.status}`);
  return Buffer.from(body.data[0].b64_json, 'base64');
}

async function day(slug: string) {
  const png = await call('https://api.openai.com/v1/images/generations', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, prompt: prompt(slug), size: SIZE, quality: 'high', background: 'transparent', output_format: 'png', n: 1 }),
  }, `${slug} day`);
  await Bun.write(file(slug, 'day'), png);
  console.log('ok', slug, SEASON, 'day');
}

async function night(slug: string) {
  const form = new FormData();
  form.append('model', MODEL);
  form.append('image', Bun.file(file(slug, 'day'), { type: 'image/png' }), 'base.png');
  form.append('prompt', nightPrompt);
  form.append('size', SIZE);
  form.append('quality', 'high');
  form.append('background', 'transparent');
  form.append('output_format', 'png');
  form.append('input_fidelity', 'high');
  await Bun.write(file(slug, 'night'), await call('https://api.openai.com/v1/images/edits', { body: form }, `${slug} night`));
  console.log('ok', slug, SEASON, 'night');
}

/** Promptene for hånd (ChatGPT): 1) dagbilde med gjennomsiktig bakgrunn, 2) nattbilde som redigering av dagbildet. */
function printPrompts(slug: string) {
  console.log(`# ${slug}, ${SEASON}\n\n## 1. Dagbilde → design/src/${slug}-${SEASON}-day.png\nBildeformat: liggende 3:2 (1536×1024), PNG med gjennomsiktig bakgrunn (transparent background).\n\n${prompt(slug)}\n`);
  console.log(`## 2. Nattbilde → design/src/${slug}-${SEASON}-night.png\nLast opp dagbildet og be om en redigering med samme størrelse og gjennomsiktig bakgrunn:\n\n${nightPrompt}\n`);
}

async function one(slug: string, only?: string) {
  if (!sceneOf(slug) && !placeBySlug(slug)) throw new Error(`Ukjent sted «${slug}»: lag først src/data/places/${slug}/index.ts (se CONTRIBUTING.md)`);
  if (!POI(slug)) throw new Error(`Mangler beskrivelse for ${slug}: legg til \`poster\` i src/data/places/${slug}/index.ts`);
  if (only === 'prompt') return printPrompts(slug);
  if (!key) throw new Error('Mangler OPENAI_API_KEY i miljøet (eller bruk «prompt» og ChatGPT, se CONTRIBUTING.md)');
  if (only !== 'night' && (!(await Bun.file(file(slug, 'day')).exists()) || only === 'day')) await day(slug);
  if (only !== 'day' && (!(await Bun.file(file(slug, 'night')).exists()) || only === 'night')) await night(slug);
}

const [arg, only] = process.argv.slice(2);
if (arg === 'scenes') {
  for (const id of SCENE_IDS) await one(`scene:${id}`).catch((e) => console.error(String(e)));
} else if (arg === 'all') {
  for (const p of places.filter((p) => POI(p.slug))) await one(p.slug).catch((e) => console.error(String(e)));
} else if (arg) await one(arg, only);
else console.error('bruk: [SEASON=winter|spring|summer|autumn] bun scripts/gen-landscape.ts <slug>|all [day|night|prompt]');
