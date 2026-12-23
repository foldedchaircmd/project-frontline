import "@fontsource/old-standard-tt/400.css";
import "@fontsource/old-standard-tt/400-italic.css";
import "./styles.css";
import type { Geography } from "./geo/geography";
import { installTerrainGrid, loadTerrainTile } from "./geo/terrain";
import { startMapView } from "./ui/map/mapView";
import type { TerrainOverlay } from "./ui/map/drawMap";
import { renderMapScreen } from "./ui/renderMapScreen";

const root = document.querySelector<HTMLDivElement>("#root");
if (!root) throw new Error('Required root element "#root" was not found.');

root.innerHTML = renderMapScreen();
const status = root.querySelector<HTMLElement>(".map-status");
const terrainBase = import.meta.env.BASE_URL + "terrain/alps/";

const terrainReady: Promise<TerrainOverlay | null> = loadTerrainTile(terrainBase)
  .then(async (grid) => {
    installTerrainGrid(grid);
    const image = new Image();
    image.src = terrainBase + grid.metadata.hillshadeFile;
    await image.decode();
    return { image, bounds: grid.metadata.bounds };
  })
  .catch((error: unknown) => {
    console.warn("Alps elevation assets are unavailable; map rendering will continue without relief.", error);
    return null;
  });

fetch(import.meta.env.BASE_URL + "geo/central-europe.json")
  .then((response) => {
    if (!response.ok) throw new Error("Geography request failed: HTTP " + response.status);
    return response.json() as Promise<Geography>;
  })
  .then((geography) => {
    startMapView(root, geography, terrainReady);
    status?.remove();
  })
  .catch((error: unknown) => {
    console.error(error);
    if (status) status.textContent = "The map data did not load. Reload the page to try again.";
  });
