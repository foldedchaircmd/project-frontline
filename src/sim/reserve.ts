import { INFANTRY_UNIT_TYPE, type FormationState } from "./formation";
import {
  findFriendlyWithdrawalPath,
  getAssignedFormationIds,
  type OperationPlan,
  type OperationState,
} from "./operationPlan";
import type { Theatre } from "./province";

export interface NewReserveAssignment {
  readonly planId: string;
  readonly formationId: string;
  readonly assignedAtTick: number;
}

function findPlan(state: OperationState, planId: string): OperationPlan {
  const plan = state.plans.find((item) => item.id === planId);
  if (!plan) throw new Error(`Unknown operation plan ID: ${planId}`);
  return plan;
}

function replacePlan(state: OperationState, next: OperationPlan): OperationState {
  return { ...state, plans: state.plans.map((plan) => plan.id === next.id ? next : plan) };
}

/**
 * Places a holding infantry formation in reserve behind one defensive line.
 * Records the assignment only: it does not move, commit or supply the formation.
 * Pass the current controlled theatre so ownership checks use live control.
 */
export function assignReserve(
  state: OperationState,
  theatre: Theatre,
  formations: FormationState,
  input: NewReserveAssignment,
): OperationState {
  const { planId, formationId, assignedAtTick } = input;
  if (!Number.isSafeInteger(assignedAtTick) || assignedAtTick < 0) {
    throw new RangeError("Reserve assignment tick must be a non-negative safe integer.");
  }
  const plan = findPlan(state, planId);
  if (plan.kind !== "defensive-line") {
    throw new Error("Reserves can only be assigned to a defensive line.");
  }
  const formation = formations.formations.find((item) => item.id === formationId);
  if (!formation) throw new Error(`Unknown formation ID: ${formationId}`);
  if (formation.factionId !== plan.factionId) {
    throw new Error("A reserve must belong to the same faction as its defensive line.");
  }
  if (formation.unitType !== INFANTRY_UNIT_TYPE) {
    throw new Error("Only infantry formations can be assigned to reserve.");
  }
  if (formation.personnel <= 0) {
    throw new Error("A formation with no personnel cannot be held in reserve.");
  }
  if (formation.order.type !== "hold" || formation.movementProgressTicks !== 0) {
    throw new Error("A formation must be stationary and holding before it becomes a reserve.");
  }
  if (getAssignedFormationIds(state).has(formationId)) {
    throw new Error(`Formation ${formationId} already has a frontline or reserve assignment.`);
  }
  const location = theatre.provinces.find((province) => province.id === formation.provinceId);
  if (location?.ownerId !== plan.factionId) {
    throw new Error("A reserve must be stationed in friendly territory.");
  }
  if (plan.provincePathIds.includes(location.id)) {
    throw new Error("A reserve must be stationed off the defensive line.");
  }
  const connected = plan.provincePathIds.some((sectorId) =>
    findFriendlyWithdrawalPath(theatre, plan.factionId, location.id, sectorId) !== undefined,
  );
  if (!connected) {
    throw new Error("A reserve needs a friendly land route to the defensive line.");
  }

  const reserveAssignments = [
    ...(plan.reserveAssignments ?? []),
    { formationId, provinceId: location.id, assignedAtTick },
  ].sort((left, right) => left.formationId.localeCompare(right.formationId));
  return replacePlan(state, { ...plan, reserveAssignments });
}

/** Ends reserve duty without changing the formation or the frontline roster. */
export function releaseReserve(
  state: OperationState,
  planId: string,
  formationId: string,
): OperationState {
  const { reserveAssignments = [], ...plan } = findPlan(state, planId);
  const remaining = reserveAssignments.filter((item) => item.formationId !== formationId);
  if (remaining.length === reserveAssignments.length) {
    throw new Error(`Formation ${formationId} is not a reserve of operation ${planId}.`);
  }
  return replacePlan(state, remaining.length > 0 ? { ...plan, reserveAssignments: remaining } : plan);
}
