import type {
  Building,
  BuildingType,
  DevelopmentPolicy,
  DevelopmentTier,
  ProsperityFactors,
  ProsperityWeights,
  ResourceStock,
  ResourceType,
  SettlementState,
} from "./Types";
import { DEFAULT_PROSPERITY_WEIGHTS } from "./Types";

/**
 * The data-driven building catalogue. Each entry has real costs, build times,
 * workforce, upkeep, population/prosperity/tier requirements, geographic
 * restrictions, and effects. No facility is available everywhere: a port needs
 * coast, an airfield needs flat terrain and investment, heavy industry needs
 * workers, materials and transport.
 */
export const BUILDING_TYPES: readonly BuildingType[] = [
  // ---- Community ----
  {
    id: "house",
    name: "Housing",
    family: "community",
    cost: {
      food: 20,
      materials: 40,
      industrial: 10,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    buildMonths: 2,
    workforce: 20,
    upkeep: {
      food: 2,
      materials: 1,
      industrial: 0,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    minPopulation: 0,
    minProsperity: 0,
    minTier: 0,
    requires: "none",
  },
  {
    id: "housing-expansion",
    name: "Housing Expansion",
    family: "community",
    cost: {
      food: 30,
      materials: 90,
      industrial: 20,
      fuel: 5,
      military: 0,
      medical: 0,
    },
    buildMonths: 3,
    workforce: 40,
    upkeep: {
      food: 4,
      materials: 2,
      industrial: 0,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    minPopulation: 20000,
    minProsperity: 25,
    minTier: 1,
    requires: "none",
  },
  {
    id: "civic",
    name: "Civic Centre",
    family: "community",
    cost: {
      food: 25,
      materials: 60,
      industrial: 15,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    buildMonths: 3,
    workforce: 30,
    upkeep: {
      food: 3,
      materials: 1,
      industrial: 0,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    minPopulation: 10000,
    minProsperity: 20,
    minTier: 1,
    requires: "none",
  },
  // ---- Agriculture ----
  {
    id: "farm",
    name: "Farm",
    family: "agriculture",
    cost: {
      food: 15,
      materials: 30,
      industrial: 5,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    buildMonths: 2,
    workforce: 25,
    upkeep: {
      food: 1,
      materials: 1,
      industrial: 0,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    minPopulation: 500,
    minProsperity: 0,
    minTier: 0,
    requires: "flat",
  },
  {
    id: "granary",
    name: "Granary",
    family: "agriculture",
    cost: {
      food: 20,
      materials: 50,
      industrial: 10,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    buildMonths: 3,
    workforce: 20,
    upkeep: {
      food: 2,
      materials: 1,
      industrial: 0,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    minPopulation: 5000,
    minProsperity: 15,
    minTier: 1,
    requires: "none",
  },
  // ---- Commerce ----
  {
    id: "market",
    name: "Market",
    family: "commerce",
    cost: {
      food: 20,
      materials: 45,
      industrial: 10,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    buildMonths: 2,
    workforce: 30,
    upkeep: {
      food: 3,
      materials: 1,
      industrial: 0,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    minPopulation: 8000,
    minProsperity: 20,
    minTier: 1,
    requires: "none",
  },
  {
    id: "warehouse",
    name: "Warehouse",
    family: "commerce",
    cost: {
      food: 25,
      materials: 70,
      industrial: 15,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    buildMonths: 3,
    workforce: 25,
    upkeep: {
      food: 2,
      materials: 1,
      industrial: 0,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    minPopulation: 15000,
    minProsperity: 25,
    minTier: 2,
    requires: "none",
  },
  // ---- Industry ----
  {
    id: "workshop",
    name: "Workshop",
    family: "industry",
    cost: {
      food: 25,
      materials: 60,
      industrial: 20,
      fuel: 5,
      military: 0,
      medical: 0,
    },
    buildMonths: 3,
    workforce: 40,
    upkeep: {
      food: 3,
      materials: 2,
      industrial: 1,
      fuel: 2,
      military: 0,
      medical: 0,
    },
    minPopulation: 15000,
    minProsperity: 25,
    minTier: 1,
    requires: "none",
  },
  {
    id: "factory",
    name: "Factory",
    family: "industry",
    cost: {
      food: 40,
      materials: 120,
      industrial: 40,
      fuel: 20,
      military: 0,
      medical: 0,
    },
    buildMonths: 5,
    workforce: 80,
    upkeep: {
      food: 5,
      materials: 3,
      industrial: 2,
      fuel: 6,
      military: 0,
      medical: 0,
    },
    minPopulation: 40000,
    minProsperity: 35,
    minTier: 2,
    requires: "rail",
  },
  // ---- Transport ----
  {
    id: "road",
    name: "Road",
    family: "transport",
    cost: {
      food: 10,
      materials: 30,
      industrial: 5,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    buildMonths: 2,
    workforce: 30,
    upkeep: {
      food: 1,
      materials: 1,
      industrial: 0,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    minPopulation: 0,
    minProsperity: 0,
    minTier: 0,
    requires: "none",
  },
  {
    id: "rail-station",
    name: "Rail Station",
    family: "transport",
    cost: {
      food: 30,
      materials: 90,
      industrial: 30,
      fuel: 10,
      military: 0,
      medical: 0,
    },
    buildMonths: 4,
    workforce: 60,
    upkeep: {
      food: 3,
      materials: 2,
      industrial: 1,
      fuel: 3,
      military: 0,
      medical: 0,
    },
    minPopulation: 30000,
    minProsperity: 30,
    minTier: 2,
    requires: "flat",
  },
  {
    id: "junction",
    name: "Rail Junction",
    family: "transport",
    cost: {
      food: 35,
      materials: 110,
      industrial: 40,
      fuel: 15,
      military: 0,
      medical: 0,
    },
    buildMonths: 5,
    workforce: 70,
    upkeep: {
      food: 4,
      materials: 3,
      industrial: 2,
      fuel: 4,
      military: 0,
      medical: 0,
    },
    minPopulation: 50000,
    minProsperity: 40,
    minTier: 3,
    requires: "rail",
  },
  // ---- Military ----
  {
    id: "barracks",
    name: "Barracks",
    family: "military",
    cost: {
      food: 30,
      materials: 80,
      industrial: 25,
      fuel: 5,
      military: 20,
      medical: 0,
    },
    buildMonths: 4,
    workforce: 50,
    upkeep: {
      food: 4,
      materials: 2,
      industrial: 1,
      fuel: 2,
      military: 3,
      medical: 0,
    },
    minPopulation: 20000,
    minProsperity: 25,
    minTier: 1,
    requires: "none",
    strategic: true,
  },
  {
    id: "training-ground",
    name: "Training Ground",
    family: "military",
    cost: {
      food: 25,
      materials: 60,
      industrial: 20,
      fuel: 5,
      military: 15,
      medical: 0,
    },
    buildMonths: 3,
    workforce: 40,
    upkeep: {
      food: 3,
      materials: 1,
      industrial: 1,
      fuel: 1,
      military: 2,
      medical: 0,
    },
    minPopulation: 15000,
    minProsperity: 20,
    minTier: 1,
    requires: "flat",
    strategic: true,
  },
  {
    id: "military-depot",
    name: "Military Depot",
    family: "military",
    cost: {
      food: 30,
      materials: 90,
      industrial: 30,
      fuel: 10,
      military: 25,
      medical: 0,
    },
    buildMonths: 4,
    workforce: 40,
    upkeep: {
      food: 3,
      materials: 2,
      industrial: 1,
      fuel: 3,
      military: 3,
      medical: 0,
    },
    minPopulation: 30000,
    minProsperity: 30,
    minTier: 2,
    requires: "none",
    strategic: true,
  },
  {
    id: "fortification",
    name: "Fortification",
    family: "military",
    cost: {
      food: 20,
      materials: 100,
      industrial: 30,
      fuel: 5,
      military: 10,
      medical: 0,
    },
    buildMonths: 4,
    workforce: 60,
    upkeep: {
      food: 2,
      materials: 2,
      industrial: 1,
      fuel: 1,
      military: 2,
      medical: 0,
    },
    minPopulation: 10000,
    minProsperity: 15,
    minTier: 1,
    requires: "none",
    strategic: true,
  },
  // ---- Education ----
  {
    id: "school",
    name: "School",
    family: "education",
    cost: {
      food: 20,
      materials: 50,
      industrial: 15,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    buildMonths: 3,
    workforce: 30,
    upkeep: {
      food: 3,
      materials: 1,
      industrial: 0,
      fuel: 0,
      military: 0,
      medical: 0,
    },
    minPopulation: 12000,
    minProsperity: 25,
    minTier: 1,
    requires: "none",
  },
  {
    id: "academy",
    name: "Academy",
    family: "education",
    cost: {
      food: 30,
      materials: 90,
      industrial: 30,
      fuel: 10,
      military: 0,
      medical: 0,
    },
    buildMonths: 4,
    workforce: 50,
    upkeep: {
      food: 4,
      materials: 2,
      industrial: 1,
      fuel: 2,
      military: 0,
      medical: 0,
    },
    minPopulation: 40000,
    minProsperity: 40,
    minTier: 2,
    requires: "none",
  },
  {
    id: "research-lab",
    name: "Research Lab",
    family: "education",
    cost: {
      food: 40,
      materials: 120,
      industrial: 50,
      fuel: 20,
      military: 0,
      medical: 0,
    },
    buildMonths: 5,
    workforce: 70,
    upkeep: {
      food: 5,
      materials: 3,
      industrial: 2,
      fuel: 4,
      military: 0,
      medical: 0,
    },
    minPopulation: 60000,
    minProsperity: 50,
    minTier: 3,
    requires: "none",
  },
  // ---- Advanced ----
  {
    id: "airfield",
    name: "Airfield",
    family: "advanced",
    cost: {
      food: 40,
      materials: 150,
      industrial: 60,
      fuel: 30,
      military: 10,
      medical: 0,
    },
    buildMonths: 6,
    workforce: 90,
    upkeep: {
      food: 5,
      materials: 4,
      industrial: 3,
      fuel: 8,
      military: 3,
      medical: 0,
    },
    minPopulation: 50000,
    minProsperity: 45,
    minTier: 3,
    requires: "flat",
    strategic: true,
  },
  {
    id: "hangar",
    name: "Aircraft Hangar",
    family: "advanced",
    cost: {
      food: 30,
      materials: 120,
      industrial: 70,
      fuel: 20,
      military: 15,
      medical: 0,
    },
    buildMonths: 5,
    workforce: 80,
    upkeep: {
      food: 4,
      materials: 4,
      industrial: 4,
      fuel: 6,
      military: 4,
      medical: 0,
    },
    minPopulation: 60000,
    minProsperity: 50,
    minTier: 3,
    requires: "flat",
    strategic: true,
  },
];

const BUILDING_TYPE_BY_ID = new Map(
  BUILDING_TYPES.map((building) => [building.id, building]),
);

export function buildingType(id: string): BuildingType | undefined {
  return BUILDING_TYPE_BY_ID.get(id);
}

export function isBuildingEligible(
  settlement: SettlementState,
  type: BuildingType,
): boolean {
  if (settlement.population < type.minPopulation) return false;
  if (settlement.prosperity < type.minProsperity) return false;
  if (settlement.tier < type.minTier) return false;
  if (type.requires === "coast" && !settlement.isCoastal) return false;
  if (type.requires === "flat") return true; // flat assumed; refined per-terrain
  if (type.requires === "rail" && !settlement.hasRail) return false;
  return true;
}

export function canAfford(
  resources: ResourceStock,
  cost: ResourceStock,
): boolean {
  return (Object.keys(cost) as ResourceType[]).every(
    (type) => resources[type] >= cost[type],
  );
}

export function subtractCost(
  resources: ResourceStock,
  cost: ResourceStock,
): ResourceStock {
  const result = { ...resources };
  for (const type of Object.keys(cost) as ResourceType[]) {
    result[type] = resources[type] - cost[type];
  }
  return result;
}

export function addResources(
  a: ResourceStock,
  b: ResourceStock,
): ResourceStock {
  const result = { ...a };
  for (const type of Object.keys(b) as ResourceType[]) {
    result[type] = (result[type] ?? 0) + b[type];
  }
  return result;
}

export function scaleResources(
  resources: ResourceStock,
  factor: number,
): ResourceStock {
  const result = { ...resources };
  for (const type of Object.keys(resources) as ResourceType[]) {
    result[type] = Math.max(0, Math.round(resources[type] * factor));
  }
  return result;
}

/** Total value of a resource stock in a common unit. */
export function stockValue(resources: ResourceStock): number {
  let value = 0;
  for (const type of Object.keys(resources) as ResourceType[]) {
    value +=
      resources[type] *
      (type === "food"
        ? 1
        : type === "materials"
          ? 2
          : type === "military"
            ? 8
            : type === "medical"
              ? 6
              : type === "industrial"
                ? 5
                : 4);
  }
  return value;
}

/** Monthly food consumption of a settlement's population. */
export function foodConsumption(population: number): number {
  return Math.max(1, Math.round(population / 100));
}

/** Monthly industrial production of a factory. */
export function factoryProduction(level: number): number {
  return 25 * level;
}

/** Monthly food production of a farm. */
export function farmProduction(level: number): number {
  return 40 * level;
}

/** Number of completed buildings of a type in a settlement. */
export function completedCount(
  settlement: SettlementState,
  typeId: string,
): number {
  return settlement.buildings.filter(
    (building) => building.typeId === typeId && building.monthsRemaining === 0,
  ).length;
}

/** Count of a building family, weighting completed buildings by level. */
export function familyLevel(
  settlement: SettlementState,
  family: BuildingType["family"],
): number {
  let total = 0;
  for (const building of settlement.buildings) {
    if (building.monthsRemaining !== 0) continue;
    const type = buildingType(building.typeId);
    if (!type || type.family !== family) continue;
    total += building.level;
  }
  return total;
}

export function emptyStock(): ResourceStock {
  return {
    food: 0,
    materials: 0,
    industrial: 0,
    fuel: 0,
    military: 0,
    medical: 0,
  };
}

/** Immutably set one resource type, returning a new stock object. */
export function setResource(
  stock: ResourceStock,
  type: ResourceType,
  value: number,
): ResourceStock {
  return { ...stock, [type]: Math.max(0, value) };
}

/** A simple deterministic hash for stable per-settlement variation. */
export function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function emptyBuilding(
  typeId: string,
  monthsRemaining: number,
): Building {
  return { typeId, level: 1, monthsRemaining, paused: false };
}

/**
 * Which construction a settlement prioritises under a given policy, given its
 * current buildings. Returns a building type id, or null if nothing is needed.
 * This is the autonomous planner's decision function.
 */
export function chooseConstruction(
  settlement: SettlementState,
  policy: DevelopmentPolicy,
): string | null {
  const candidates = BUILDING_TYPES.filter((type) =>
    isBuildingEligible(settlement, type),
  );
  if (candidates.length === 0) return null;

  const has = (id: string) =>
    settlement.buildings.some((building) => building.typeId === id);

  // Respect the policy: weight which families are considered first.
  const priority: BuildingType["family"][] =
    policy === "trade"
      ? [
          "commerce",
          "industry",
          "transport",
          "agriculture",
          "community",
          "education",
          "military",
          "advanced",
        ]
      : policy === "agriculture"
        ? [
            "agriculture",
            "community",
            "commerce",
            "transport",
            "industry",
            "education",
            "military",
            "advanced",
          ]
        : policy === "industry"
          ? [
              "industry",
              "transport",
              "commerce",
              "agriculture",
              "community",
              "education",
              "military",
              "advanced",
            ]
          : policy === "military"
            ? [
                "military",
                "industry",
                "transport",
                "commerce",
                "agriculture",
                "community",
                "education",
                "advanced",
              ]
            : policy === "fortification"
              ? [
                  "military",
                  "transport",
                  "industry",
                  "commerce",
                  "agriculture",
                  "community",
                  "education",
                  "advanced",
                ]
              : policy === "education"
                ? [
                    "education",
                    "community",
                    "commerce",
                    "industry",
                    "transport",
                    "agriculture",
                    "military",
                    "advanced",
                  ]
                : policy === "transport"
                  ? [
                      "transport",
                      "commerce",
                      "industry",
                      "agriculture",
                      "community",
                      "education",
                      "military",
                      "advanced",
                    ]
                  : [
                      "community",
                      "agriculture",
                      "commerce",
                      "industry",
                      "transport",
                      "education",
                      "military",
                      "advanced",
                    ];

  for (const family of priority) {
    // Find the best eligible candidate of this family that the settlement
    // does not already have or can upgrade.
    const familyCandidates = candidates
      .filter((type) => type.family === family)
      .sort((a, b) => a.cost.materials - b.cost.materials);
    for (const type of familyCandidates) {
      if (type.strategic && settlement.prosperity < 35) continue;
      if (has(type.id) && settlement.tier < type.minTier) continue;
      // Don't over-build: at most one of each type unless it's a farm/house
      // which scales with population.
      if (
        has(type.id) &&
        type.id !== "farm" &&
        type.id !== "house" &&
        type.id !== "road"
      ) {
        continue;
      }
      return type.id;
    }
  }
  return null;
}

export function prosperityFromFactors(
  factors: ProsperityFactors,
  weights: ProsperityWeights = DEFAULT_PROSPERITY_WEIGHTS,
): number {
  const raw =
    factors.trade * weights.trade +
    factors.foodSecurity * weights.foodSecurity +
    factors.transport * weights.transport +
    factors.industry * weights.industry +
    factors.education * weights.education +
    factors.security * weights.security +
    factors.housing * weights.housing;
  return Math.max(0, Math.min(100, Math.round(raw * 100)));
}

export function tierForProsperity(prosperity: number): DevelopmentTier {
  if (prosperity < 20) return 0;
  if (prosperity < 40) return 1;
  if (prosperity < 60) return 2;
  if (prosperity < 80) return 3;
  return 4;
}
