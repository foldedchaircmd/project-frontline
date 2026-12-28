import { describe, expect, it } from "vitest";
import { testFormationState } from "../src/data/testFormations";
import { testSupplyState } from "../src/data/testSupplyNetwork";
import { testSupplyCommodityState } from "../src/data/testSupplyCommodities";
import { testTheatre } from "../src/data/testTheatre";
import {
  ATTACK_PREPARATION_TICKS,
  createCombatState,
  resolveBattle,
  stepCombat,
  type CombatParticipantInput,
} from "../src/sim/combat";
import {
  createArtilleryFormation,
  issueAttackOrder,
  stepInfantryFormations,
} from "../src/sim/formation";
import type { SupplyState } from "../src/sim/supply";
import type { SupplyCommodityState } from "../src/sim/supplyClasses";

const attacker = testFormationState.formations.find((unit) => unit.id === "west-infantry-1")!;
const defender = testFormationState.formations.find((unit) => unit.id === "east-infantry-1")!;
const artillery = createArtilleryFormation(testTheatre, {
  id: "west-artillery-test",
  factionId: "west",
  provinceId: "p06",
  personnel: 240,
  maximumPersonnel: 240,
  organisation: 70,
});

function participant(
  formation: typeof attacker,
  readinessPercent = 100,
  foodCoveragePercent = 100,
  ammunitionCoveragePercent = 100,
  ammunitionReserveUnits = 40,
  preparationTicks = 0,
): CombatParticipantInput {
  return {
    formation, readinessPercent, foodCoveragePercent,
    ammunitionCoveragePercent, ammunitionReserveUnits, preparationTicks,
  };
}

function readyGeneralSupply(): SupplyState {
  return {
    ...testSupplyState,
    reports: {
      [attacker.id]: {
        formationId: attacker.id, provinceId: attacker.provinceId,
        requestedUnits: 12, deliveredUnits: 12, coveragePercent: 100,
        reserveUnits: 36, readinessPercent: 100,
      },
      [defender.id]: {
        formationId: defender.id, provinceId: defender.provinceId,
        requestedUnits: 12, deliveredUnits: 12, coveragePercent: 100,
        reserveUnits: 36, readinessPercent: 100,
      },
      [artillery.id]: {
        formationId: artillery.id, provinceId: artillery.provinceId,
        requestedUnits: 12, deliveredUnits: 12, coveragePercent: 100,
        reserveUnits: 36, readinessPercent: 100,
      },
    },
  };
}

function readyClassSupply(): SupplyCommodityState {
  const status = {
    food: { requested: 12, delivered: 12, coveragePercent: 100, reserveUnits: 24 },
    ammunition: { requested: 6, delivered: 6, coveragePercent: 100, reserveUnits: 12 },
    fuel: { requested: 0, delivered: 0, coveragePercent: 100, reserveUnits: 0 },
  };
  const report = (formationId: string, provinceId: string) => ({
    formationId, provinceId, byCommodity: status,
    movementCoveragePercent: 100, combatCoveragePercent: 100, readinessPercent: 100,
  });
  return {
    ...testSupplyCommodityState,
    reports: {
      [attacker.id]: report(attacker.id, attacker.provinceId),
      [defender.id]: report(defender.id, defender.provinceId),
      [artillery.id]: report(artillery.id, artillery.provinceId),
    },
  };
}

