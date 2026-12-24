import { describe, expect, it } from "vitest";
import { testArtilleryFormation, testFormationState } from "../src/data/testFormations";
import { testTheatre } from "../src/data/testTheatre";
import { createInfantryFormation, issueAdvanceOrder } from "../src/sim/formation";
import {
  cancelOperationPlan,
  createOperationState,
  issueOperationPlan,
  removeFormationFromOperationPlan,
  type NewOperationPlan,
  type OperationState,
} from "../src/sim/operationPlan";
import { assignReserve, releaseReserve } from "../src/sim/reserve";
import type { Theatre } from "../src/sim/province";

const lineInput: NewOperationPlan = {
  kind: "defensive-line",
  anchorFormationId: "west-infantry-1",
  formationIds: ["west-infantry-1"],
  provincePathIds: ["p06", "p02"],
  createdAtTick: 0,
};
const reserveInput = { planId: "operation-1", formationId: "west-infantry-2", assignedAtTick: 3 };
const front = () => issueOperationPlan(createOperationState(), testTheatre, testFormationState, lineInput);
const assign = (
  state: OperationState = front(),
  theatre: Theatre = testTheatre,
  formations = testFormationState,
  input = reserveInput,
) => assignReserve(state, theatre, formations, input);
const withOwner = (ids: readonly string[], ownerId: string): Theatre => ({
  ...testTheatre,
  provinces: testTheatre.provinces.map((p) => ids.includes(p.id) ? { ...p, ownerId } : p),
});

describe("reserve assignment", () => {
  it("records a reserve apart from the frontline roster without mutating input", () => {
    const before = front();
    const after = assign(before);
    expect(after.plans[0]?.reserveAssignments).toEqual([
      { formationId: "west-infantry-2", provinceId: "p05", assignedAtTick: 3 },
    ]);
    expect(after.plans[0]?.formationAssignments).toEqual(before.plans[0]?.formationAssignments);
    expect(before.plans[0]?.reserveAssignments).toBeUndefined();
  });

  it("rejects duplicate and conflicting assignments", () => {
    expect(() => assign(assign())).toThrow("already has a frontline or reserve");
    expect(() => assign(front(), testTheatre, testFormationState, {
      ...reserveInput, formationId: "west-infantry-1",
    })).toThrow("already has a frontline or reserve");
    expect(() => issueOperationPlan(assign(), testTheatre, testFormationState, {
      ...lineInput,
      anchorFormationId: "west-infantry-2",
      formationIds: ["west-infantry-2"],
      provincePathIds: ["p05", "p01"],
    })).toThrow("already assigned");
    expect(() => issueOperationPlan(assign(), testTheatre, testFormationState, {
      ...lineInput,
      kind: "fallback-line",
      formationIds: ["west-infantry-1", "west-infantry-2"],
      provincePathIds: ["p06", "p10", "p09"],
      fallbackForPlanId: "operation-1",
    })).toThrow("not assigned to the linked defensive front");
  });

  it("validates faction, ownership, position and connection", () => {
    expect(() => assign(front(), testTheatre, testFormationState, {
      ...reserveInput, formationId: "east-infantry-1",
    })).toThrow("same faction");
    expect(() => assign(front(), withOwner(["p05"], "east"))).toThrow("friendly territory");

    const onRoute = issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      ...lineInput, provincePathIds: ["p06", "p05"],
    });
    expect(() => assign(onRoute)).toThrow("off the defensive line");

    const isolated = createInfantryFormation(testTheatre, {
      id: "west-infantry-3", factionId: "west", provinceId: "p09",
      personnel: 500, maximumPersonnel: 900, organisation: 60,
    });
    expect(() => assign(
      front(),
      withOwner(["p05", "p10"], "east"),
      { formations: [...testFormationState.formations, isolated] },
      { ...reserveInput, formationId: isolated.id },
    )).toThrow("friendly land route");
  });

  it("rejects moving, empty and artillery formations", () => {
    const moving = issueAdvanceOrder(testFormationState, testTheatre, "west-infantry-2", "p09");
    expect(() => assign(front(), testTheatre, moving)).toThrow("stationary and holding");

    const empty = { formations: testFormationState.formations.map((f) =>
      f.id === "west-infantry-2" ? { ...f, personnel: 0 } : f) };
    expect(() => assign(front(), testTheatre, empty)).toThrow("no personnel");

    const guns = { formations: [...testFormationState.formations, testArtilleryFormation] };
    expect(() => assign(front(), testTheatre, guns, {
      ...reserveInput, formationId: testArtilleryFormation.id,
    })).toThrow("Only infantry");
  });

  it("rejects unknown IDs, non-defensive plans and invalid ticks", () => {
    expect(() => assign(createOperationState())).toThrow("Unknown operation plan");
    expect(() => assign(front(), testTheatre, testFormationState, {
      ...reserveInput, formationId: "missing",
    })).toThrow("Unknown formation");
    expect(() => assign(front(), testTheatre, testFormationState, {
      ...reserveInput, assignedAtTick: -1,
    })).toThrow(RangeError);
    const axis = issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      ...lineInput, kind: "offensive-axis", provincePathIds: ["p06", "p07"],
    });
    expect(() => assign(axis)).toThrow("only be assigned to a defensive line");
  });

  it("releases a reserve back to the unassigned state", () => {
    expect(releaseReserve(assign(), "operation-1", "west-infantry-2")).toEqual(front());
    expect(() => releaseReserve(front(), "operation-1", "west-infantry-2")).toThrow("not a reserve");
  });

  it("frees reserves when their front is cancelled or emptied", () => {
    expect(cancelOperationPlan(assign(), "operation-1").plans).toEqual([]);
    expect(removeFormationFromOperationPlan(assign(), "operation-1", "west-infantry-1").plans).toEqual([]);
  });
});
