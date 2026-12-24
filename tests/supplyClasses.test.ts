import { describe, expect, it } from "vitest";
import { testFormationState } from "../src/data/testFormations";
import { testSupplyState } from "../src/data/testSupplyNetwork";
import { testSupplyCommodityState } from "../src/data/testSupplyCommodities";
import {
  createSupplyCommodityState,
  getFormationCommodityDemand,
  mergeSupplyClassMovementReports,
  stepSupplyCommodities,
  type SupplyCommodityNodeInput,
  type SupplyQuantities,
} from "../src/sim/supplyClasses";
import { setSupplyEdgeCondition, setSupplyEdgeSecurity, stepSupplyNetwork } from "../src/sim/supply";

const z = (): SupplyQuantities => ({ food: 0, ammunition: 0, fuel: 0 });
const q = (food: number, ammunition: number, fuel: number): SupplyQuantities =>
  ({ food, ammunition, fuel });

describe("unit-specific supply classes", () => {
  it("gives infantry food and ammunition demand but no fuel requirement", () => {
    expect(getFormationCommodityDemand(900, "infantry")).toEqual(q(12, 6, 0));
  });

  it("gives motorized, armour and artillery distinct fuel/ammunition profiles", () => {
    expect(getFormationCommodityDemand(900, "motorized")).toEqual(q(12, 8, 10));
    expect(getFormationCommodityDemand(900, "armour")).toEqual(q(8, 17, 20));
    expect(getFormationCommodityDemand(900, "artillery")).toEqual(q(8, 20, 8));
  });

  it("validates commodity stocks, capacities and city-only production", () => {
    const invalid: SupplyCommodityNodeInput = {
      nodeId: "west-depot",
      initialStock: q(10, 10, 10),
      stockCapacity: q(20, 20, 20),
      productionPerTick: q(1, 0, 0),
    };
    expect(() => createSupplyCommodityState(testSupplyState, [invalid]))
      .toThrow("Only a city can autonomously produce");
    expect(() => createSupplyCommodityState(testSupplyState, [{
      ...invalid,
      productionPerTick: z(),
      initialStock: q(21, 0, 0),
    }])).toThrow("exceeds its capacity");
  });

  it("produces each city commodity independently and respects individual caps", () => {
    const state = createSupplyCommodityState(testSupplyState, [{
      nodeId: "west-city",
      initialStock: q(9, 98, 40),
      stockCapacity: q(10, 100, 100),
      productionPerTick: q(5, 5, 10),
    }]);
    const first = stepSupplyCommodities(state, testSupplyState, [], 1);
    const city = first.nodes.find((node) => node.nodeId === "west-city");
    expect(city?.stock).toEqual(q(10, 100, 50));
  });

  it("dispatches and delivers food separately from ammunition and fuel", () => {
    const state = createSupplyCommodityState(testSupplyState, [
      {
        nodeId: "west-city",
        initialStock: q(100, 100, 100),
        stockCapacity: q(200, 200, 200),
        productionPerTick: z(),
      },
    ]);
    const formation = { id: "front", factionId: "west", provinceId: "p06", personnel: 900 };
    const step1 = stepSupplyCommodities(state, testSupplyState, [formation], 1);
    const foodShipment = step1.shipments.find((item) => item.commodity === "food");
    const ammoShipment = step1.shipments.find((item) => item.commodity === "ammunition");
    expect(foodShipment?.destinationNodeId).toBe("west-meadow");
    expect(foodShipment?.amount).toBe(36);
    expect(ammoShipment?.amount).toBe(18);
    expect(step1.reports.front?.byCommodity.fuel).toMatchObject({
      requested: 0, delivered: 0, coveragePercent: 100,
    });
    let delivered = step1;
    for (let tick = 2; tick <= 6; tick += 1) {
      delivered = stepSupplyCommodities(delivered, testSupplyState, [formation], tick);
    }
    expect(delivered.reports.front?.byCommodity.food).toMatchObject({
      requested: 12, delivered: 12, coveragePercent: 100,
    });
    expect(delivered.reports.front?.byCommodity.ammunition.coveragePercent).toBe(100);
  });

  it("reserves commodity convoy capacity before general-store dispatch", () => {
    const formation = testFormationState.formations.find((item) => item.id === "west-infantry-1");
    expect(formation).toBeDefined();
    if (!formation) return;
    const result = stepSupplyNetwork(
      testSupplyState,
      [formation],
      1,
      [{ routeEdgeIds: ["west-road-depot-meadow"], amount: 50 }],
    );
    expect(result.shipments.find((shipment) =>
      shipment.routeEdgeIds.includes("west-road-depot-meadow"),
    )?.amount).toBe(20);
  });

  it("limits class convoy dispatch by remaining shared road and rail throughput", () => {
    const state = createSupplyCommodityState(testSupplyState, [{
      nodeId: "west-city",
      initialStock: q(80, 80, 80),
      stockCapacity: q(100, 100, 100),
      productionPerTick: z(),
    }]);
    const base = {
      ...testSupplyState,
      shipments: [{
        id: "base-convoy", factionId: "west", originNodeId: "west-depot",
        destinationNodeId: "west-meadow", routeNodeIds: ["west-depot", "west-meadow"],
        routeEdgeIds: ["west-road-depot-meadow"], amount: 50, distanceKm: 42,
        totalTravelTicks: 2, remainingTravelTicks: 2, createdAtTick: 1,
      }],
    };
    const result = stepSupplyCommodities(state, base, [
      { id: "limited", factionId: "west", provinceId: "p06", personnel: 900 },
    ], 2);
    expect(result.shipments.every((shipment) =>
      shipment.routeEdgeIds.every((edgeId) => {
        const used = result.shipments.filter((candidate) => candidate.routeEdgeIds.includes(edgeId))
          .reduce((sum, candidate) => sum + candidate.amount, 0);
        return used <= (testSupplyState.edges.find((edge) => edge.id === edgeId)?.capacityPerTick ?? 0) -
          50;
      }),
    )).toBe(true);
  });

  it("does not let an ammunition shortage stop infantry movement, but fuel shortage stops motorized movement", () => {
    const base = {
      "motorized": {
        formationId: "motorized", provinceId: "p06",
        requestedUnits: 1, deliveredUnits: 1, coveragePercent: 100,
        reserveUnits: 10, readinessPercent: 100,
      },
    };
    const ammoShort = {
      "motorized": {
        formationId: "motorized", provinceId: "p06", byCommodity: {
          food: { requested: 12, delivered: 12, coveragePercent: 100, reserveUnits: 0 },
          ammunition: { requested: 8, delivered: 0, coveragePercent: 0, reserveUnits: 0 },
          fuel: { requested: 10, delivered: 10, coveragePercent: 100, reserveUnits: 0 },
        },
        movementCoveragePercent: 100, combatCoveragePercent: 0, readinessPercent: 100,
      },
    };
    expect(mergeSupplyClassMovementReports(base, ammoShort).motorized?.coveragePercent).toBe(100);
    const fuelShort = {
      "motorized": {
        ...ammoShort.motorized!,
        movementCoveragePercent: 0,
      },
    };
    expect(mergeSupplyClassMovementReports(base, fuelShort).motorized?.coveragePercent).toBe(0);
  });

  it("returns deterministic shipment order and allocation", () => {
    const formations = testFormationState.formations.map((formation) => ({
      id: formation.id, factionId: formation.factionId,
      provinceId: formation.provinceId, personnel: formation.personnel,
      unitType: "infantry" as const,
    }));
    const first = stepSupplyCommodities(testSupplyCommodityState, testSupplyState, formations, 1);
    const second = stepSupplyCommodities(testSupplyCommodityState, testSupplyState, formations, 1);
    expect(first).toEqual(second);
  });
});