describe("deterministic battle calculation", () => {
  it("accounts for terrain, holding posture, readiness and ammunition coverage", () => {
    const base = {
      id: "battle-test", tick: 1, targetProvinceId: "p07",
      attackerFactionId: "west", defenderFactionId: "east",
      attackers: [participant(attacker)],
      defenders: [participant(defender)],
    };
    const plains = resolveBattle({ ...base, terrain: "plains" });
    const mountains = resolveBattle({ ...base, terrain: "mountains" });
    const lowAmmunition = resolveBattle({
      ...base,
      terrain: "plains",
      attackers: [participant(attacker, 100, 100, 20)],
    });

    expect(mountains.defenderPower).toBeGreaterThan(plains.defenderPower);
    expect(lowAmmunition.attackerPower).toBeLessThan(plains.attackerPower);
    expect(mountains.causes.some((cause) => cause.includes("mountains"))).toBe(true);
    expect(lowAmmunition.causes.some((cause) => cause.includes("ammunition"))).toBe(true);
    expect(plains.outcome).toBe("defender-holds");
  });

  it("caps simultaneous participation by terrain frontage and allocates it proportionally", () => {
    const mountain = resolveBattle({
      id: "frontage-mountain", tick: 5, targetProvinceId: "p07",
      terrain: "mountains", attackerFactionId: "west", defenderFactionId: "east",
      attackers: [participant(attacker)],
      defenders: [participant(defender)],
    });
    expect(mountain.frontageCapacity).toBe(650);
    expect(mountain.attackerPersonnelEngaged).toBe(650);
    expect(mountain.attackerFrontagePercent).toBe(72);
    expect(mountain.defenderPersonnelEngaged).toBe(650);
    expect(mountain.defenderFrontagePercent).toBe(72);

    const second = { ...attacker, id: "west-infantry-3" };
    const stacked = resolveBattle({
      id: "frontage-stack", tick: 6, targetProvinceId: "p07",
      terrain: "plains", attackerFactionId: "west", defenderFactionId: "east",
      attackers: [participant(attacker), participant(second)],
      defenders: [participant(defender)],
    });
    expect(stacked.frontageCapacity).toBe(1200);
    expect(stacked.attackerPersonnelEngaged).toBe(1200);
    expect(stacked.attackerFrontagePercent).toBe(66);
    expect(stacked.participants.filter((item) => item.factionId === "west")
      .map((item) => item.personnelEngaged)).toEqual([600, 600]);
    expect(stacked.attackerPersonnelEngaged).toBeLessThan(1800);
    expect(stacked.causes.some((cause) => cause.includes("frontage"))).toBe(true);
  });

  it("gives supplied, entrenched defenders additional staying power", () => {
    const dugIn = { ...defender, entrenchmentPercent: 80 };
    const base = {
      id: "entrenchment-test", tick: 7, targetProvinceId: "p07",
      terrain: "plains" as const, attackerFactionId: "west", defenderFactionId: "east",
      attackers: [participant(attacker)],
    };
    const open = resolveBattle({ ...base, defenders: [participant(defender)] });
    const entrenched = resolveBattle({ ...base, defenders: [participant(dugIn)] });
    expect(entrenched.defenderEntrenchmentPercent).toBe(80);
    expect(entrenched.defenderEntrenchmentMultiplier).toBeCloseTo(1.24);
    expect(entrenched.defenderPower).toBeGreaterThan(open.defenderPower);
    expect(entrenched.causes.some((cause) => cause.includes("entrenchment"))).toBe(true);
  });

  it("does not carry defensive entrenchment into an assault", () => {
    const fortifiedAttacker = { ...attacker, entrenchmentPercent: 100 };
    const base = {
      id: "attacker-dig-in", tick: 8, targetProvinceId: "p07",
      terrain: "plains" as const, attackerFactionId: "west", defenderFactionId: "east",
      defenders: [participant(defender)],
    };
    const ordinary = resolveBattle({ ...base, attackers: [participant(attacker)] });
    const entrenchedAttacker = resolveBattle({
      ...base,
      attackers: [participant(fortifiedAttacker)],
    });
    expect(entrenchedAttacker.attackerPower).toBe(ordinary.attackerPower);
  });

  it("expends ammunition only for troops that can reach the frontage", () => {
    const report = resolveBattle({
      id: "frontage-ammo", tick: 8, targetProvinceId: "p07",
      terrain: "mountains", attackerFactionId: "west", defenderFactionId: "east",
      attackers: [participant(attacker)],
      defenders: [participant(defender)],
    });
    expect(report.participants.find((item) => item.formationId === attacker.id))
      ?.toMatchObject({ personnelEngaged: 650, ammunitionExpended: 5 });
  });

  it("separates food and ammunition coverage and applies preparation and holding bonuses", () => {
    const base = {
      id: "battle-modifiers", tick: 4, targetProvinceId: "p07",
      terrain: "plains" as const, attackerFactionId: "west", defenderFactionId: "east",
    };
    const unprepared = resolveBattle({
      ...base,
      attackers: [participant(attacker, 100, 100, 100, 40, 0)],
      defenders: [participant(defender)],
    });
    const prepared = resolveBattle({
      ...base,
      attackers: [participant(attacker, 100, 100, 100, 40, 4)],
      defenders: [participant(defender)],
    });
    const foodShortage = resolveBattle({
      ...base,
      attackers: [participant(attacker, 100, 20, 100, 40, 4)],
      defenders: [participant(defender)],
    });
    const ammunitionShortage = resolveBattle({
      ...base,
      attackers: [participant(attacker, 100, 100, 20, 40, 4)],
      defenders: [participant(defender)],
    });

    expect(prepared.attackerPower).toBeGreaterThan(unprepared.attackerPower);
    expect(prepared.defenderHoldingMultiplier).toBe(1.1);
    expect(foodShortage.attackerPower).toBeLessThan(prepared.attackerPower);
    expect(ammunitionShortage.attackerPower).toBeLessThan(prepared.attackerPower);
    expect(prepared.causes.some((cause) => cause.includes("preparation ticks"))).toBe(true);
    expect(prepared.causes.some((cause) => cause.includes("holding their ground"))).toBe(true);
    expect(foodShortage.causes.some((cause) => cause.includes("food coverage"))).toBe(true);
    expect(ammunitionShortage.causes.some((cause) => cause.includes("ammunition coverage"))).toBe(true);
  });

  it("adds supply-gated artillery support without consuming infantry frontage", () => {
    const base = {
      id: "artillery-support", tick: 14, targetProvinceId: "p07",
      terrain: "plains" as const, attackerFactionId: "west", defenderFactionId: "east",
      attackers: [participant(attacker, 100, 100, 100, 40, 4)],
      defenders: [participant(defender)],
    };
    const unsupported = resolveBattle(base);
    const supported = resolveBattle({
      ...base,
      attackerArtillery: [participant(artillery, 100, 100, 100, 20)],
    });
    const outOfSupply = resolveBattle({
      ...base,
      attackerArtillery: [participant(artillery, 20, 100, 100, 20)],
    });
    const outOfAmmo = resolveBattle({
      ...base,
      attackerArtillery: [participant(artillery, 100, 100, 100, 0)],
    });

    expect(supported.attackerPower).toBeGreaterThan(unsupported.attackerPower);
    expect(supported.attackerArtilleryFormationIds).toEqual([artillery.id]);
    expect(supported.attackerArtilleryPower).toBeGreaterThan(0);
    expect(supported.attackerArtilleryAmmunitionExpended).toBe(6);
    expect(supported.participants.find((item) => item.formationId === artillery.id))
      ?.toMatchObject({ personnelEngaged: 0, personnelLosses: 0, ammunitionExpended: 6 });
    expect(supported.causes.some((cause) => cause.includes("Attacking artillery contributed"))).toBe(true);
    expect(outOfSupply.attackerPower).toBe(unsupported.attackerPower);
    expect(outOfSupply.attackerArtilleryFormationIds).toEqual([]);
    expect(outOfAmmo.attackerPower).toBe(unsupported.attackerPower);
    expect(outOfAmmo.attackerArtilleryAmmunitionExpended).toBe(0);
  });

  it("returns identical reports for identical battle inputs", () => {
    const input = {
      id: "battle-deterministic", tick: 12, targetProvinceId: "p07",
      terrain: "plains" as const, attackerFactionId: "west", defenderFactionId: "east",
      attackers: [participant(attacker, 76, 55, 65, 20, 4)],
      defenders: [participant(defender, 90, 88, 92, 30)],
    };
    expect(resolveBattle(input)).toEqual(resolveBattle(input));
  });

  it("records an unopposed engagement without inventing defender casualties", () => {
    const report = resolveBattle({
      id: "battle-empty", tick: 3, targetProvinceId: "p07", terrain: "plains",
      attackerFactionId: "west", defenderFactionId: "east",
      attackers: [participant(attacker)],
      defenders: [],
    });
    expect(report.outcome).toBe("unopposed");
    expect(report.attackerLosses).toBe(0);
    expect(report.defenderLosses).toBe(0);
    expect(report.attackerAmmunitionExpended).toBe(0);
  });
});

