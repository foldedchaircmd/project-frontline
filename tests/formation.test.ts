import { describe, expect, it } from "vitest";
import { testTheatre } from "../src/data/testTheatre";
import { testFormationState } from "../src/data/testFormations";
import { advanceSimulation, createSimulationRuntime } from "../src/sim/runner";
import {
  createFormationState,
  createInfantryFormation,
  INFANTRY_UNIT_TYPE,
  issueAdvanceOrder,
  issueHoldOrder,
  issueRetreatOrder,
  stepInfantryFormations,
  TICKS_PER_PROVINCE_ADVANCE,
  type InfantryFormation,
} from "../src/sim/formation";

function formation(
  id: string,
  factionId: string,
  provinceId: string,
  overrides: Partial<InfantryFormation> = {},
): InfantryFormation {
  return {
    id,
    factionId,
    provinceId,
    unitType: INFANTRY_UNIT_TYPE,
    personnel: 900,
    maximumPersonnel: 900,
    organisation: 80,
    entrenchmentPercent: 0,
    order: { type: "hold" },
    movementProgressTicks: 0,
    ...overrides,
  };
}

describe("infantry formation model", () => {
  it("creates a holding formation in a province controlled by its faction", () => {
    const result = createInfantryFormation(testTheatre, {
      id: "west-1",
      factionId: "west",
      provinceId: "p06",
      personnel: 900,
      maximumPersonnel: 900,
      organisation: 80,
    });

    expect(result).toEqual(formation("west-1", "west", "p06"));
  });

  it("supports formations belonging to either test faction", () => {
    const west = createInfantryFormation(testTheatre, {
      id: "west-1", factionId: "west", provinceId: "p06",
      personnel: 900, maximumPersonnel: 900, organisation: 80,
    });
    const east = createInfantryFormation(testTheatre, {
      id: "east-1", factionId: "east", provinceId: "p07",
      personnel: 900, maximumPersonnel: 900, organisation: 80,
    });

    expect(createFormationState(testTheatre, [west, east]).formations).toHaveLength(2);
  });

  it("rejects unknown factions, hostile starting provinces and invalid personnel", () => {
    expect(() => createInfantryFormation(testTheatre, {
      id: "x", factionId: "missing", provinceId: "p06",
      personnel: 100, maximumPersonnel: 100, organisation: 50,
    })).toThrow("Unknown faction ID");

    expect(() => createInfantryFormation(testTheatre, {
      id: "x", factionId: "west", provinceId: "p07",
      personnel: 100, maximumPersonnel: 100, organisation: 50,
    })).toThrow("must start");

    expect(() => createInfantryFormation(testTheatre, {
      id: "x", factionId: "west", provinceId: "p06",
      personnel: 101, maximumPersonnel: 100, organisation: 50,
    })).toThrow(RangeError);
  });

  it("rejects duplicate formation IDs", () => {
    const first = formation("same", "west", "p06");
    expect(() => createFormationState(testTheatre, [first, first])).toThrow("Duplicate formation ID");
  });
});

