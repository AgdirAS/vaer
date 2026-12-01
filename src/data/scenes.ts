// Felles landskapsbilder for steder uten eget bilde: kuraterte steder uten bilde og de ~4 700 Kartverket-stedene.
// Bildene ligger i src/data/scenes/<id>/<årstid>-day|night[-960].webp (samme form som et steds bilder) og lages med
// scripts/gen-landscape.ts scene:<id>. Hvilken scene et sted får, avgjør src/lib/scenes.ts.
// Bare ved bygg og i workeren (Landscape.astro); `poster` havner ikke i nettleseren.

export const SCENE_IDS = ['kyst', 'fjord', 'arktis', 'innland', 'fjell', 'vidde', 'oy'] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export type Scene = {
  /** Vann foran (kyst, fjord, innsjø). Uten vann beskriver bildeteksten åpen snømark mot betrakteren. */
  water: boolean;
  /** Horisonten i bildet: px fra toppen ved bildehøyde 1024 (standard 440), som `horizon` for et sted. */
  horizon?: number;
  /** Beskrivelse av bildet på engelsk, for scripts/gen-landscape.ts. Ingen kjente landemerker: det skal passe mange steder. */
  poster: string;
};

export const SCENES: Record<SceneId, Scene> = {
  kyst: {
    water: true,
    poster: 'a small coastal village on the Skagerrak coast of southern Norway, seen across a sheltered harbour: white-painted wooden houses with red tile roofs and a small white wooden church around the little harbour, red boathouses on the water, smooth rounded granite skerries and low pine-covered islands',
  },
  fjord: {
    water: true,
    poster: 'a small village at the shore of a deep fjord in western Norway, seen across the fjord: a white wooden church with a pointed tower, red and white wooden houses and boathouses along the water, a small quay, and very steep dark mountainsides rising high on both sides of the fjord with frozen waterfalls',
  },
  arktis: {
    water: true,
    poster: 'a small fishing village on the treeless Arctic coast of northern Norway, seen across the harbour: colourful wooden houses on bare rocky slopes, wooden racks for drying cod, a small quay, and rounded bare snow-covered mountains with no trees at all',
  },
  innland: {
    water: true,
    poster: 'a small inland village in a wide valley of eastern Norway, seen across a frozen lake: red wooden barns and farmhouses on snowy fields, a white wooden church, and dark spruce forest on the gently rising hillsides of the valley',
  },
  fjell: {
    water: false,
    poster: 'a Norwegian mountain area with a small ski resort, seen across a snowy plateau: dark wooden mountain cabins with turf roofs scattered on the slopes, a ski lift line and groomed ski slopes running up the hillside, and wide rounded snow-covered mountains above the tree line',
  },
  vidde: {
    water: false,
    poster: 'a wild Norwegian national park in the high mountains, seen across a snowy plateau: a frozen mountain lake, a few twisted mountain birches, one small old stone and turf hut, and high jagged snow-covered peaks with glaciers behind, no roads and no villages',
  },
  oy: {
    water: true,
    poster: 'a small island in the outer Norwegian coastal archipelago, seen from the sea: a white lighthouse on the rocks, a few red fishermen’s cabins and boathouses, smooth low bare skerries and the open sea all around',
  },
};
