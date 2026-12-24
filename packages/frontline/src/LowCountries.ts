import rawDataset from "../data/low-countries-provinces.json";
import { buildProvinceAdjacency } from "./Geography";
import type {
  FrontlineScenario,
  ProvinceDataset,
  ProvinceDefinition,
} from "./Province";

const dataset = rawDataset as unknown as ProvinceDataset;

export const LOW_COUNTRIES_NATIONS = [
  { id: "belgium", name: "Belgium", countryCode: "BEL" },
  { id: "netherlands", name: "Netherlands", countryCode: "NLD" },
  { id: "luxembourg", name: "Luxembourg", countryCode: "LUX" },
] as const;

const nationByCountryCode = new Map<string, string>(
  LOW_COUNTRIES_NATIONS.map((nation) => [nation.countryCode, nation.id]),
);

const provisionalProvinces = dataset.provinces.map((province) => {
  const sovereignId = nationByCountryCode.get(province.countryCode);
  if (!sovereignId) {
    throw new Error(`No scenario nation for ${province.countryCode}`);
  }
  return { ...province, sovereignId, neighbourIds: [] as readonly string[] };
});

const adjacency = buildProvinceAdjacency(provisionalProvinces);

export const LOW_COUNTRIES_PROVINCES: readonly ProvinceDefinition[] =
  provisionalProvinces.map((province) => ({
    ...province,
    neighbourIds: adjacency.get(province.id) ?? [],
  }));

/**
 * The full 26-region Low Countries prototype. Boundaries are present-day,
 * not the historical political borders of 1940.
 */
export const LOW_COUNTRIES_SCENARIO: FrontlineScenario = {
  id: "low-countries-admin1-prototype",
  name: "Low Countries — Province Prototype",
  geographyVersion: dataset.version,
  geographyProvenance: dataset.provenance,
  nations: LOW_COUNTRIES_NATIONS,
  provinces: LOW_COUNTRIES_PROVINCES,
};
