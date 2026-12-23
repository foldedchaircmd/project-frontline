import { describe, expect, it } from "vitest";
import { testFormationState } from "../src/data/testFormations";
import { testTheatre } from "../src/data/testTheatre";
import { testSupplyState } from "../src/data/testSupplyNetwork";
import {
  createSupplyState, getEffectiveSupplyCapacity, getFormationSupplyPriority,
  setFormationSupplyPriority, setSupplyEdgeCondition, stepSupplyNetwork,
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
    expect(testSupplyState.nodes).toHaveLength(12);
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
      reserveUnits: 24, readinessPercent: 99,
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
