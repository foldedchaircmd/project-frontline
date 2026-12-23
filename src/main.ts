import "@fontsource/old-standard-tt/400.css";
import "@fontsource/old-standard-tt/400-italic.css";
import "./styles.css";
import type { Geography } from "./geo/geography";
import { startMapView } from "./ui/map/mapView";
import { renderMapScreen } from "./ui/renderMapScreen";

const root = document.querySelector<HTMLDivElement>("#root");

if (!root) {
  throw new Error('Required root element "#root" was not found.');
}

root.innerHTML = renderMapScreen();
const status = root.querySelector<HTMLElement>(".map-status");

fetch(`${import.meta.env.BASE_URL}geo/central-europe.json`)
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json() as Promise<Geography>;
  })
  .then((geography) => {
    startMapView(root, geography);
    status?.remove();
  })
  .catch((error: unknown) => {
    console.error(error);
    if (status) status.textContent = "The map data did not load. Reload the page to try again.";
  });
