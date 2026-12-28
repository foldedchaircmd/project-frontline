import { describe, expect, it } from "vitest";
import { testFormationState } from "../src/data/testFormations";
import { testTheatre } from "../src/data/testTheatre";
import { testSupplyState } from "../src/data/testSupplyNetwork";
import {
  buildForwardDepot, createSupplyState, getAdjacentSupplyNodeIds,
  getBuildableDepotProvinceIds, getConvoyRaidLoss, getDeterministicRaidRoll,
  getEffectiveSupplyCapacity, getFormationSupplyPriority, getSupplyEdgeRaidRisk,
  relocateForwardDepot, repairSupplyEdge, setFormationSupplyPriority,
  setSupplyEdgeCondition, setSupplyEdgeSecurity, stepSupplyNetwork,
  type SupplyEdge, type SupplyNodeInput,
} from "../src/sim/supply";
import { issueAdvanceOrder, stepInfantryFormations } from "../src/sim/formation";

const node = (
  id: string, provinceId: string, factionId: string,
  initialStoredSupply = 0, source?: SupplyNodeInput["source"],
): SupplyNodeInput => ({
  id, provinceId, factionId, kind: source ? "depot" : "junction",
  initialStoredSupply, storageCapacity: 160, source,
});
const edge = (
  id: string, fromNodeId: string, toNodeId: string,
  overrides: Partial<SupplyEdge> = {},
): SupplyEdge => ({
  id, fromNodeId, toNodeId, mode: "road", distanceKm: 50, travelTicks: 2,
  capacityPerTick: 80, damagePercent: 0, interdictionPercent: 0, ...overrides,
});

describe("supply network validation and controls", () => {
  it("creates road and rail routes from a city, depot and port", () => {
    expect(testSupplyState.nodes).toHaveLength(11);
    expect(testSupplyState.edges.some((item) => item.mode === "rail")).toBe(true);
    expect(testSupplyState.edges.some((item) => item.mode === "road")).toBe(true);
    expect(testSupplyState.nodes.filter((item) => item.source).map((item) => item.kind))
      .toEqual(["city", "depot", "port"]);
  });
  it("rejects hostile-controlled and unknown infrastructure connections", () => {
    expect(() => createSupplyState(testTheatre, [
      node("west", "p05", "west"), node("east", "p07", "east"),
    ], [edge("cross-front", "west", "east")])).toThrow("cannot cross a hostile-controlled node");
    expect(() => createSupplyState(testTheatre, [
      node("west", "p05", "west"),
    ], [edge("missing", "west", "not-there")])).toThrow("unknown node");
  });
  it("rejects duplicate province nodes and invalid source stocks", () => {
    expect(() => createSupplyState(testTheatre, [
      node("one", "p05", "west"), node("two", "p05", "west"),
    ], [])).toThrow("only one supply node");
    expect(() => createSupplyState(testTheatre, [
      node("depot", "p05", "west", 0, {
        initialStock: 200, stockCapacity: 100, dispatchCapacityPerTick: 20,
      }),
    ], [])).toThrow(RangeError);
  });
  it("combines damage and interdiction when calculating route throughput", () => {
    const damaged = edge("damaged", "a", "b", {
      capacityPerTick: 80, damagePercent: 50, interdictionPercent: 50,
    });
    expect(getEffectiveSupplyCapacity(damaged)).toBe(20);
    expect(getEffectiveSupplyCapacity({ ...damaged, damagePercent: 100 })).toBe(0);
  });
  it("changes route condition and formation priorities immutably", () => {
    const damaged = setSupplyEdgeCondition(testSupplyState, "west-road-depot-meadow", {
      damagePercent: 40, interdictionPercent: 25,
    });
    expect(testSupplyState.edges[1]).toMatchObject({ damagePercent: 0, interdictionPercent: 0 });
    expect(damaged.edges[1]).toMatchObject({ damagePercent: 40, interdictionPercent: 25 });
    const prioritised = setFormationSupplyPriority(testSupplyState, "west-infantry-1", 3);
    expect(getFormationSupplyPriority(prioritised, "west-infantry-1")).toBe(3);
    expect(getFormationSupplyPriority(testSupplyState, "west-infantry-1")).toBe(2);
  });
});

