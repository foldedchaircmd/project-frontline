import "@fontsource/old-standard-tt/400.css";
import "@fontsource/old-standard-tt/400-italic.css";
import "./styles.css";
import type { Geography } from "./geo/geography";
import type { ProvinceDataset } from "./geo/provinceGeometry";
import { startMapView } from "./ui/map/mapView";
import { renderMapScreen } from "./ui/renderMapScreen";

const root = document.querySelector<HTMLDivElement>("#root");

if (!root) {
  throw new Error('Required root element "#root" was not found.');
}

root.innerHTML = renderMapScreen();
const status = root.querySelector<HTMLElement>(".map-status");

Promise.all([
  fetch(`${import.meta.env.BASE_URL}geo/central-europe.json`).then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json() as Promise<Geography>;
  }),
  fetch(`${import.meta.env.BASE_URL}geo/provinces/provinces.json`).then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json() as Promise<ProvinceDataset>;
  }),
])
  .then(([geography, provinceDataset]) => {
    startMapView(root, geography, provinceDataset);
    status?.remove();
  })
  .catch((error: unknown) => {
    console.error(error);
    if (status) status.textContent = "The map data did not load. Reload the page to try again.";
  });
