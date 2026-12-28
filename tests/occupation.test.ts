import { describe, expect, it } from "vitest";
import { testFormationState } from "../src/data/testFormations";
import { testSupplyState } from "../src/data/testSupplyNetwork";
import { testSupplyCommodityState } from "../src/data/testSupplyCommodities";
import { testTheatre } from "../src/data/testTheatre";
import { createCombatState, resolveBattle, type BattleReport } from "../src/sim/combat";
import {
  createProvinceControlState,
  getAvailableOccupationTarget,
  getControlledTheatre,
  issueOccupationOrder,
  OCCUPATION_TICKS,
  stepOccupation,
  type ProvinceControlState,
} from "../src/sim/occupation";
import type { FormationState } from "../src/sim/formation";
import type { SupplyState } from "../src/sim/supply";
import type { SupplyCommodityState } from "../src/sim/supplyClasses";

const formation = testFormationState.formations.find((item) => item.id === "west-infantry-1")!;
const baseSupply: SupplyState = {
  ...testSupplyState,
  reports: {
    [formation.id]: {
      formationId: formation.id,
      provinceId: formation.provinceId,
      requestedUnits: 12,
      deliveredUnits: 12,
      coveragePercent: 100,
      reserveUnits: 36,
      readinessPercent: 100,
    },
  },
};
const baseClasses: SupplyCommodityState = {
  ...testSupplyCommodityState,
  nodes: testSupplyCommodityState.nodes.map((node) =>
    node.nodeId === "west-meadow"
      ? { ...node, stock: { ...node.stock, food: 80, fuel: 10 } }
      : node,
  ),
  reports: {
    [formation.id]: {
      formationId: formation.id,
      provinceId: formation.provinceId,
      byCommodity: {
        food: { requested: 12, delivered: 12, coveragePercent: 100, reserveUnits: 80 },
        ammunition: { requested: 6, delivered: 6, coveragePercent: 100, reserveUnits: 20 },
        fuel: { requested: 0, delivered: 0, coveragePercent: 100, reserveUnits: 10 },
      },
      movementCoveragePercent: 100,
      combatCoveragePercent: 100,
      readinessPercent: 100,
    },
  },
};
const clearedBattle: BattleReport = {
  id: "battle-cleared-p07",
  tick: 9,
  targetProvinceId: "p07",
  terrain: "plains",
  attackerFactionId: "west",
  defenderFactionId: "east",
  attackerFormationIds: [formation.id],
  defenderFormationIds: [],
  attackerArtilleryFormationIds: [],
  defenderArtilleryFormationIds: [],
  attackerArtilleryPower: 0,
  defenderArtilleryPower: 0,
  attackerArtilleryAmmunitionExpended: 0,
  defenderArtilleryAmmunitionExpended: 0,
  attackerPower: 800,
  defenderPower: 0,
  powerRatio: Number.MAX_SAFE_INTEGER,
  terrainDefenceMultiplier: 1,
  defenderHoldingMultiplier: 1,
  frontageCapacity: 1200,
  attackerPersonnelEngaged: 900,
  defenderPersonnelEngaged: 0,
  attackerFrontagePercent: 100,
  defenderFrontagePercent: 0,
  defenderEntrenchmentPercent: 0,
  defenderEntrenchmentMultiplier: 1,
  attackerPreparationTicks: 4,
  attackerPreparationMultiplier: 1.1,
  attackerFoodCoveragePercent: 100,
  defenderFoodCoveragePercent: 100,
  attackerAmmunitionCoveragePercent: 100,
  defenderAmmunitionCoveragePercent: 100,
  attackerCombatCoveragePercent: 100,
  defenderCombatCoveragePercent: 100,
  outcome: "unopposed",
  attackerLosses: 0,
  defenderLosses: 0,
  attackerAmmunitionExpended: 0,
  defenderAmmunitionExpended: 0,
  causes: ["No organized defence remained."],
  note: "The sector is cleared but not yet occupied.",
  participants: [],
};
const combat = { ...createCombatState(), reports: [clearedBattle] };

