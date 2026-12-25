/**
 * Authoritative types for the Project Frontline living-world simulation.
 *
 * Everything here is pure data + plain TypeScript (no DOM, no client
 * dependencies, no host APIs beyond the standard library). The same types are
 * used by the deterministic simulation, the renderer snapshot, and the tests.
 *
 * All state is immutable: every update returns a new object. There is no
 * hidden state inside UI components.
 */

/** Deterministic resource categories traded and stored by settlements. */
export type ResourceType =
  | "food"
  | "materials"
  | "industrial"
  | "fuel"
  | "military"
  | "medical";

export const RESOURCE_TYPES: readonly ResourceType[] = [
  "food",
  "materials",
  "industrial",
  "fuel",
  "military",
  "medical",
] as const;

export type ResourceStock = Readonly<Record<ResourceType, number>>;

/** A development tier; 0 is the smallest community, 4 the largest hub. */
export type DevelopmentTier = 0 | 1 | 2 | 3 | 4;

/** A settlement's economic identity, chosen from its real circumstances. */
export type Specialization =
  | "agricultural"
  | "commercial"
  | "industrial"
  | "administrative"
  | "military"
  | "academic"
  | "logistics"
  | "aviation";

/** A player development policy influencing the autonomous planner. */
export type DevelopmentPolicy =
  | "balanced"
  | "trade"
  | "agriculture"
  | "industry"
  | "military"
  | "fortification"
  | "education"
  | "transport";

/** Building families; each maps to a distinct pixel-art sprite. */
export type BuildingFamily =
  | "community"
  | "agriculture"
  | "commerce"
  | "industry"
  | "transport"
  | "military"
  | "education"
  | "advanced";

/** A building catalogue entry. */
export interface BuildingType {
  readonly id: string;
  readonly name: string;
  readonly family: BuildingFamily;
  /** Construction cost in settlement resources. */
  readonly cost: ResourceStock;
  /** Construction time in monthly simulation periods. */
  readonly buildMonths: number;
  /** Workforce required during construction and upkeep. */
  readonly workforce: number;
  /** Monthly upkeep cost (positive = consumes resources). */
  readonly upkeep: ResourceStock;
  /** Population threshold below which the building is not eligible. */
  readonly minPopulation: number;
  /** Minimum prosperity (0-100) required. */
  readonly minProsperity: number;
  /** Minimum development tier required. */
  readonly minTier: DevelopmentTier;
  /** Geographic restriction. */
  readonly requires?: "coast" | "flat" | "rail" | "none";
  /** True for strategic/military infrastructure that needs policy backing. */
  readonly strategic?: boolean;
}

/** A building instance inside a settlement. */
export interface Building {
  readonly typeId: string;
  readonly level: number;
  /** Months of construction remaining; 0 means complete. */
  readonly monthsRemaining: number;
  /** Paused while essential resources are unavailable. */
  readonly paused: boolean;
}

/** A construction project in a settlement's queue. */
export interface ConstructionProject {
  readonly id: string;
  readonly typeId: string;
  readonly monthsRemaining: number;
  readonly totalMonths: number;
  /** Resources already committed. */
  readonly committed: ResourceStock;
  /** True when construction cannot progress (missing resources). */
  readonly paused: boolean;
}

/** Prosperity factors, each 0-1; the weighted total is the prosperity score. */
export interface ProsperityFactors {
  readonly trade: number;
  readonly foodSecurity: number;
  readonly transport: number;
  readonly industry: number;
  readonly education: number;
  readonly security: number;
  readonly housing: number;
}

export interface ProsperityWeights {
  readonly trade: number;
  readonly foodSecurity: number;
  readonly transport: number;
  readonly industry: number;
  readonly education: number;
  readonly security: number;
  readonly housing: number;
}

export const DEFAULT_PROSPERITY_WEIGHTS: ProsperityWeights = {
  trade: 0.25,
  foodSecurity: 0.15,
  transport: 0.15,
  industry: 0.15,
  education: 0.1,
  security: 0.1,
  housing: 0.1,
};

