import { describe, expect, it } from "vitest";
import { testTheatre } from "../src/data/testTheatre";
import { testFormationState } from "../src/data/testFormations";
import { issueAdvanceOrder, type FormationState } from "../src/sim/formation";
import {
  canAppendOperationProvince,
  cancelOperationPlan,
  createOperationState,
  findFriendlyWithdrawalPath,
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

function createMainFront() {
  return issueOperationPlan(createOperationState(), testTheatre, testFormationState, planInput({
    formationIds: ["west-infantry-1", "west-infantry-2"],
    provincePathIds: ["p06", "p05", "p01"],
  }));
}

function createFallback(state = createMainFront()) {
  return issueOperationPlan(state, testTheatre, testFormationState, planInput({
    kind: "fallback-line",
    anchorFormationId: "west-infantry-1",
    formationIds: ["west-infantry-1", "west-infantry-2"],
    provincePathIds: ["p06", "p10", "p09"],
    fallbackForPlanId: "operation-1",
    createdAtTick: 8,
  }));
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
      withdrawalLinks: [],
      fallbackForPlanId: null,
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

  it("keeps defensive and fallback lines inside friendly territory", () => {
    expect(canAppendOperationProvince(testTheatre, "west", "defensive-line", ["p06"], "p05")).toBe(true);
    expect(canAppendOperationProvince(testTheatre, "west", "defensive-line", ["p06"], "p07")).toBe(false);
    expect(canAppendOperationProvince(testTheatre, "west", "fallback-line", ["p06", "p10"], "p09")).toBe(true);
    expect(canAppendOperationProvince(testTheatre, "west", "fallback-line", ["p06"], "p07")).toBe(false);
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ provincePathIds: ["p06", "p07"] }),
    )).toThrow("territorial limits");
  });

  it("finds deterministic shortest friendly routes and rejects hostile crossings", () => {
    expect(findFriendlyWithdrawalPath(testTheatre, "west", "p06", "p10")).toEqual(["p06", "p10"]);
    expect(findFriendlyWithdrawalPath(testTheatre, "west", "p05", "p09")).toEqual(["p05", "p09"]);
    expect(findFriendlyWithdrawalPath(testTheatre, "west", "p06", "p09")).toEqual(["p06", "p05", "p09"]);
    expect(findFriendlyWithdrawalPath(testTheatre, "west", "p06", "p07")).toBeUndefined();
  });

  it("creates a fallback line linked to a defensive front with explicit per-regiment withdrawal paths", () => {
    const state = createFallback();
    expect(state.plans).toHaveLength(2);
    expect(state.plans[1]).toEqual({
      id: "operation-2",
      kind: "fallback-line",
      factionId: "west",
      formationAssignments: [],
      withdrawalLinks: [
        {
          formationId: "west-infantry-1",
          fromProvinceId: "p06",
          toProvinceId: "p10",
          provincePathIds: ["p06", "p10"],
        },
        {
          formationId: "west-infantry-2",
          fromProvinceId: "p05",
          toProvinceId: "p09",
          provincePathIds: ["p05", "p09"],
        },
      ],
      fallbackForPlanId: "operation-1",
      provincePathIds: ["p06", "p10", "p09"],
      createdAtTick: 8,
    });
  });

  it("requires a real defensive front as the parent and prevents duplicate fallback plans", () => {
    expect(() => issueOperationPlan(createOperationState(), testTheatre, testFormationState, planInput({
      kind: "fallback-line",
      provincePathIds: ["p06", "p10"],
      formationIds: ["west-infantry-1"],
    }))).toThrow("must link");
    const offensive = issueOperationPlan(createOperationState(), testTheatre, testFormationState, planInput({
      kind: "offensive-axis",
      provincePathIds: ["p06", "p07"],
    }));
    expect(() => issueOperationPlan(offensive, testTheatre, testFormationState, planInput({
      kind: "fallback-line",
      provincePathIds: ["p06", "p10"],
      formationIds: ["west-infantry-1"],
      fallbackForPlanId: "operation-1",
    }))).toThrow("defensive line");
    const fallback = createFallback();
    expect(() => issueOperationPlan(fallback, testTheatre, testFormationState, planInput({
      kind: "fallback-line",
      provincePathIds: ["p06", "p10"],
      formationIds: ["west-infantry-1"],
      fallbackForPlanId: "operation-1",
    }))).toThrow("already has a fallback");
  });

  it("requires every withdrawal regiment to be stationary on its assigned front sector", () => {
    const front = createMainFront();
    const advancing = issueAdvanceOrder(testFormationState, testTheatre, "west-infantry-2", "p06");
    expect(() => issueOperationPlan(front, testTheatre, advancing, planInput({
      kind: "fallback-line",
      provincePathIds: ["p06", "p10", "p09"],
      formationIds: ["west-infantry-1", "west-infantry-2"],
      fallbackForPlanId: "operation-1",
    }))).toThrow("must be holding");
  });

  it("rejects formations not in the parent front, moved formations and unreachable allocations", () => {
    const front = createMainFront();
    expect(() => issueOperationPlan(front, testTheatre, testFormationState, planInput({
      kind: "fallback-line",
      provincePathIds: ["p06", "p10"],
      formationIds: ["west-infantry-1", "east-infantry-1"],
      fallbackForPlanId: "operation-1",
    }))).toThrow("not assigned to the linked defensive front");

    const moved: FormationState = {
      ...testFormationState,
      formations: testFormationState.formations.map((unit) =>
        unit.id === "west-infantry-2" ? { ...unit, provinceId: "p10" } : unit,
      ),
    };
    expect(() => issueOperationPlan(front, testTheatre, moved, planInput({
      kind: "fallback-line",
      provincePathIds: ["p06", "p10", "p09"],
      formationIds: ["west-infantry-1", "west-infantry-2"],
      fallbackForPlanId: "operation-1",
    }))).toThrow("has moved");
  });

  it("rejects fallback routes that reuse a main-front sector as a rear position", () => {
    const front = createMainFront();
    expect(() => issueOperationPlan(front, testTheatre, testFormationState, planInput({
      kind: "fallback-line",
      provincePathIds: ["p06", "p05", "p09"],
      formationIds: ["west-infantry-1"],
      fallbackForPlanId: "operation-1",
    }))).toThrow("behind the main front");
  });

  it("rejects fallback lines without enough distinct rear sectors", () => {
    const front = createMainFront();
    expect(() => issueOperationPlan(front, testTheatre, testFormationState, planInput({
      kind: "fallback-line",
      provincePathIds: ["p06", "p10"],
      formationIds: ["west-infantry-1", "west-infantry-2"],
      fallbackForPlanId: "operation-1",
    }))).toThrow("distinct rear sector");
  });

  it("removing a regiment from the front also removes its withdrawal link", () => {
    const state = createFallback();
    const updated = removeFormationFromOperationPlan(state, "operation-1", "west-infantry-2");
    expect(updated.plans).toHaveLength(2);
    expect(updated.plans[0]?.formationAssignments.map((item) => item.formationId)).toEqual(["west-infantry-1"]);
    expect(updated.plans[1]?.withdrawalLinks.map((item) => item.formationId)).toEqual(["west-infantry-1"]);
  });

  it("removes only a fallback link when detaching from the fallback plan", () => {
    const state = createFallback();
    const updated = removeFormationFromOperationPlan(state, "operation-2", "west-infantry-2");
    expect(updated.plans).toHaveLength(2);
    expect(updated.plans[0]?.formationAssignments).toHaveLength(2);
    expect(updated.plans[1]?.withdrawalLinks.map((item) => item.formationId)).toEqual(["west-infantry-1"]);
  });

  it("removes the linked fallback plan when its final withdrawal link is detached", () => {
    const state = createFallback();
    const updated = removeFormationFromOperationPlan(
      removeFormationFromOperationPlan(state, "operation-2", "west-infantry-1"),
      "operation-2",
      "west-infantry-2",
    );
    expect(updated.plans).toHaveLength(1);
    expect(updated.plans[0]?.kind).toBe("defensive-line");
  });

  it("cancelling a defensive front also removes its fallback plan", () => {
    const updated = cancelOperationPlan(createFallback(), "operation-1");
    expect(updated.plans).toEqual([]);
  });

  it("cancels a confirmed plan immutably", () => {
    const cancelled = cancelOperationPlan(createMainFront(), "operation-1");
    expect(cancelled.plans).toEqual([]);
    expect(cancelled.nextSequence).toBe(2);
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

  it("rejects invalid simulation ticks", () => {
    expect(() => issueOperationPlan(
      createOperationState(), testTheatre, testFormationState,
      planInput({ createdAtTick: -1 }),
    )).toThrow(RangeError);
  });
});