describe("commodity convoy security and raids", () => {
  it("loses only raided food cargo and records the cargo class and route", () => {
    const state = createSupplyCommodityState(testSupplyState, [{
      nodeId: "west-depot",
      initialStock: q(120, 0, 0),
      stockCapacity: q(160, 100, 100),
      productionPerTick: z(),
    }]);
    const formation = { id: "raided-front", factionId: "west", provinceId: "p06", personnel: 900 };
    const dispatched = stepSupplyCommodities(state, testSupplyState, [formation], 1);
    const shipment = dispatched.shipments.find((item) =>
      item.commodity === "food" && item.destinationNodeId === "west-meadow",
    );
    expect(shipment).toBeDefined();
    if (!shipment) return;

    const unsafe = setSupplyEdgeCondition(testSupplyState, "west-road-depot-meadow", {
      interdictionPercent: 100,
    });
    const result = stepSupplyCommodities(dispatched, unsafe, [formation], 2);
    const lost = Math.ceil(shipment.amount / 4);
    expect(result.raidEvents).toContainEqual(expect.objectContaining({
      shipmentId: shipment.id, cargoKind: "food",
      edgeId: "west-road-depot-meadow", lostUnits: lost,
      remainingUnits: shipment.amount - lost, raidRiskPercent: 100,
    }));
    expect(result.shipments.find((item) => item.id === shipment.id)?.amount)
      .toBe(shipment.amount - lost);
  });

  it("escort security prevents cargo losses but does not erase interdiction", () => {
    const state = createSupplyCommodityState(testSupplyState, [{
      nodeId: "west-depot",
      initialStock: q(120, 0, 0),
      stockCapacity: q(160, 100, 100),
      productionPerTick: z(),
    }]);
    const formation = { id: "escorted-front", factionId: "west", provinceId: "p06", personnel: 900 };
    const dispatched = stepSupplyCommodities(state, testSupplyState, [formation], 1);
    const unsafe = setSupplyEdgeCondition(testSupplyState, "west-road-depot-meadow", {
      interdictionPercent: 100,
    });
    const secured = setSupplyEdgeSecurity(unsafe, "west-road-depot-meadow", 100);
    const result = stepSupplyCommodities(dispatched, secured, [formation], 2);
    expect(result.raidEvents).toHaveLength(0);
    expect(result.shipments.every((item) => item.amount > 0)).toBe(true);
    expect(secured.edges.find((item) => item.id === "west-road-depot-meadow")?.interdictionPercent).toBe(100);
  });
});