/** A settlement's full authoritative state. */
export interface SettlementState {
  readonly id: string;
  readonly name: string;
  readonly nationId: string;
  readonly provinceId: string;
  /** Geographic coordinates (longitude/latitude). */
  readonly longitude: number;
  readonly latitude: number;
  readonly population: number;
  readonly manpower: number;
  readonly employment: number;
  readonly housingCapacity: number;
  readonly foodStock: number;
  readonly resources: ResourceStock;
  /** Actual food/materials traded during the most recent economic period. */
  readonly tradeVolume: number;
  readonly prosperity: number;
  readonly prosperityFactors: ProsperityFactors;
  readonly tier: DevelopmentTier;
  readonly specialization: Specialization | null;
  readonly buildings: readonly Building[];
  readonly constructionQueue: readonly ConstructionProject[];
  readonly policy: DevelopmentPolicy;
  readonly stability: number;
  readonly isCoastal: boolean;
  readonly hasRail: boolean;
  /** Months since the tier last changed; used to require sustained conditions. */
  readonly monthsAtTier: number;
  /**
   * Trade-neighbour settlement states, resolved by the world builder from the
   * transport network. Read-only mirror used by the economic trade pass; the
   * authoritative copy lives in the world's settlements array.
   */
  readonly _neighbours: readonly SettlementState[];
}

/** A supply depot (military storage + throughput) at a settlement. */
export interface SupplyDepot {
  readonly id: string;
  readonly settlementId: string;
  readonly nationId: string;
  readonly provinceId: string;
  readonly stockpile: ResourceStock;
  readonly capacity: number;
  readonly throughput: number;
  readonly level: number;
}

/** A moving supply shipment (truck or train). */
export interface SupplyShipment {
  readonly id: string;
  readonly mode: "truck" | "train";
  readonly nationId: string;
  readonly fromSettlementId: string;
  readonly toSettlementId: string;
  readonly cargo: ResourceStock;
  /** Province-path route; index 0 is origin, last is destination. */
  readonly route: readonly string[];
  readonly routeIndex: number;
  /** Progress 0-1 along the current leg. */
  readonly progress: number;
  readonly totalProgress: number;
  readonly capacity: number;
  readonly disrupted: boolean;
  readonly delivered: boolean;
}

/** A regiment's supply state. */
export interface RegimentSupply {
  readonly condition: number; // 0-100
  readonly supplies: ResourceStock;
  readonly required: ResourceStock;
  readonly sourceDepotId: string | null;
  readonly incoming: readonly string[]; // shipment ids
  readonly shortage: boolean;
  readonly supplyDays: number;
}

/** A shipment leg (edge) on the transportation network. */
export interface NetworkEdge {
  readonly fromProvinceId: string;
  readonly toProvinceId: string;
  readonly mode: "road" | "rail";
  readonly distance: number;
  readonly capacity: number;
  readonly used: number;
  readonly disrupted: boolean;
}

/** A province-node in the transportation network. */
export interface NetworkNode {
  readonly provinceId: string;
  readonly x: number;
  readonly y: number;
  readonly hasRail: boolean;
  readonly isCoastal: boolean;
}

export interface TransportNetwork {
  readonly nodes: readonly NetworkNode[];
  readonly edges: readonly NetworkEdge[];
}

/** The complete authoritative living world. */
export interface LivingWorld {
  readonly scenarioId: string;
  readonly month: number;
  readonly tick: number;
  readonly settlements: readonly SettlementState[];
  readonly depots: readonly SupplyDepot[];
  readonly shipments: readonly SupplyShipment[];
  readonly network: TransportNetwork;
  readonly policies: Readonly<Record<string, DevelopmentPolicy>>;
}

/** A shipment that has been created by the logistics planner. */
export interface CreatedShipment {
  readonly shipment: SupplyShipment;
  readonly world: LivingWorld;
}
