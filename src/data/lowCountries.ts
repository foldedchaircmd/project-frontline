import type { GeoPosition, GeographicProvince, ProvinceDataset } from "../geo/provinceGeometry";
import { interiorPoint, marchRoute, sharedBorder, type Segment } from "../geo/theatreGeometry";
import type { Theatre } from "../sim/province";
import { testArtilleryFormation, testFormationState } from "./testFormations";
import { testSupplyCommodityState } from "./testSupplyCommodities";
import { testSupplyState } from "./testSupplyNetwork";
import { testTheatre } from "./testTheatre";

/** Fixture slot to real Natural Earth province. Ownership stays invented exercise data. */
export const LOW_COUNTRIES_IDS: Readonly<Record<string, string>> = {
  p01: "BEL-3480", p02: "NLD-896", p03: "DEU-1577", p04: "DEU-1574",
  p05: "NLD-3483", p06: "NLD-898", p07: "DEU-1572", p08: "DEU-1576",
  p09: "NLD-3485", p10: "BEL-3", p11: "DEU-1580", p12: "DEU-1581",
};

export interface TheatreBorder {
  readonly ids: readonly [string, string];
  readonly segments: readonly Segment[];
}

/** Moves fixture state onto real IDs without touching its numbers. */
const relocate = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value).replace(/"(p\d\d)"/g, (match, id: string) =>
    LOW_COUNTRIES_IDS[id] ? \`"\${LOW_COUNTRIES_IDS[id]}"\` : match)) as T;

export function createLowCountries(dataset: ProvinceDataset) {
  const provinces: GeographicProvince[] = Object.values(LOW_COUNTRIES_IDS).map((id) => {
    const province = dataset.provinces.find((item) => item.id === id);
    if (!province) throw new Error(\`Missing province \${id}.\`);
    return province;
  });
  const borders: TheatreBorder[] = provinces.flatMap((a, i) =>
    provinces.slice(i + 1).flatMap((b) => {
      const segments = sharedBorder(a, b);
      return segments.length ? [{ ids: [a.id, b.id] as const, segments }] : [];
    }));
  const theatre: Theatre = {
    factions: testTheatre.factions,
    provinces: testTheatre.provinces.map((slot) => {
      const real = provinces.find((item) => item.id === LOW_COUNTRIES_IDS[slot.id])!;
      return {
        ...slot,
        id: real.id,
        // Both the Netherlands and Belgium have a Limburg.
        name: real.name === "Limburg" ? \`Limburg (\${real.countryCode})\` : real.name,
        ownerId: real.countryCode === "DEU" ? "east" : "west",
        neighbourIds: borders.filter((x) => x.ids.includes(real.id))
          .map((x) => x.ids.find((id) => id !== real.id)!).sort(),
      };
    }),
  };
  const positions = Object.fromEntries(provinces.map((province) => {
    const [longitude, latitude] = interiorPoint(province);
    return [province.id, { longitude, latitude }];
  }));
  const at = (id: string): GeoPosition => [positions[id]!.longitude, positions[id]!.latitude];
  const routes: Record<string, readonly GeoPosition[]> = {};
  for (const { ids: [a, b] } of borders) {
    const path = marchRoute(provinces.filter((item) => item.id === a || item.id === b), at(a), at(b));
    routes[\`\${a}>\${b}\`] = path;
    routes[\`\${b}>\${a}\`] = [...path].reverse();
  }
  return {
    theatre,
    provinces,
    borders,
    positions,
    routes,
    formations: relocate([...testFormationState.formations, testArtilleryFormation]),
    supply: relocate(testSupplyState),
    supplyClasses: relocate(testSupplyCommodityState),
  };
}
