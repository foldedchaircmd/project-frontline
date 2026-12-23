import { describe, expect, it } from "vitest";
import { testFormationState } from "../src/data/testFormations";
import { testSupplyState } from "../src/data/testSupplyNetwork";
import { testTheatre } from "../src/data/testTheatre";
import { issueAdvanceOrder, stepInfantryFormations } from "../src/sim/formation";
import { createOperationState, issueOperationPlan } from "../src/sim/operationPlan";
import { issueFallbackRetreats } from "../src/sim/retreat";
import {
  createSupplyCommodityState,
  type SupplyCommodityReport,
  type SupplyCommodityState,
  type SupplyQuantities,
} from "../src/sim/supplyClasses";
import type { SupplyState } from "../src/sim/supply";

const q = (food: number, ammunition: number, fuel: number): SupplyQuantities =>
  ({ food, ammunition, fuel });

function createPlans() {
  const front = issueOperationPlan(
    createOperationState(),
    testTheatre,
    testFormationState,
    {
      kind: "defensive-line",
      anchorFormationId: "west-infantry-1",
      formationIds: ["west-infantry-1", "west-infantry-2"],
      provincePathIds: ["p06", "p05", "p01"],
      createdAtTick: 1,
    },
  );
  return issueOperationPlan(front, testTheatre, testFormationState, {
    kind: "fallback-line",
    anchorFormationId: "west-infantry-1",
    formationIds: ["west-infantry-1", "west-infantry-2"],
    provincePathIds: ["p06", "p10", "p09"],
    fallbackForPlanId: "operation-1",
    createdAtTick: 2,
  });
}

function createReadySupply() {
  const foodAmmunitionStatus = {
    food: { requested: 12, delivered: 12, coveragePercent: 100, reserveUnits: 24 },
    ammunition: { requested: 6, delivered: 6, coveragePercent: 100, reserveUnits: 12 },
    fuel: { requested: 0, delivered: 0, coveragePercent: 100, reserveUnits: 0 },
  };
  const report = (formationId: string, provinceId: string): SupplyCommodityReport => ({
    formationId,
    provinceId,
    byCommodity: foodAmmunitionStatus,
    movementCoveragePercent: 100,
    combatCoveragePercent: 100,
    readinessPercent: 100,
  });
  const supply: SupplyState = {
    ...testSupplyState,
    reports: {
      "west-infantry-1": {
        formationId: "west-infantry-1", provinceId: "p06",
        requestedUnits: 12, deliveredUnits: 12, coveragePercent: 100,
        reserveUnits: 24, readinessPercent: 100,
      },
      "west-infantry-2": {
        formationId: "west-infantry-2", provinceId: "p05",
        requestedUnits: 12, deliveredUnits: 12, coveragePercent: 100,
        reserveUnits: 24, readinessPercent: 100,
      },
    },
  };
  const initialClasses = createSupplyCommodityState(testSupplyState, [
    {
      nodeId: "west-meadow",
      initialStock: q(24, 12, 0),
      stockCapacity: q(100, 100, 100),
    },
    {
      nodeId: "west-depot",
      initialStock: q(24, 12, 0),
      stockCapacity: q(100, 100, 100),
    },
  ]);
  const supplyClasses: SupplyCommodityState = {
    ...initialClasses,
    reports: {
      "west-infantry-1": report("west-infantry-1", "p06"),
      "west-infantry-2": report("west-infantry-2", "p05"),
    },
  };
  return { supply, supplyClasses };
}