describe("automatic supply distribution", () => {
  it("dispatches a convoy automatically and waits for its travel time", () => {
    const supply = createSupplyState(testTheatre, [
      node("depot", "p05", "west", 0, {
        initialStock: 200, stockCapacity: 300, dispatchCapacityPerTick: 60,
      }),
      node("field", "p06", "west"),
    ], [edge("road", "depot", "field", { travelTicks: 2 })]);
    const formation = testFormationState.formations.find((item) => item.id === "west-infantry-1");
    expect(formation).toBeDefined();
    if (!formation) return;
    const first = stepSupplyNetwork(supply, [formation], 1);
    expect(first.shipments[0]).toMatchObject({
      originNodeId: "depot", destinationNodeId: "field", amount: 36,
      remainingTravelTicks: 2, routeNodeIds: ["depot", "field"],
    });
    expect(first.reports[formation.id]).toMatchObject({
      deliveredUnits: 0, coveragePercent: 0, readinessPercent: 98,
    });
    const second = stepSupplyNetwork(first, [formation], 2);
    expect(second.shipments[0]?.remainingTravelTicks).toBe(1);
    const third = stepSupplyNetwork(second, [formation], 3);
    expect(third.reports[formation.id]).toMatchObject({
      requestedUnits: 12, deliveredUnits: 12, coveragePercent: 100,
      reserveUnits: 24, readinessPercent: 97,
    });
    expect(supply.nodes[1]?.storedSupply).toBe(0);
  });
  it("limits convoy tonnage by damage and interdiction", () => {
    const supply = createSupplyState(testTheatre, [
      node("depot", "p05", "west", 0, {
        initialStock: 200, stockCapacity: 300, dispatchCapacityPerTick: 80,
      }),
      node("field", "p06", "west"),
    ], [edge("road", "depot", "field", {
      capacityPerTick: 80, damagePercent: 50, interdictionPercent: 50,
    })]);
    const formation = testFormationState.formations.find((item) => item.id === "west-infantry-1");
    expect(formation).toBeDefined();
    if (!formation) return;
    expect(stepSupplyNetwork(supply, [formation], 1).shipments[0]?.amount).toBe(20);
  });
  it("chooses the fastest route and then the shortest equal-time distance", () => {
    const supply = createSupplyState(testTheatre, [
      node("depot", "p05", "west", 0, {
        initialStock: 200, stockCapacity: 300, dispatchCapacityPerTick: 60,
      }),
      node("north", "p02", "west"), node("field", "p06", "west"),
    ], [
      edge("slow-direct", "depot", "field", { travelTicks: 3, distanceKm: 70 }),
      edge("fast-a", "depot", "north", { travelTicks: 1, distanceKm: 55 }),
      edge("fast-b", "north", "field", { travelTicks: 1, distanceKm: 55 }),
    ]);
    const formation = testFormationState.formations.find((item) => item.id === "west-infantry-1");
    expect(formation).toBeDefined();
    if (!formation) return;
    const result = stepSupplyNetwork(supply, [formation], 1);
    expect(result.shipments[0]?.routeNodeIds).toEqual(["depot", "north", "field"]);
    expect(result.shipments[0]?.distanceKm).toBe(110);
  });
  it("uses priority for formations sharing a limited local stockpile", () => {
    const supply = setFormationSupplyPriority(
      createSupplyState(testTheatre, [node("field", "p06", "west", 10)], []), "high", 3,
    );
    const formations = [
      { id: "low", factionId: "west", provinceId: "p06", personnel: 600 },
      { id: "high", factionId: "west", provinceId: "p06", personnel: 600 },
    ];
    const result = stepSupplyNetwork(supply, formations, 1);
    expect(result.reports.high?.deliveredUnits).toBe(8);
    expect(result.reports.low?.deliveredUnits).toBe(2);
  });
  it("produces identical results from identical network and formation inputs", () => {
    const run = () => stepSupplyNetwork(testSupplyState, testFormationState.formations, 1);
    expect(run()).toEqual(run());
  });
  it("halts an advance when delivery or readiness is critically low", () => {
    const advancing = issueAdvanceOrder(testFormationState, testTheatre, "west-infantry-1", "p05");
    const starved = { "west-infantry-1": {
      formationId: "west-infantry-1", provinceId: "p06", requestedUnits: 12,
      deliveredUnits: 0, coveragePercent: 0, reserveUnits: 0, readinessPercent: 60,
    }};
    expect(stepInfantryFormations(advancing, testTheatre, starved).formations[0])
      .toMatchObject({ provinceId: "p06", movementProgressTicks: 0 });
    const exhausted = { "west-infantry-1": {
      ...starved["west-infantry-1"]!, coveragePercent: 100, readinessPercent: 10,
    }};
    expect(stepInfantryFormations(advancing, testTheatre, exhausted).formations[0])
      .toMatchObject({ provinceId: "p06", movementProgressTicks: 0 });
  });
});


