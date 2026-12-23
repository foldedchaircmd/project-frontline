import { describe, expect, it } from "vitest";
import { testTheatre } from "../src/data/testTheatre";
import { testFormationState } from "../src/data/testFormations";
import type { FormationState } from "../src/sim/formation";
import {
  canAppendOperationProvince,
  cancelOperationPlan,
  createOperationState,
  issueOperationPlan,
  removeFormationFromOperationPlan,
  type NewOperationPlan,
} from "../src/sim/operationPlan";

function planInput(overrides: Partial<NewOperationPlan> = {}): NewOperationPlan {
  return {
    kind: "defensive-line",
    anchorFormationId: "west-infantry-1",
    formationIds: ["west-infantry-1"],
    provincePathIds: ["p06", "p05"],
    createdAtTick: 0,
    ...overrides,
  };
}

describe("operation planning", () => {
  it("assigns multiple formations to distinct defensive sectors in route order", () => {
    const state = issueOperationPlan(createOperationState(), testTheatre, testFormationState, planInput({
      formationIds: ["west-infantry-2", "west-infantry-1"],
      provincePathIds: ["p06", "p05", "p01"],
      createdAtTick: 12,
    }));
    expect(state.plans[0]).toEqual({
      id: "operation-1",
      kind: "defensive-line",
      factionId: "west",
      formationAssignments: [
        { formationId: "west-infantry-1", provinceId: "p06", sectorIndex: 0 },
        { formationId: "west-infantry-2", provinceId: "p05", sectorIndex: 1 },
      ],
      provincePathIds: ["p06", "p05", "p01"],
      createdAtTick: 12,
    });
    expect(state.nextSequence).toBe(2);
  });

  it("assigns supporting formations along the friendly approach of an offensive axis", () => {
    const state = issueOperationPlan(createOperationState(), testTheatre, testFormationState, planInput({
      kind: "offensive-axis",
      anchorFormationId: "west-infantry-2",
      formationIds: ["west-infantry-1", "west-infantry-2"],
      provincePathIds: ["p05", "p06", "p07"],
    }));
    expect(state.plans[0]?.formationAssignments).toEqual([
      { formationId: "west-infantry-2", provinceId: "p05", sectorIndex: 0 },
      { formationId: "west-infantry-1", provinceId: "p06", sectorIndex: 1 },
    ]);
  });

  it("allows an offensive axis to append only its first hostile province", () => {
    expect(canAppendOperationProvince(testTheatre, "west", "offensive-axis", ["p06"], "p07")).toBe(true);
    expect(canAppendOperationProvince(testTheatre, "west", "offensive-axis", ["p06", "p07"], "p08")).toBe(false);
  });

  it("keeps defensive lines inside friendly territory", () => {
    expect(canAppendOperationProvince(testTheatre, "west", "defensive-line", ["p06"], "p05")).toBe(true);
    expect(canAppendOperationProvince(testTheatre, "west", "defensive-line", ["p06"], "p07")).toBe(false);
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ provincePathIds: ["p06", "p07"] }),
    )).toThrow("territorial limits");
  });

  it("rejects missing formations, non-adjacent routes and a route not anchored at the selected unit", () => {
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ anchorFormationId: "missing", formationIds: ["missing"] }),
    )).toThrow("Unknown formation");
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ provincePathIds: ["p06", "p12"] }),
    )).toThrow("territorial limits");
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ provincePathIds: ["p05", "p06", "p07"] }),
    )).toThrow("must begin");
  });

  it("rejects mixed factions, formations outside the route and duplicate IDs", () => {
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ formationIds: ["west-infantry-1", "east-infantry-1"] }),
    )).toThrow("same faction");
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ formationIds: ["west-infantry-1", "west-infantry-1"] }),
    )).toThrow("more than once");

    const offRouteState: FormationState = {
      ...testFormationState,
      formations: testFormationState.formations.map((unit) =>
        unit.id === "west-infantry-2" ? { ...unit, provinceId: "p10" } : unit,
      ),
    };
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, offRouteState,
      planInput({ formationIds: ["west-infantry-1", "west-infantry-2"] }),
    )).toThrow("operation route");
  });

  it("rejects two formations assigned to the same sector", () => {
    const first = testFormationState.formations.find((unit) => unit.id === "west-infantry-1")!;
    const crowdedState: FormationState = {
      ...testFormationState,
      formations: [...testFormationState.formations, { ...first, id: "west-infantry-3" }],
    };
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, crowdedState,
      planInput({ formationIds: ["west-infantry-1", "west-infantry-3"] }),
    )).toThrow("Only one formation");
  });

  it("prevents one formation from appearing on two confirmed operations", () => {
    const first = issueOperationPlan(createOperationState(), testTheatre, testFormationState, planInput());
    expect(() => issueOperationPlan(
      first, testTheatre, testFormationState,
      planInput({ provincePathIds: ["p06", "p05", "p01"], createdAtTick: 1 }),
    )).toThrow("already assigned");
  });

  it("detaches one formation without discarding the rest of its front", () => {
    const state = issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ formationIds: ["west-infantry-1", "west-infantry-2"], provincePathIds: ["p06", "p05", "p01"] }),
    );
    const updated = removeFormationFromOperationPlan(state, "operation-1", "west-infantry-2");
    expect(updated.plans).toHaveLength(1);
    expect(updated.plans[0]?.formationAssignments).toEqual([
      { formationId: "west-infantry-1", provinceId: "p06", sectorIndex: 0 },
    ]);
    expect(state.plans[0]?.formationAssignments).toHaveLength(2);
  });

  it("removes a plan when its final formation is detached", () => {
    const state = issueOperationPlan(createOperationState(), testTheatre, testFormationState, planInput());
    const updated = removeFormationFromOperationPlan(state, "operation-1", "west-infantry-1");
    expect(updated.plans).toEqual([]);
    expect(updated.nextSequence).toBe(2);
  });

  it("cancels a confirmed plan immutably", () => {
    const state = issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ provincePathIds: ["p06", "p05", "p01"] }),
    );
    const cancelled = cancelOperationPlan(state, "operation-1");
    expect(cancelled.plans).toEqual([]);
    expect(cancelled.nextSequence).toBe(2);
    expect(state.plans).toHaveLength(1);
  });

  it("rejects invalid simulation ticks", () => {
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ createdAtTick: -1 }),
    )).toThrow(RangeError);
  });
});
