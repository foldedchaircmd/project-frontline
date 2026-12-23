import { describe, expect, it } from "vitest";
import { testTheatre } from "../src/data/testTheatre";
import { testFormationState } from "../src/data/testFormations";
import {
  canAppendOperationProvince,
  cancelOperationPlan,
  createOperationState,
  issueOperationPlan,
} from "../src/sim/operationPlan";

describe("operation planning", () => {
  it("records a defensive line through friendly adjacent provinces", () => {
    const state = issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "defensive-line",
      formationId: "west-infantry-1",
      provincePathIds: ["p06", "p05", "p01"],
      createdAtTick: 12,
    });

    expect(state.plans).toEqual([{
      id: "operation-1",
      kind: "defensive-line",
      factionId: "west",
      formationId: "west-infantry-1",
      provincePathIds: ["p06", "p05", "p01"],
      createdAtTick: 12,
    }]);
    expect(state.nextSequence).toBe(2);
  });

  it("records an offensive axis ending at the first enemy province", () => {
    const state = issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "offensive-axis",
      formationId: "west-infantry-1",
      provincePathIds: ["p06", "p07"],
      createdAtTick: 3,
    });

    expect(state.plans[0]).toMatchObject({
      kind: "offensive-axis",
      factionId: "west",
      provincePathIds: ["p06", "p07"],
    });
  });

  it("allows only the first hostile province on an offensive route", () => {
    expect(canAppendOperationProvince(
      testTheatre, "west", "offensive-axis", ["p06"], "p07",
    )).toBe(true);
    expect(canAppendOperationProvince(
      testTheatre, "west", "offensive-axis", ["p06", "p07"], "p08",
    )).toBe(false);
  });

  it("keeps defensive lines inside friendly territory", () => {
    expect(canAppendOperationProvince(
      testTheatre, "west", "defensive-line", ["p06"], "p05",
    )).toBe(true);
    expect(canAppendOperationProvince(
      testTheatre, "west", "defensive-line", ["p06"], "p07",
    )).toBe(false);
    expect(() => issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "defensive-line",
      formationId: "west-infantry-1",
      provincePathIds: ["p06", "p07"],
      createdAtTick: 0,
    })).toThrow("territorial limits");
  });

  it("rejects missing formations, non-adjacent links and routes from elsewhere", () => {
    expect(() => issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "offensive-axis", formationId: "missing",
      provincePathIds: ["p06", "p07"], createdAtTick: 0,
    })).toThrow("Unknown formation");

    expect(() => issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "offensive-axis", formationId: "west-infantry-1",
      provincePathIds: ["p06", "p12"], createdAtTick: 0,
    })).toThrow("territorial limits");

    expect(() => issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "offensive-axis", formationId: "west-infantry-1",
      provincePathIds: ["p05", "p06", "p07"], createdAtTick: 0,
    })).toThrow("must begin");
  });

  it("requires a two-province route and an enemy endpoint for an offensive axis", () => {
    expect(() => issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "defensive-line", formationId: "west-infantry-1",
      provincePathIds: ["p06"], createdAtTick: 0,
    })).toThrow("at least two");

    expect(() => issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "offensive-axis", formationId: "west-infantry-1",
      provincePathIds: ["p06", "p05"], createdAtTick: 0,
    })).toThrow("terminate at hostile");
  });

  it("cancels a confirmed plan immutably", () => {
    const state = issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "defensive-line", formationId: "west-infantry-1",
      provincePathIds: ["p06", "p05"], createdAtTick: 0,
    });
    const cancelled = cancelOperationPlan(state, "operation-1");

    expect(cancelled.plans).toEqual([]);
    expect(cancelled.nextSequence).toBe(2);
    expect(state.plans).toHaveLength(1);
  });

  it("rejects invalid simulation ticks", () => {
    expect(() => issueOperationPlan(createOperationState(), testTheatre, testFormationState, {
      kind: "defensive-line", formationId: "west-infantry-1",
      provincePathIds: ["p06", "p05"], createdAtTick: -1,
    })).toThrow(RangeError);
  });
});