const constructionNetwork = createSupplyState(testTheatre, [
  {
    id: "west-city", provinceId: "p01", factionId: "west", kind: "city",
    initialStoredSupply: 0, storageCapacity: 240,
    source: {
      initialStock: 500, stockCapacity: 800, dispatchCapacityPerTick: 100,
      productionPerTick: 6, constructionPointsPerTick: 1,
    },
  },
  node("west-north", "p02", "west"),
  node("west-depot", "p05", "west", 0, {
    initialStock: 300, stockCapacity: 600, dispatchCapacityPerTick: 80,
  }),
  node("west-meadow", "p06", "west"),
  node("west-south", "p09", "west"),
], [
  edge("west-rail", "west-city", "west-depot", { mode: "rail" }),
  edge("west-road-meadow", "west-depot", "west-meadow"),
  edge("west-road-south", "west-meadow", "west-south"),
], { west: 10 });

describe("city production and engineering works", () => {
  it("replenishes city stock and generates engineering points up to configured limits", () => {
    const cityOnly = createSupplyState(testTheatre, [
      {
        id: "city", provinceId: "p01", factionId: "west", kind: "city",
        initialStoredSupply: 0, storageCapacity: 100,
        source: {
          initialStock: 95, stockCapacity: 100, dispatchCapacityPerTick: 20,
          productionPerTick: 10, constructionPointsPerTick: 2,
        },
      },
    ], [], { west: 3 });
    const next = stepSupplyNetwork(cityOnly, [], 1);
    expect(next.nodes[0]?.source).toMatchObject({ stock: 100 });
    expect(next.engineeringPointsByFaction.west).toBe(5);
    const capped = stepSupplyNetwork(next, [], 2);
    expect(capped.nodes[0]?.source).toMatchObject({ stock: 100 });
    expect(capped.engineeringPointsByFaction.west).toBe(7);
  });

  it("lists only empty friendly provinces connected to a friendly supply node", () => {
    const provinces = getBuildableDepotProvinceIds(constructionNetwork, testTheatre, "west");
    expect(provinces).toEqual(["p10"]);
    expect(getAdjacentSupplyNodeIds(constructionNetwork, testTheatre, "p10", "west"))
      .toEqual(["west-meadow", "west-south"]);
    expect(getBuildableDepotProvinceIds(constructionNetwork, testTheatre, "east")).toEqual([]);
  });

  it("builds a forward depot with a new road link and spends industrial works points", () => {
    const built = buildForwardDepot(constructionNetwork, testTheatre, {
      id: "forward-depot-p10",
      factionId: "west",
      provinceId: "p10",
      connectedNodeId: "west-meadow",
      initialStock: 30,
    });
    expect(built.nodes.find((item) => item.id === "forward-depot-p10"))
      .toMatchObject({ kind: "depot", provinceId: "p10", source: { stock: 30 } });
    expect(built.edges.find((item) => item.id === "depot-road-forward-depot-p10"))
      .toMatchObject({ fromNodeId: "west-meadow", toNodeId: "forward-depot-p10", mode: "road" });
    expect(built.engineeringPointsByFaction.west).toBe(5);
    expect(constructionNetwork.nodes.some((item) => item.id === "forward-depot-p10")).toBe(false);
  });

  it("rejects hostile, occupied or unconnected depot sites without changing state", () => {
    expect(() => buildForwardDepot(constructionNetwork, testTheatre, {
      id: "hostile", factionId: "west", provinceId: "p11", connectedNodeId: "west-meadow",
    })).toThrow("friendly territory");
    expect(() => buildForwardDepot(constructionNetwork, testTheatre, {
      id: "occupied", factionId: "west", provinceId: "p06", connectedNodeId: "west-meadow",
    })).toThrow("already occupies");
    expect(() => buildForwardDepot(constructionNetwork, testTheatre, {
      id: "isolated", factionId: "west", provinceId: "p10", connectedNodeId: "west-city",
    })).toThrow("reciprocal friendly province border");
    expect(constructionNetwork.engineeringPointsByFaction.west).toBe(10);
  });

  it("relocates a depot while preserving the transport links at its former site", () => {
    const before = createSupplyState(testTheatre, [
      node("city", "p01", "west"),
      node("depot", "p05", "west", 0, {
        initialStock: 80, stockCapacity: 200, dispatchCapacityPerTick: 30,
      }),
      node("junction", "p06", "west"),
      node("south", "p09", "west"),
    ], [
      edge("rail", "city", "depot", { mode: "rail" }),
      edge("road-one", "depot", "junction"),
      edge("road-two", "depot", "south"),
    ], { west: 10 });
    const moved = relocateForwardDepot(before, testTheatre, {
      depotNodeId: "depot", destinationProvinceId: "p10", connectedNodeId: "junction",
    });
    expect(moved.nodes.find((item) => item.id === "depot"))
      .toMatchObject({ kind: "depot", provinceId: "p10", source: { stock: 80 } });
    expect(moved.nodes.find((item) => item.id === "junction-p05"))
      .toMatchObject({ kind: "junction", provinceId: "p05", source: null });
    expect(moved.edges.find((item) => item.id === "rail"))
      .toMatchObject({ fromNodeId: "city", toNodeId: "junction-p05", mode: "rail" });
    expect(moved.edges.find((item) => item.id === "road-one"))
      .toMatchObject({ fromNodeId: "junction-p05", toNodeId: "junction" });
    expect(moved.engineeringPointsByFaction.west).toBe(7);
  });

  it("prevents relocating a depot while a convoy is using it", () => {
    const withConvoy = {
      ...testSupplyState,
      shipments: [{
        id: "convoy-1", factionId: "west", originNodeId: "west-depot",
        destinationNodeId: "west-meadow", routeNodeIds: ["west-depot", "west-meadow"],
        routeEdgeIds: ["west-road-depot-meadow"], amount: 10, distanceKm: 42,
        totalTravelTicks: 2, remainingTravelTicks: 1, createdAtTick: 1,
      }],
    };
    expect(() => relocateForwardDepot(withConvoy, testTheatre, {
      depotNodeId: "west-depot", destinationProvinceId: "p10", connectedNodeId: "west-meadow",
    })).toThrow("while a convoy is using its route");
  });

  it("repairs structural damage without removing enemy interdiction", () => {
    const damaged = setSupplyEdgeCondition(testSupplyState, "west-road-depot-meadow", {
      damagePercent: 60, interdictionPercent: 30,
    });
    const repaired = repairSupplyEdge(damaged, "west", "west-road-depot-meadow");
    expect(repaired.edges.find((item) => item.id === "west-road-depot-meadow"))
      .toMatchObject({ damagePercent: 35, interdictionPercent: 30 });
    expect(repaired.engineeringPointsByFaction.west).toBe(8);
    expect(damaged.edges.find((item) => item.id === "west-road-depot-meadow"))
      .toMatchObject({ damagePercent: 60, interdictionPercent: 30 });
  });

  it("delivers cargo into a depot source so it can be forwarded later", () => {
    const network = createSupplyState(testTheatre, [
      node("city", "p05", "west", 0, {
        initialStock: 100, stockCapacity: 200, dispatchCapacityPerTick: 60,
      }),
      node("depot", "p06", "west", 0, {
        initialStock: 0, stockCapacity: 200, dispatchCapacityPerTick: 60,
      }),
      node("front", "p09", "west"),
    ], [
      edge("city-depot", "city", "depot"),
      edge("depot-front", "depot", "front"),
    ], { west: 10 });
    const formation = { id: "test", factionId: "west", provinceId: "p09", personnel: 900 };
    const first = stepSupplyNetwork(network, [formation], 1);
    expect(first.shipments.some((shipment) => shipment.destinationNodeId === "depot")).toBe(true);
  });
});