describe("formation orders", () => {
  const west = formation("west-1", "west", "p06");
  const east = formation("east-1", "east", "p07");
  const state = createFormationState(testTheatre, [west, east]);

  it("issues an adjacent friendly advance order immutably", () => {
    const updated = issueAdvanceOrder(state, testTheatre, "west-1", "p05");
    expect(updated.formations[0]).toMatchObject({
      id: "west-1",
      provinceId: "p06",
      order: { type: "advance", destinationProvinceId: "p05" },
      movementProgressTicks: 0,
    });
    expect(state.formations[0].order).toEqual({ type: "hold" });
  });

  it("rejects non-adjacent and hostile destinations", () => {
    expect(() => issueAdvanceOrder(state, testTheatre, "west-1", "p12"))
      .toThrow("adjacent");
    expect(() => issueAdvanceOrder(state, testTheatre, "west-1", "p07"))
      .toThrow("Hostile provinces require combat");
  });

  it("rejects missing formations and provinces", () => {
    expect(() => issueAdvanceOrder(state, testTheatre, "missing", "p05"))
      .toThrow("Unknown formation ID");
    expect(() => issueAdvanceOrder(state, testTheatre, "west-1", "missing"))
      .toThrow("Unknown province ID");
  });

  it("hold cancels advance and clears movement progress", () => {
    const advancing = issueAdvanceOrder(state, testTheatre, "west-1", "p05");
    const progressing = stepInfantryFormations(advancing, testTheatre);
    const held = issueHoldOrder(progressing, "west-1");

    expect(held.formations[0].order).toEqual({ type: "hold" });
    expect(held.formations[0].movementProgressTicks).toBe(0);
    expect(progressing.formations[0].movementProgressTicks).toBe(1);
  });

  it("builds entrenchment only while supplied and holding", () => {
    const supplied = {
      "west-1": {
        formationId: "west-1", provinceId: "p06", requestedUnits: 12,
        deliveredUnits: 12, coveragePercent: 100, reserveUnits: 24,
        readinessPercent: 80,
      },
    };
    const dugIn = stepInfantryFormations(state, testTheatre, supplied);
    expect(dugIn.formations.find((item) => item.id === "west-1")?.entrenchmentPercent).toBe(2);
    expect(stepInfantryFormations(state, testTheatre).formations.find((item) => item.id === "west-1")?.entrenchmentPercent)
      .toBe(0);
    const starved = {
      ...supplied,
      "west-1": { ...supplied["west-1"]!, coveragePercent: 10 },
    };
    expect(stepInfantryFormations(state, testTheatre, starved).formations.find((item) => item.id === "west-1")?.entrenchmentPercent)
      .toBe(0);
  });

  it("removes entrenchment when a formation leaves its position", () => {
    const entrenched = createFormationState(testTheatre, [
      formation("west-1", "west", "p06", { entrenchmentPercent: 70 }),
    ]);
    const advancing = issueAdvanceOrder(entrenched, testTheatre, "west-1", "p05");
    expect(advancing.formations[0]?.entrenchmentPercent).toBe(0);
    const retreating = issueRetreatOrder(entrenched, testTheatre, "west-1", "fallback-1", ["p06", "p05"]);
    expect(retreating.formations[0]?.entrenchmentPercent).toBe(0);
  });

  it("does not move a formation on a hold order", () => {
    const next = stepInfantryFormations(state, testTheatre);
    expect(next.formations).toEqual(state.formations);
  });

  it("advances only after the required fixed simulation ticks", () => {
    let next = issueAdvanceOrder(state, testTheatre, "west-1", "p05");

    for (let tick = 1; tick < TICKS_PER_PROVINCE_ADVANCE; tick += 1) {
      next = stepInfantryFormations(next, testTheatre);
      expect(next.formations.find((item) => item.id === "west-1")).toMatchObject({
        provinceId: "p06",
        order: { type: "advance", destinationProvinceId: "p05" },
        movementProgressTicks: tick,
      });
    }

    next = stepInfantryFormations(next, testTheatre);
    expect(next.formations.find((item) => item.id === "west-1")).toMatchObject({
      provinceId: "p05",
      order: { type: "hold" },
      movementProgressTicks: 0,
    });
  });

  it("applies movement to both factions and keeps deterministic ordering", () => {
    let next = issueAdvanceOrder(state, testTheatre, "west-1", "p05");
    next = issueAdvanceOrder(next, testTheatre, "east-1", "p08");

    for (let tick = 0; tick < TICKS_PER_PROVINCE_ADVANCE; tick += 1) {
      next = stepInfantryFormations(next, testTheatre);
    }

    expect(next.formations.map((item) => [item.id, item.provinceId])).toEqual([
      ["west-1", "p05"],
      ["east-1", "p08"],
    ]);
  });

  it("repeats the same result from the same starting state", () => {
    const start = issueAdvanceOrder(state, testTheatre, "west-1", "p05");
    const run = () => {
      let result = start;
      for (let tick = 0; tick < TICKS_PER_PROVINCE_ADVANCE; tick += 1) {
        result = stepInfantryFormations(result, testTheatre);
      }
      return result;
    };

    expect(run()).toEqual(run());
  });
});

describe("formations in the fixed-step simulation runner", () => {
  it("does not advance before a complete simulation tick", () => {
    const ordered = issueAdvanceOrder(testFormationState, testTheatre, "west-infantry-1", "p05");
    const start = createSimulationRuntime(ordered);
    const result = advanceSimulation(start, 250, (data) =>
      stepInfantryFormations(data, testTheatre),
    );

    expect(result.steps).toBe(0);
    expect(result.runtime.world.data.formations[0].provinceId).toBe("p06");
    expect(result.runtime.world.data.formations[0].movementProgressTicks).toBe(0);
  });

  it("moves both synthetic factions only through complete fixed simulation ticks", () => {
    let ordered = issueAdvanceOrder(testFormationState, testTheatre, "west-infantry-1", "p05");
    ordered = issueAdvanceOrder(ordered, testTheatre, "east-infantry-1", "p08");
    let runtime = createSimulationRuntime(ordered);

    // Four simulation ticks, each accumulated from four 250 ms render frames.
    for (let tick = 0; tick < TICKS_PER_PROVINCE_ADVANCE; tick += 1) {
      for (let frame = 0; frame < 4; frame += 1) {
        runtime = advanceSimulation(runtime, 250, (data) =>
          stepInfantryFormations(data, testTheatre),
        ).runtime;
      }
    }

    expect(runtime.world.tick).toBe(TICKS_PER_PROVINCE_ADVANCE);
    expect(runtime.world.data.formations.map((item) => [item.id, item.provinceId])).toEqual([
      ["west-infantry-1", "p05"],
      ["west-infantry-2", "p05"],
      ["east-infantry-1", "p08"],
    ]);
    expect(runtime.world.data.formations.every((item) => item.order.type === "hold")).toBe(true);
  });
});
