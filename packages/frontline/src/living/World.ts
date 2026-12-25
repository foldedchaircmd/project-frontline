import { LOW_COUNTRIES_SCENARIO } from "../LowCountries";
import type { ProvinceDefinition } from "../Province";
import type {
  LivingWorld,
  ResourceStock,
  SettlementState,
  SupplyDepot,
  TransportNetwork,
  NetworkEdge,
  NetworkNode,
} from "./Types";
import {
  emptyStock,
  setResource,
} from "./Buildings";
import { projectBeneluxCoordinate } from "../BeneluxProjection";

const NATIVE_MAP_WIDTH = 1604;
const NATIVE_MAP_HEIGHT = 1444;

/** A named starting settlement for the Low Countries scenario. */
interface SettlementSeed {
  readonly id: string;
  readonly name: string;
  readonly nationId: string;
  readonly provinceId: string;
  readonly longitude: number;
  readonly latitude: number;
  readonly population: number;
  readonly tier: 0 | 1 | 2 | 3 | 4;
  readonly buildings: readonly { readonly typeId: string; readonly level: number }[];
  readonly isCoastal: boolean;
  readonly hasRail: boolean;
}

const SETTLEMENT_SEEDS: readonly SettlementSeed[] = [
  {
    id: "bel-brussels",
    name: "Brussels",
    nationId: "belgium",
    provinceId: "BEL-3480",
    longitude: 4.3488,
    latitude: 50.8503,
    population: 900000,
    tier: 4,
    buildings: [
      { typeId: "house", level: 3 },
      { typeId: "civic", level: 2 },
      { typeId: "market", level: 2 },
      { typeId: "warehouse", level: 2 },
      { typeId: "workshop", level: 2 },
      { typeId: "factory", level: 2 },
      { typeId: "rail-station", level: 2 },
      { typeId: "junction", level: 1 },
      { typeId: "barracks", level: 2 },
      { typeId: "training-ground", level: 1 },
      { typeId: "school", level: 2 },
      { typeId: "academy", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "bel-antwerp",
    name: "Antwerp",
    nationId: "belgium",
    provinceId: "BEL-3474",
    longitude: 4.4025,
    latitude: 51.2194,
    population: 500000,
    tier: 3,
    buildings: [
      { typeId: "house", level: 2 },
      { typeId: "market", level: 2 },
      { typeId: "warehouse", level: 2 },
      { typeId: "workshop", level: 2 },
      { typeId: "factory", level: 2 },
      { typeId: "rail-station", level: 2 },
      { typeId: "military-depot", level: 1 },
    ],
    isCoastal: true,
    hasRail: true,
  },
  {
    id: "bel-ghent",
    name: "Ghent",
    nationId: "belgium",
    provinceId: "BEL-3478",
    longitude: 3.7174,
    latitude: 51.0543,
    population: 250000,
    tier: 2,
    buildings: [
      { typeId: "house", level: 2 },
      { typeId: "market", level: 1 },
      { typeId: "warehouse", level: 1 },
      { typeId: "workshop", level: 1 },
      { typeId: "factory", level: 1 },
      { typeId: "rail-station", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "bel-liege",
    name: "Liège",
    nationId: "belgium",
    provinceId: "BEL-3475",
    longitude: 5.5712,
    latitude: 50.6326,
    population: 200000,
    tier: 2,
    buildings: [
      { typeId: "house", level: 2 },
      { typeId: "workshop", level: 2 },
      { typeId: "factory", level: 1 },
      { typeId: "rail-station", level: 1 },
      { typeId: "barracks", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "bel-charleroi",
    name: "Charleroi",
    nationId: "belgium",
    provinceId: "BEL-3481",
    longitude: 4.4444,
    latitude: 50.4114,
    population: 200000,
    tier: 2,
    buildings: [
      { typeId: "house", level: 2 },
      { typeId: "workshop", level: 1 },
      { typeId: "factory", level: 1 },
      { typeId: "rail-station", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "bel-namur",
    name: "Namur",
    nationId: "belgium",
    provinceId: "BEL-2",
    longitude: 4.8647,
    latitude: 50.4674,
    population: 110000,
    tier: 1,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
      { typeId: "workshop", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "bel-bruges",
    name: "Bruges",
    nationId: "belgium",
    provinceId: "BEL-3482",
    longitude: 3.2247,
    latitude: 51.2056,
    population: 120000,
    tier: 1,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
      { typeId: "warehouse", level: 1 },
    ],
    isCoastal: true,
    hasRail: true,
  },
  {
    id: "bel-hainaut",
    name: "Mons",
    nationId: "belgium",
    provinceId: "BEL-3476",
    longitude: 3.9523,
    latitude: 50.4547,
    population: 90000,
    tier: 1,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "workshop", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "bel-limburg",
    name: "Hasselt",
    nationId: "belgium",
    provinceId: "BEL-3479",
    longitude: 5.3378,
    latitude: 50.9307,
    population: 80000,
    tier: 1,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "bel-brabant-wallon",
    name: "Wavre",
    nationId: "belgium",
    provinceId: "BEL-3477",
    longitude: 4.6122,
    latitude: 50.7172,
    population: 40000,
    tier: 0,
    buildings: [{ typeId: "house", level: 1 }],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "bel-west-flanders",
    name: "Kortrijk",
    nationId: "belgium",
    provinceId: "BEL-3",
    longitude: 3.2646,
    latitude: 50.8276,
    population: 75000,
    tier: 1,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  // --- Netherlands ---
  {
    id: "nld-amsterdam",
    name: "Amsterdam",
    nationId: "netherlands",
    provinceId: "NLD-3483",
    longitude: 4.8952,
    latitude: 52.3702,
    population: 800000,
    tier: 4,
    buildings: [
      { typeId: "house", level: 3 },
      { typeId: "civic", level: 2 },
      { typeId: "market", level: 2 },
      { typeId: "warehouse", level: 2 },
      { typeId: "workshop", level: 2 },
      { typeId: "factory", level: 2 },
      { typeId: "rail-station", level: 2 },
      { typeId: "junction", level: 1 },
      { typeId: "school", level: 2 },
      { typeId: "academy", level: 1 },
    ],
    isCoastal: true,
    hasRail: true,
  },
  {
    id: "nld-rotterdam",
    name: "Rotterdam",
    nationId: "netherlands",
    provinceId: "NLD-894",
    longitude: 4.4777,
    latitude: 51.9244,
    population: 600000,
    tier: 4,
    buildings: [
      { typeId: "house", level: 3 },
      { typeId: "market", level: 2 },
      { typeId: "warehouse", level: 2 },
      { typeId: "workshop", level: 2 },
      { typeId: "factory", level: 2 },
      { typeId: "rail-station", level: 2 },
      { typeId: "junction", level: 1 },
      { typeId: "military-depot", level: 1 },
    ],
    isCoastal: true,
    hasRail: true,
  },
  {
    id: "nld-the-hague",
    name: "The Hague",
    nationId: "netherlands",
    provinceId: "NLD-902",
    longitude: 4.3007,
    latitude: 52.0705,
    population: 500000,
    tier: 3,
    buildings: [
      { typeId: "house", level: 2 },
      { typeId: "civic", level: 2 },
      { typeId: "market", level: 1 },
      { typeId: "warehouse", level: 1 },
      { typeId: "rail-station", level: 1 },
    ],
    isCoastal: true,
    hasRail: true,
  },
  {
    id: "nld-utrecht",
    name: "Utrecht",
    nationId: "netherlands",
    provinceId: "NLD-895",
    longitude: 5.1214,
    latitude: 52.0907,
    population: 350000,
    tier: 3,
    buildings: [
      { typeId: "house", level: 2 },
      { typeId: "market", level: 2 },
      { typeId: "warehouse", level: 1 },
      { typeId: "workshop", level: 1 },
      { typeId: "factory", level: 1 },
      { typeId: "rail-station", level: 1 },
      { typeId: "junction", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "nld-eindhoven",
    name: "Eindhoven",
    nationId: "netherlands",
    provinceId: "NLD-896",
    longitude: 5.4697,
    latitude: 51.4416,
    population: 220000,
    tier: 2,
    buildings: [
      { typeId: "house", level: 2 },
      { typeId: "workshop", level: 2 },
      { typeId: "factory", level: 1 },
      { typeId: "rail-station", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "nld-groningen",
    name: "Groningen",
    nationId: "netherlands",
    provinceId: "NLD-897",
    longitude: 6.5665,
    latitude: 53.2194,
    population: 200000,
    tier: 2,
    buildings: [
      { typeId: "house", level: 2 },
      { typeId: "market", level: 1 },
      { typeId: "workshop", level: 1 },
      { typeId: "factory", level: 1 },
      { typeId: "rail-station", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "nld-breda",
    name: "Breda",
    nationId: "netherlands",
    provinceId: "NLD-898",
    longitude: 4.7598,
    latitude: 51.5719,
    population: 180000,
    tier: 2,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
      { typeId: "warehouse", level: 1 },
      { typeId: "factory", level: 1 },
      { typeId: "rail-station", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "nld-nijmegen",
    name: "Nijmegen",
    nationId: "netherlands",
    provinceId: "NLD-899",
    longitude: 5.7998,
    latitude: 51.8126,
    population: 160000,
    tier: 2,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
      { typeId: "warehouse", level: 1 },
      { typeId: "workshop", level: 1 },
      { typeId: "rail-station", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "nld-arnhem",
    name: "Arnhem",
    nationId: "netherlands",
    provinceId: "NLD-903",
    longitude: 5.8985,
    latitude: 51.9851,
    population: 150000,
    tier: 2,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
      { typeId: "workshop", level: 1 },
      { typeId: "factory", level: 1 },
      { typeId: "rail-station", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "nld-zwolle",
    name: "Zwolle",
    nationId: "netherlands",
    provinceId: "NLD-3484",
    longitude: 6.092,
    latitude: 52.5168,
    population: 120000,
    tier: 1,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
      { typeId: "workshop", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "nld-leeuwarden",
    name: "Leeuwarden",
    nationId: "netherlands",
    provinceId: "NLD-3486",
    longitude: 5.7996,
    latitude: 53.2012,
    population: 90000,
    tier: 1,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "nld-middelburg",
    name: "Middelburg",
    nationId: "netherlands",
    provinceId: "NLD-3485",
    longitude: 3.6017,
    latitude: 51.4988,
    population: 50000,
    tier: 1,
    buildings: [
      { typeId: "house", level: 1 },
      { typeId: "market", level: 1 },
      { typeId: "warehouse", level: 1 },
    ],
    isCoastal: true,
    hasRail: true,
  },
  // --- Luxembourg ---
  {
    id: "lux-luxembourg",
    name: "Luxembourg City",
    nationId: "luxembourg",
    provinceId: "LUX-908",
    longitude: 6.1296,
    latitude: 49.6116,
    population: 120000,
    tier: 2,
    buildings: [
      { typeId: "house", level: 2 },
      { typeId: "civic", level: 1 },
      { typeId: "market", level: 1 },
      { typeId: "warehouse", level: 1 },
      { typeId: "workshop", level: 1 },
      { typeId: "rail-station", level: 1 },
      { typeId: "barracks", level: 1 },
    ],
    isCoastal: false,
    hasRail: true,
  },
  {
    id: "lux-diekirch",
    name: "Diekirch",
    nationId: "luxembourg",
    provinceId: "LUX-906",
    longitude: 6.1582,
    latitude: 49.8674,
    population: 20000,
    tier: 0,
    buildings: [{ typeId: "house", level: 1 }],
    isCoastal: false,
    hasRail: false,
  },
  {
    id: "lux-grevenmacher",
    name: "Grevenmacher",
    nationId: "luxembourg",
    provinceId: "LUX-907",
    longitude: 6.4436,
    latitude: 49.6801,
    population: 15000,
    tier: 0,
    buildings: [{ typeId: "house", level: 1 }],
    isCoastal: false,
    hasRail: false,
  },
];

function emptyResourceStock(): ResourceStock {
  return {
    food: 0,
    materials: 0,
    industrial: 0,
    fuel: 0,
    military: 0,
    medical: 0,
  };
}

function centroidOf(province: ProvinceDefinition): {
  longitude: number;
  latitude: number;
} {
  let longitude = 0;
  let latitude = 0;
  let count = 0;
  const polygons =
    province.geometry.type === "Polygon"
      ? [province.geometry.coordinates]
      : province.geometry.coordinates;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      ring.forEach(([lon, lat]) => {
        longitude += lon;
        latitude += lat;
        count++;
      });
    }
  }
  if (count === 0) return { longitude: 0, latitude: 0 };
  return { longitude: longitude / count, latitude: latitude / count };
}

/** Build a map from province id to province definition. */
export function provinceIndex(
  provinces: readonly ProvinceDefinition[],
): ReadonlyMap<string, ProvinceDefinition> {
  return new Map(provinces.map((province) => [province.id, province]));
}

/** Build the transportation network from province adjacency. */
export function buildTransportNetwork(): TransportNetwork {
  const provinces = provinceIndex(LOW_COUNTRIES_SCENARIO.provinces);
  const nodes: NetworkNode[] = [];
  const edges: NetworkEdge[] = [];
  const seen = new Set<string>();

  for (const province of LOW_COUNTRIES_SCENARIO.provinces) {
    const centroid = centroidOf(province);
    const point = projectBeneluxCoordinate(
      centroid.longitude,
      centroid.latitude,
      NATIVE_MAP_WIDTH,
      NATIVE_MAP_HEIGHT,
    );
    nodes.push({
      provinceId: province.id,
      x: point.x,
      y: point.y,
      hasRail: province.id.startsWith("BEL") || province.id.startsWith("NLD"),
      isCoastal: coastalProvinceIds.has(province.id),
    });
  }

  for (const province of LOW_COUNTRIES_SCENARIO.provinces) {
    for (const neighbourId of province.neighbourIds) {
      const key = [province.id, neighbourId].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      const neighbour = provinces.get(neighbourId);
      if (!neighbour) continue;
      const a = centroidOf(province);
      const b = centroidOf(neighbour);
      const pa = projectBeneluxCoordinate(
        a.longitude,
        a.latitude,
        NATIVE_MAP_WIDTH,
        NATIVE_MAP_HEIGHT,
      );
      const pb = projectBeneluxCoordinate(
        b.longitude,
        b.latitude,
        NATIVE_MAP_WIDTH,
        NATIVE_MAP_HEIGHT,
      );
      const distance = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      const hasRail =
        province.id.startsWith("BEL") || province.id.startsWith("NLD");
      edges.push({
        fromProvinceId: province.id,
        toProvinceId: neighbourId,
        mode: hasRail ? "rail" : "road",
        distance,
        capacity: 100,
        used: 0,
        disrupted: false,
      });
    }
  }

  return { nodes, edges };
}

const coastalProvinceIds = new Set<string>([
  "BEL-3482",
  "BEL-3474",
  "BEL-3478",
  "BEL-3",
  "NLD-894",
  "NLD-902",
  "NLD-3485",
  "NLD-3486",
]);

/** Create the initial living world for the Low Countries scenario. */
export function createLivingWorld(): LivingWorld {
  const network = buildTransportNetwork();

  const settlements: SettlementState[] = SETTLEMENT_SEEDS.map((seed) => {
    const buildings = seed.buildings.map((b) => ({
      typeId: b.typeId,
      level: b.level,
      monthsRemaining: 0,
      paused: false,
    }));
    const resources: ResourceStock = setResource(
      setResource(
        setResource(
          setResource(
            setResource(
              setResource(
                emptyStock(),
                "food",
                Math.round(seed.population * 0.5),
              ),
              "materials",
              200,
            ),
            "industrial",
            seed.tier >= 2 ? 150 : 50,
          ),
          "fuel",
          seed.hasRail ? 80 : 20,
        ),
        "military",
        seed.tier >= 2 ? 100 : 20,
      ),
      "medical",
      seed.tier >= 2 ? 40 : 10,
    );
    const housingCapacity = 2000 + buildings.length * 400;
    const manpower = Math.round(seed.population * 0.12);
    const employment = manpower;

    return {
      id: seed.id,
      name: seed.name,
      nationId: seed.nationId,
      provinceId: seed.provinceId,
      longitude: seed.longitude,
      latitude: seed.latitude,
      population: seed.population,
      manpower,
      employment,
      housingCapacity,
      foodStock: resources.food,
      resources,
      prosperity: seed.tier >= 2 ? 50 + seed.tier * 5 : 25,
      prosperityFactors: {
        trade: 0.5,
        foodSecurity: 0.5,
        transport: 0.5,
        industry: 0.5,
        education: 0.5,
        security: 0.6,
        housing: 0.5,
      },
      tier: seed.tier,
      specialization: null,
      buildings,
      constructionQueue: [],
      policy: "balanced",
      stability: 0.6,
      isCoastal: seed.isCoastal,
      hasRail: seed.hasRail,
      monthsAtTier: 0,
      _neighbours: [],
    };
  });

  // Resolve trade neighbours from the network.
  const byProvince = new Map(
    settlements.map((settlement) => [settlement.provinceId, settlement]),
  );
  const withNeighbours = settlements.map((settlement) => {
    const neighbours: SettlementState[] = [];
    for (const edge of network.edges) {
      if (edge.fromProvinceId === settlement.provinceId) {
        const other = byProvince.get(edge.toProvinceId);
        if (other) neighbours.push(other);
      } else if (edge.toProvinceId === settlement.provinceId) {
        const other = byProvince.get(edge.fromProvinceId);
        if (other) neighbours.push(other);
      }
    }
    return { ...settlement, _neighbours: neighbours };
  });

  // Depots: one per major settlement with military or transport focus.
  const depots: SupplyDepot[] = withNeighbours
    .filter(
      (settlement) =>
        settlement.tier >= 2 ||
        settlement.buildings.some(
          (building) =>
            building.typeId === "military-depot" ||
            building.typeId === "barracks",
        ),
    )
    .map((settlement, index) => ({
      id: `depot-${settlement.id}`,
      settlementId: settlement.id,
      nationId: settlement.nationId,
      provinceId: settlement.provinceId,
      stockpile: {
        food: 200,
        materials: 100,
        industrial: 50,
        fuel: 80,
        military: 150,
        medical: 30,
      },
      capacity: 2000,
      throughput: 200,
      level: settlement.tier >= 3 ? 2 : 1,
    }));

  return {
    scenarioId: LOW_COUNTRIES_SCENARIO.id,
    month: 0,
    tick: 0,
    settlements: withNeighbours,
    depots,
    shipments: [],
    network,
    policies: Object.fromEntries(
      withNeighbours.map((settlement) => [settlement.id, "balanced" as const]),
    ),
  };
}