describe("forward depot replenishment chain", () => {
  it("restocks a forward depot automatically and makes its stock available for onward delivery", () => {
    const network = createSupplyState(testTheatre, [
      {
        id: "city", provinceId: "p05", factionId: "west", kind: "city",
        initialStoredSupply: 0, storageCapacity: 100,
        source: {
          initialStock: 180, stockCapacity: 240, dispatchCapacityPerTick: 100,
          productionPerTick: 0, constructionPointsPerTick: 0,
        },
      },
      {
        id: "depot", provinceId: "p06", factionId: "west", kind: "depot",
        initialStoredSupply: 0, storageCapacity: 80,
        source: {
          initialStock: 0, stockCapacity: 160, dispatchCapacityPerTick: 80,
          restockTarget: 80,
        },
      },
      { id: "front", provinceId: "p09", factionId: "west", kind: "junction",
        initialStoredSupply: 0, storageCapacity: 100 },
    ], [
      edge("city-depot", "city", "depot", { travelTicks: 1, capacityPerTick: 80 }),
      edge("depot-front", "depot", "front", { travelTicks: 1, capacityPerTick: 80 }),
    ], { west: 10 });

    const formation = { id: "front-regiment", factionId: "west", provinceId: "p09", personnel: 900 };
    const first = stepSupplyNetwork(network, [formation], 1);
    expect(first.shipments.some((item) => item.destinationNodeId === "depot")).toBe(true);
    const second = stepSupplyNetwork(first, [formation], 2);
    expect(second.nodes.find((item) => item.id === "depot")?.source?.stock).toBe(44);
    expect(second.shipments.some((item) => item.originNodeId === "depot")).toBe(true);
  });
});