describe("supply-aware fallback execution", () => {
  it("issues every linked retreat and releases the regiments from the main front", () => {
    const operations = createPlans();
    const { supply, supplyClasses } = createReadySupply();
    const result = issueFallbackRetreats(
      testFormationState, testTheatre, operations, supply, supplyClasses, "operation-2",
    );

    expect(result.formationIds).toEqual(["west-infantry-1", "west-infantry-2"]);
    expect(result.formations.formations.find((unit) => unit.id === "west-infantry-1"))
      ?.toMatchObject({
        provinceId: "p06",
        order: {
          type: "retreat",
          fallbackPlanId: "operation-2",
          provincePathIds: ["p06", "p10"],
          currentPathIndex: 0,
        },
        movementProgressTicks: 0,
      });
    expect(result.operations.plans).toEqual([]);
    expect(testFormationState.formations.every((unit) => unit.order.type === "hold")).toBe(true);
    expect(operations.plans).toHaveLength(2);
  });

  it("moves along each validated sector and halts in the designated rear positions", () => {
    const { supply, supplyClasses } = createReadySupply();
    const issued = issueFallbackRetreats(
      testFormationState, testTheatre, createPlans(), supply, supplyClasses, "operation-2",
    );
    let state = issued.formations;
    for (let tick = 0; tick < 4; tick += 1) {
      state = stepInfantryFormations(state, testTheatre);
    }
    expect(state.formations.find((unit) => unit.id === "west-infantry-1"))
      ?.toMatchObject({ provinceId: "p10", order: { type: "hold" }, movementProgressTicks: 0 });
    expect(state.formations.find((unit) => unit.id === "west-infantry-2"))
      ?.toMatchObject({ provinceId: "p09", order: { type: "hold" }, movementProgressTicks: 0 });
  });

  it("keeps a retreat paused when movement coverage or readiness becomes critical", () => {
    const { supply, supplyClasses } = createReadySupply();
    const issued = issueFallbackRetreats(
      testFormationState, testTheatre, createPlans(), supply, supplyClasses, "operation-2",
    );
    const paused = stepInfantryFormations(issued.formations, testTheatre, {
      "west-infantry-1": {
        formationId: "west-infantry-1", provinceId: "p06",
        requestedUnits: 12, deliveredUnits: 0, coveragePercent: 0,
        reserveUnits: 0, readinessPercent: 20,
      },
    });
    expect(paused.formations.find((unit) => unit.id === "west-infantry-1"))
      ?.toMatchObject({ provinceId: "p06", movementProgressTicks: 0, order: { type: "retreat" } });
  });

  it("rejects a withdrawal without one tick of local food reserve", () => {
    const operations = createPlans();
    const ready = createReadySupply();
    const supplyClasses = {
      ...ready.supplyClasses,
      nodes: ready.supplyClasses.nodes.map((node) => node.nodeId === "west-meadow"
        ? { ...node, stock: { ...node.stock, food: 11 } }
        : node),
    };
    expect(() => issueFallbackRetreats(
      testFormationState, testTheatre, operations, ready.supply, supplyClasses, "operation-2",
    )).toThrow("lacks one tick of food reserve");
    expect(operations.plans).toHaveLength(2);
    expect(testFormationState.formations[0]?.order.type).toBe("hold");
  });

  it("rejects a retreat when supply readiness is too low", () => {
    const operations = createPlans();
    const ready = createReadySupply();
    const supplyClasses = {
      ...ready.supplyClasses,
      reports: {
        ...ready.supplyClasses.reports,
        "west-infantry-1": {
          ...ready.supplyClasses.reports["west-infantry-1"]!,
          readinessPercent: 20,
        },
      },
    };
    expect(() => issueFallbackRetreats(
      testFormationState, testTheatre, operations, ready.supply, supplyClasses, "operation-2",
    )).toThrow("lacks the supply readiness");
  });

  it("rejects a fallback route that became hostile after the plan was drawn", () => {
    const operations = createPlans();
    const ready = createReadySupply();
    const changedTheatre = {
      ...testTheatre,
      provinces: testTheatre.provinces.map((province) => province.id === "p10"
        ? { ...province, ownerId: "east" }
        : province),
    };
    expect(() => issueFallbackRetreats(
      testFormationState,
      changedTheatre,
      operations,
      ready.supply,
      ready.supplyClasses,
      "operation-2",
    )).toThrow("no longer friendly-held");
  });

  it("rejects the entire fallback if one linked regiment is no longer on its recorded sector", () => {
    const operations = createPlans();
    const ready = createReadySupply();
    const moved = issueAdvanceOrder(testFormationState, testTheatre, "west-infantry-2", "p06");
    expect(() => issueFallbackRetreats(
      moved, testTheatre, operations, ready.supply, ready.supplyClasses, "operation-2",
    )).toThrow("no longer holding its assigned front sector");
    expect(operations.plans).toHaveLength(2);
  });
});