function resolveBattleForTest(attacker: typeof formation, defender: typeof formation) {
  return resolveBattle({
    id: "single-man-last-stand", tick: 10, targetProvinceId: "p07",
    terrain: "plains", attackerFactionId: "west", defenderFactionId: "east",
    attackers: [{
      formation: attacker, readinessPercent: 100,
      foodCoveragePercent: 100, ammunitionCoveragePercent: 100,
      ammunitionReserveUnits: 10, preparationTicks: 4,
    }],
    defenders: [{
      formation: defender, readinessPercent: 100,
      foodCoveragePercent: 100, ammunitionCoveragePercent: 100,
      ammunitionReserveUnits: 10,
    }],
  });
}

function controlState(): ProvinceControlState {
  return createProvinceControlState(testTheatre);
}
function startOccupation(
  control: ProvinceControlState = controlState(),
  supply: SupplyState = baseSupply,
  classes: SupplyCommodityState = baseClasses,
) {
  return issueOccupationOrder(
    control,
    testTheatre,
    { formations: [formation] },
    combat,
    supply,
    classes,
    formation.id,
    10,
  );
}

describe("province control and explicit occupation", () => {
  it("keeps geographic theatre data immutable and creates a separate controller overlay", () => {
    const state = controlState();
    expect(getControlledTheatre(testTheatre, state).provinces.find((item) => item.id === "p07")?.ownerId)
      .toBe("east");
    expect(testTheatre.provinces.find((item) => item.id === "p07")?.ownerId).toBe("east");
  });

  it("allows an occupation order only after an unopposed report and with supply/readiness", () => {
    expect(getAvailableOccupationTarget(
      controlState(), testTheatre, { formations: [formation] }, combat,
      baseSupply, baseClasses, formation.id,
    )).toBe("p07");
    expect(startOccupation().orders[0]).toMatchObject({
      formationId: formation.id, factionId: "west", targetProvinceId: "p07",
      originProvinceId: "p06", progressTicks: 0,
    });
  });

  it("rejects a target with a living defender or a non-clearing battle report", () => {
    const defended = {
      formations: [
        formation,
        { ...formation, id: "east-defender", factionId: "east", provinceId: "p07" },
      ],
    };
    expect(getAvailableOccupationTarget(
      controlState(), testTheatre, defended, combat,
      baseSupply, baseClasses, formation.id,
    )).toBeUndefined();
    const held = { ...combat, reports: [{ ...clearedBattle, outcome: "defender-holds" as const }] };
    expect(() => issueOccupationOrder(
      controlState(), testTheatre, { formations: [formation] }, held,
      baseSupply, baseClasses, formation.id, 10,
    )).toThrow("cleared adjacent sector");
  });

  it("rejects insufficient supply and missing food reserve", () => {
    const starved = {
      ...baseSupply,
      reports: {
        [formation.id]: { ...baseSupply.reports[formation.id]!, coveragePercent: 0 },
      },
    };
    expect(getAvailableOccupationTarget(
      controlState(), testTheatre, { formations: [formation] }, combat,
      starved, baseClasses, formation.id,
    )).toBeUndefined();
    const noFood = {
      ...baseClasses,
      nodes: baseClasses.nodes.map((node) =>
        node.nodeId === "west-meadow" ? { ...node, stock: { ...node.stock, food: 0 } } : node,
      ),
    };
    expect(() => issueOccupationOrder(
      controlState(), testTheatre, { formations: [formation] }, combat,
      baseSupply, noFood, formation.id, 10,
    )).toThrow("cleared adjacent sector");
  });

  it("lets repeated engagements remove the final defender so an unopposed report can be issued", () => {
    const isolated = { ...formation, personnel: 1 };
    const opponent = { ...formation, id: "east-last-defender", factionId: "east", provinceId: "p07", personnel: 1 };
    const report = resolveBattleForTest(isolated, opponent);
    expect(report.participants.find((item) => item.formationId === opponent.id)?.personnelAfter).toBe(0);
  });

  it("takes four ticks to complete and transfers control only on completion", () => {
    let control: ProvinceControlState = startOccupation();
    let forms: FormationState = { formations: [formation] };
    let supply: SupplyState = baseSupply;
    let classes: SupplyCommodityState = baseClasses;
    for (let tick = 1; tick < OCCUPATION_TICKS; tick += 1) {
      const step = stepOccupation(control, testTheatre, forms, supply, classes, tick);
      control = step.control; forms = step.formations; supply = step.supply; classes = step.supplyClasses;
      expect(control.controllerByProvince.p07).toBe("east");
      expect(forms.formations[0]?.provinceId).toBe("p06");
    }
    const completed = stepOccupation(control, testTheatre, forms, supply, classes, OCCUPATION_TICKS);
    expect(completed.control.controllerByProvince.p07).toBe("west");
    expect(completed.formations.formations[0])
      ?.toMatchObject({ provinceId: "p07", order: { type: "hold" }, movementProgressTicks: 0 });
    expect(completed.control.orders).toHaveLength(0);
    expect(completed.control.events.at(-1)).toMatchObject({
      status: "completed", targetProvinceId: "p07",
    });
  });

  it("pauses occupation during a supply shortfall and resumes after supply returns", () => {
    let control = startOccupation();
    const step1 = stepOccupation(control, testTheatre, { formations: [formation] }, baseSupply, baseClasses, 1);
    control = step1.control;
    const starved = {
      ...baseSupply,
      reports: {
        [formation.id]: { ...baseSupply.reports[formation.id]!, coveragePercent: 0 },
      },
    };
    const paused = stepOccupation(control, testTheatre, step1.formations, starved, baseClasses, 2);
    expect(paused.control.orders[0]?.progressTicks).toBe(1);
    const resumed = stepOccupation(paused.control, testTheatre, paused.formations, baseSupply, baseClasses, 3);
    expect(resumed.control.orders[0]?.progressTicks).toBe(2);
  });

  it("captures a target supply node and commodity stocks while stopping its city output", () => {
    const targetSupply: SupplyState = {
      ...baseSupply,
      nodes: baseSupply.nodes.map((node) => node.provinceId === "p07"
        ? { ...node, kind: "city" as const, source: {
              stock: 20, stockCapacity: 100, dispatchCapacityPerTick: 30,
              restockTarget: 40, productionPerTick: 5, constructionPointsPerTick: 2,
            } }
        : node),
    };
    expect(targetSupply.nodes.find((node) => node.id === "east-field")?.source)
      ?.toMatchObject({ stock: 20, productionPerTick: 5, constructionPointsPerTick: 2 });
    const targetClasses: SupplyCommodityState = {
      ...baseClasses,
      nodes: baseClasses.nodes.map((node) => node.nodeId === "east-field"
        ? { ...node, stock: { ...node.stock, food: 30 } }
        : node),
    };
    let control: ProvinceControlState = startOccupation();
    let forms: FormationState = { formations: [formation] };
    let supply: SupplyState = targetSupply;
    let classes: SupplyCommodityState = targetClasses;
    for (let tick = 1; tick <= OCCUPATION_TICKS; tick += 1) {
      const result = stepOccupation(control, testTheatre, forms, supply, classes, tick);
      control = result.control; forms = result.formations; supply = result.supply; classes = result.supplyClasses;
    }
    expect(supply.nodes.find((node) => node.id === "east-field"))
      ?.toMatchObject({ factionId: "west", source: { stock: expect.any(Number), productionPerTick: 0, constructionPointsPerTick: 0 } });
    expect(classes.nodes.find((node) => node.nodeId === "east-field"))
      ?.toMatchObject({ factionId: "west", stock: { food: 30 } });
  });
});