describe("convoy security and deterministic raids", () => {
  it("reduces raid risk with escort security without restoring interdicted throughput", () => {
    const interdicted = setSupplyEdgeCondition(testSupplyState, "west-road-depot-meadow", {
      interdictionPercent: 40,
    });
    const escorted = setSupplyEdgeSecurity(interdicted, "west-road-depot-meadow", 75);
    const before = interdicted.edges.find((item) => item.id === "west-road-depot-meadow")!;
    const after = escorted.edges.find((item) => item.id === "west-road-depot-meadow")!;
    expect(getSupplyEdgeRaidRisk(before)).toBe(40);
    expect(getSupplyEdgeRaidRisk(after)).toBe(10);
    expect(getEffectiveSupplyCapacity(after)).toBe(getEffectiveSupplyCapacity(before));
    expect(before.securityPercent).toBe(0);
  });

  it("uses stable shipment, route and tick identifiers for raid rolls", () => {
    expect(getDeterministicRaidRoll("convoy-a", "road-a", 5))
      .toBe(getDeterministicRaidRoll("convoy-a", "road-a", 5));
    expect(getDeterministicRaidRoll("convoy-a", "road-a", 5))
      .not.toBe(getDeterministicRaidRoll("convoy-a", "road-a", 6));
    expect(getConvoyRaidLoss(40)).toBe(10);
    expect(getConvoyRaidLoss(1)).toBe(1);
    expect(getConvoyRaidLoss(0)).toBe(0);
  });

  it("records general convoy losses before delivery", () => {
    const unsafe = setSupplyEdgeCondition(testSupplyState, "west-road-depot-meadow", {
      interdictionPercent: 100,
    });
    const shipment = {
      id: "convoy-raided", factionId: "west",
      originNodeId: "west-depot", destinationNodeId: "west-meadow",
      routeNodeIds: ["west-depot", "west-meadow"],
      routeEdgeIds: ["west-road-depot-meadow"],
      amount: 40, distanceKm: 42, totalTravelTicks: 2,
      remainingTravelTicks: 2, createdAtTick: 1,
    };
    const result = stepSupplyNetwork({ ...unsafe, shipments: [shipment] }, [], 2);
    expect(result.raidEvents).toContainEqual(expect.objectContaining({
      shipmentId: "convoy-raided", cargoKind: "general",
      edgeId: "west-road-depot-meadow", lostUnits: 10,
      remainingUnits: 30, raidRiskPercent: 100,
    }));
    expect(result.shipments[0]).toMatchObject({ amount: 30, remainingTravelTicks: 1 });
  });

  it("prevents raids on fully escorted roads but still applies interdiction capacity penalties", () => {
    const unsafe = setSupplyEdgeCondition(testSupplyState, "west-road-depot-meadow", {
      interdictionPercent: 100,
    });
    const secured = setSupplyEdgeSecurity(unsafe, "west-road-depot-meadow", 100);
    const shipment = {
      id: "convoy-escorted", factionId: "west",
      originNodeId: "west-depot", destinationNodeId: "west-meadow",
      routeNodeIds: ["west-depot", "west-meadow"],
      routeEdgeIds: ["west-road-depot-meadow"],
      amount: 40, distanceKm: 42, totalTravelTicks: 2,
      remainingTravelTicks: 2, createdAtTick: 1,
    };
    const result = stepSupplyNetwork({ ...secured, shipments: [shipment] }, [], 2);
    expect(result.raidEvents).toHaveLength(0);
    expect(result.shipments[0]?.amount).toBe(40);
    expect(getEffectiveSupplyCapacity(secured.edges.find((item) =>
      item.id === "west-road-depot-meadow",
    )!)).toBe(0);
  });
});
