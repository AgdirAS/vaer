// Arendal. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Arendal',
  loc: 'i Arendal',
  lat: 58.4615,
  lon: 8.7724,
  kind: 'by',
  region: 'sorlandet',
  zone: 'skagerrak',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Arendal var i seilskutetiden en av Norges største sjøfartsbyer. Tyholmen med gamle trehus fra 1700- og 1800-tallet ligger ved havna, og hver sommer samles politikere og organisasjoner til Arendalsuka.',
  nn: 'Arendal var i seglskutetida ein av dei største sjøfartsbyane i Noreg. Tyholmen med gamle trehus frå 1700- og 1800-talet ligg ved hamna, og kvar sommar samlar politikarar og organisasjonar seg til Arendalsuka.',
};

// Landskapsbildet (scripts/gen-landscape.ts): de mest kjente landemerkene, på engelsk.
export const poster =
  'the old harbour town of Arendal on the Skagerrak coast of southern Norway, seen across the harbour basin Pollen: rows of white-painted wooden houses with red tile roofs climbing the rocky hill of Tyholmen, the large white wooden Arendal town hall by the water, the tall red-brick neo-gothic Trinity Church (Trefoldighetskirken) with its slender spire rising above the town, a few small piers and boathouses, and low rounded granite skerries and the pine-covered islands of Tromøy and Hisøy around the harbour';