describe("attack preparation and battle application", () => {
  it("rejects friendly or non-adjacent attack targets and prevents artillery direct assaults", () => {
    expect(() => issueAttackOrder(testFormationState, testTheatre, attacker.id, "p05"))
      .toThrow("hostile-held");
    expect(() => issueAttackOrder(
      { formations: [...testFormationState.formations, artillery] },
      testTheatre,
      artillery.id,
      "p07",
    )).toThrow("supporting fire");
    expect(() => issueAttackOrder(testFormationState, testTheatre, attacker.id, "p12"))
      .toThrow("adjacent province");
  });

  it("prepares for four ticks, resolves an engagement and applies actual casualties", () => {
    const ordered = issueAttackOrder(testFormationState, testTheatre, attacker.id, "p07");
    let prepared = ordered;
    for (let tick = 0; tick < ATTACK_PREPARATION_TICKS; tick += 1) {
      prepared = stepInfantryFormations(prepared, testTheatre);
    }
    expect(prepared.formations.find((unit) => unit.id === attacker.id)?.order)
      .toMatchObject({ type: "attack", targetProvinceId: "p07", preparationTicks: 4 });
    expect(prepared.formations.find((unit) => unit.id === attacker.id)?.provinceId).toBe("p06");

    const general = readyGeneralSupply();
    const classes = readyClassSupply();
    const classesWithReserve = {
      ...classes,
      nodes: classes.nodes.map((node) =>
        node.nodeId === "west-meadow" || node.nodeId === "east-field"
          ? { ...node, stock: { ...node.stock, ammunition: 80 } }
          : node,
      ),
    };
    const preparedWithArtillery = {
      formations: [...prepared.formations, artillery],
    };
    const result = stepCombat(
      preparedWithArtillery,
      testTheatre,
      general,
      classesWithReserve,
      createCombatState(),
      ATTACK_PREPARATION_TICKS,
    );
    const battle = result.combat.reports[0];
    expect(battle).toMatchObject({
      targetProvinceId: "p07",
      attackerFormationIds: [attacker.id],
      defenderFormationIds: [defender.id],
      attackerArtilleryFormationIds: [artillery.id],
      outcome: "attacker-advantage",
    });
    expect(battle?.attackerLosses).toBeGreaterThan(0);
    expect(battle?.defenderLosses).toBeGreaterThan(0);
    expect(battle?.attackerAmmunitionExpended).toBeGreaterThan(0);
    expect(battle?.attackerArtilleryAmmunitionExpended).toBe(6);
    expect(battle?.attackerArtilleryPower).toBeGreaterThan(0);
    expect(battle?.defenderAmmunitionExpended).toBeGreaterThan(0);
    expect(result.supplyClasses.nodes.find((node) => node.nodeId === "west-meadow")?.stock.ammunition)
      .toBeLessThan(80);
    expect(result.supplyClasses.nodes.find((node) => node.nodeId === "east-field")?.stock.ammunition)
      .toBeLessThan(80);
    expect(result.formations.formations.find((unit) => unit.id === attacker.id))
      ?.toMatchObject({ provinceId: "p06", order: { type: "hold" } });
    expect(result.formations.formations.find((unit) => unit.id === defender.id)?.personnel)
      .toBeLessThan(defender.personnel);
    expect(result.formations.formations.find((unit) => unit.id === defender.id)?.organisation)
      .toBeLessThan(defender.organisation);
    expect(result.formations.formations.find((unit) => unit.id === artillery.id))
      ?.toMatchObject({ personnel: artillery.personnel, order: { type: "hold" } });
    expect(testFormationState.formations.find((unit) => unit.id === attacker.id)?.personnel)
      .toBe(attacker.personnel);
  });

  it("does not resolve an engagement before preparation is complete", () => {
    const ordered = issueAttackOrder(testFormationState, testTheatre, attacker.id, "p07");
    const result = stepCombat(
      ordered,
      testTheatre,
      readyGeneralSupply(),
      readyClassSupply(),
      createCombatState(),
      1,
    );
    expect(result.combat.reports).toHaveLength(0);
    expect(result.formations.formations.find((unit) => unit.id === attacker.id)?.order)
      .toMatchObject({ type: "attack", preparationTicks: 0 });
  });
});


describe("battle attrition edge cases", () => {
  it("does not strand a living one-person defender through rounded zero casualties", () => {
    const onePersonDefender = {
      ...defender,
      personnel: 1,
    };
    const report = resolveBattle({
      id: "battle-last-defender", tick: 99, targetProvinceId: "p07",
      terrain: "plains", attackerFactionId: "west", defenderFactionId: "east",
      attackers: [{
        formation: { ...attacker, personnel: 900 },
        readinessPercent: 100, foodCoveragePercent: 100,
        ammunitionCoveragePercent: 100, ammunitionReserveUnits: 10,
        preparationTicks: 4,
      }],
      defenders: [{
        formation: onePersonDefender,
        readinessPercent: 100, foodCoveragePercent: 100,
        ammunitionCoveragePercent: 100, ammunitionReserveUnits: 10,
      }],
    });
    expect(report.participants.find((item) => item.formationId === defender.id)?.personnelAfter)
      .toBe(0);
  });
});
