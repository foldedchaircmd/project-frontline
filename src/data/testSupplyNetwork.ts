import { createSupplyState, type SupplyEdge, type SupplyNodeInput } from "../sim/supply";
import { testTheatre } from "./testTheatre";

// Synthetic logistics fixture only; these routes are not historical infrastructure.
const nodes: readonly SupplyNodeInput[] = [
  { id: "west-city", provinceId: "p01", factionId: "west", kind: "city", initialStoredSupply: 0, storageCapacity: 240, source: { initialStock: 900, stockCapacity: 1200, dispatchCapacityPerTick: 100, productionPerTick: 6, constructionPointsPerTick: 1 } },
  { id: "west-north", provinceId: "p02", factionId: "west", kind: "junction", initialStoredSupply: 0, storageCapacity: 160 },
  { id: "east-west", provinceId: "p03", factionId: "east", kind: "junction", initialStoredSupply: 0, storageCapacity: 160 },
  { id: "east-pass", provinceId: "p04", factionId: "east", kind: "junction", initialStoredSupply: 0, storageCapacity: 160 },
  { id: "west-depot", provinceId: "p05", factionId: "west", kind: "depot", initialStoredSupply: 0, storageCapacity: 240, source: { initialStock: 1200, stockCapacity: 1500, dispatchCapacityPerTick: 120, restockTarget: 500 } },
  { id: "west-meadow", provinceId: "p06", factionId: "west", kind: "junction", initialStoredSupply: 0, storageCapacity: 180 },
  { id: "east-field", provinceId: "p07", factionId: "east", kind: "junction", initialStoredSupply: 0, storageCapacity: 180 },
  { id: "east-port", provinceId: "p08", factionId: "east", kind: "port", initialStoredSupply: 0, storageCapacity: 240, source: { initialStock: 1200, stockCapacity: 1500, dispatchCapacityPerTick: 120 } },
  { id: "west-south", provinceId: "p09", factionId: "west", kind: "junction", initialStoredSupply: 0, storageCapacity: 160 },
  { id: "west-ridge", provinceId: "p10", factionId: "west", kind: "junction", initialStoredSupply: 0, storageCapacity: 160 },
  { id: "east-flats", provinceId: "p11", factionId: "east", kind: "junction", initialStoredSupply: 0, storageCapacity: 160 },
  { id: "east-wood", provinceId: "p12", factionId: "east", kind: "junction", initialStoredSupply: 0, storageCapacity: 160 },
];

const edge = (
  id: string, fromNodeId: string, toNodeId: string,
  mode: "road" | "rail", distanceKm: number, travelTicks: number, capacityPerTick: number,
): SupplyEdge => ({
  id, fromNodeId, toNodeId, mode, distanceKm, travelTicks, capacityPerTick,
  damagePercent: 0, interdictionPercent: 0,
});

const edges: readonly SupplyEdge[] = [
  edge("west-rail-city-depot", "west-city", "west-depot", "rail", 118, 3, 100),
  edge("west-road-depot-meadow", "west-depot", "west-meadow", "road", 42, 2, 70),
  edge("west-road-meadow-north", "west-meadow", "west-north", "road", 68, 2, 55),
  edge("west-road-meadow-ridge", "west-meadow", "west-ridge", "road", 82, 3, 55),
  edge("west-road-ridge-south", "west-ridge", "west-south", "road", 57, 2, 45),
  edge("west-road-south-depot", "west-south", "west-depot", "road", 61, 2, 45),
  edge("east-rail-port-field", "east-port", "east-field", "rail", 64, 2, 100),
  edge("east-road-field-flats", "east-field", "east-flats", "road", 59, 2, 60),
  edge("east-road-flats-wood", "east-flats", "east-wood", "road", 74, 3, 50),
  edge("east-road-field-pass", "east-field", "east-pass", "road", 91, 3, 50),
  edge("east-road-pass-west", "east-pass", "east-west", "road", 48, 2, 45),
];
export const testSupplyState = createSupplyState(testTheatre, nodes, edges, {
  west: 10,
  east: 10,
});
