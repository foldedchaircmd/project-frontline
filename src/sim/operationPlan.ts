import type { FormationState } from "./formation";
import type { Theatre } from "./province";

export const OPERATION_PLAN_KINDS = ["defensive-line", "offensive-axis"] as const;
export type OperationPlanKind = (typeof OPERATION_PLAN_KINDS)[number];

export interface FormationSectorAssignment {
  readonly formationId: string;
  readonly provinceId: string;
  /** Zero-based position of the assigned sector on the ordered plan route. */
  readonly sectorIndex: number;
}

export interface OperationPlan {
  readonly id: string;
  readonly kind: OperationPlanKind;
  readonly factionId: string;
  readonly formationAssignments: readonly FormationSectorAssignment[];
  /** Ordered province route. Defensive lines stay friendly; offensive axes end at the first hostile province. */
  readonly provincePathIds: readonly string[];
  readonly createdAtTick: number;
}

export interface OperationState {
  readonly plans: readonly OperationPlan[];
  readonly nextSequence: number;
}

export interface NewOperationPlan {
  readonly kind: OperationPlanKind;
  /** The selected formation whose current province anchors the start of the route. */
  readonly anchorFormationId: string;
  /** Formations already occupying distinct friendly sectors along the route. */
  readonly formationIds: readonly string[];
  readonly provincePathIds: readonly string[];
  readonly createdAtTick: number;
}

export function createOperationState(): OperationState {
  return { plans: [], nextSequence: 1 };
}

function provinceById(theatre: Theatre, provinceId: string) {
  const province = theatre.provinces.find((item) => item.id === provinceId);
  if (!province) throw new Error(`Unknown province ID: ${provinceId}`);
  return province;
}

export function canAppendOperationProvince(
  theatre: Theatre,
  factionId: string,
  kind: OperationPlanKind,
  path: readonly string[],
  nextProvinceId: string,
): boolean {
  if (path.length === 0 || path.includes(nextProvinceId)) return false;
  const start = provinceById(theatre, path[0]!);
  const last = provinceById(theatre, path[path.length - 1]!);
  const next = theatre.provinces.find((item) => item.id === nextProvinceId);
  if (!next) return false;
  if (start.ownerId !== factionId) return false;
  if (!last.neighbourIds.includes(next.id) || !next.neighbourIds.includes(last.id)) return false;

  if (kind === "defensive-line") {
    return last.ownerId === factionId && next.ownerId === factionId;
  }
  if (last.ownerId !== factionId) return false;
  return next.ownerId === factionId ||
    theatre.factions.some((faction) => faction.id === next.ownerId);
}

export function issueOperationPlan(
  state: OperationState,
  theatre: Theatre,
  formations: FormationState,
  input: NewOperationPlan,
): OperationState {
  if (!OPERATION_PLAN_KINDS.includes(input.kind)) {
    throw new Error(`Unsupported operation plan kind: ${String(input.kind)}`);
  }
  if (!Number.isSafeInteger(state.nextSequence) || state.nextSequence < 1) {
    throw new RangeError("Operation sequence must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(input.createdAtTick) || input.createdAtTick < 0) {
    throw new RangeError("Operation creation tick must be a non-negative safe integer.");
  }
  if (!Array.isArray(input.formationIds) || input.formationIds.length === 0) {
    throw new Error("An operation plan needs at least one assigned formation.");
  }
  if (new Set(input.formationIds).size !== input.formationIds.length) {
    throw new Error("A formation cannot be assigned to an operation more than once.");
  }
  if (!input.formationIds.includes(input.anchorFormationId)) {
    throw new Error("The route's anchor formation must be assigned to the plan.");
  }

  const byId = new Map(formations.formations.map((formation) => [formation.id, formation]));
  const anchor = byId.get(input.anchorFormationId);
  if (!anchor) throw new Error(`Unknown formation ID: ${input.anchorFormationId}`);
  const assignedFormations = input.formationIds.map((formationId) => {
    const formation = byId.get(formationId);
    if (!formation) throw new Error(`Unknown formation ID: ${formationId}`);
    return formation;
  });

  if (input.provincePathIds.length < 2) {
    throw new Error("An operation plan needs at least two provinces.");
  }
  if (input.provincePathIds[0] !== anchor.provinceId) {
    throw new Error("An operation plan must begin at the anchor formation's current province.");
  }

  const seen = new Set<string>();
  for (const provinceId of input.provincePathIds) {
    if (seen.has(provinceId)) throw new Error("An operation path cannot revisit a province.");
    seen.add(provinceId);
    provinceById(theatre, provinceId);
  }
  for (let index = 1; index < input.provincePathIds.length; index += 1) {
    if (!canAppendOperationProvince(
      theatre, anchor.factionId, input.kind,
      input.provincePathIds.slice(0, index), input.provincePathIds[index]!,
    )) {
      throw new Error("Operation path must follow adjacent provinces and respect territorial limits.");
    }
  }

  const destinationIndex = input.provincePathIds.length - 1;
  const destination = provinceById(theatre, input.provincePathIds[destinationIndex]!);
  if (input.kind === "offensive-axis" && destination.ownerId === anchor.factionId) {
    throw new Error("An offensive axis must terminate at hostile territory.");
  }

  const routeIndex = new Map(input.provincePathIds.map((provinceId, index) => [provinceId, index]));
  const occupiedSectors = new Set<string>();
  const alreadyAssigned = new Set(
    state.plans.flatMap((plan) => plan.formationAssignments.map((item) => item.formationId)),
  );
  const formationAssignments = assignedFormations.map((formation) => {
    if (formation.factionId !== anchor.factionId) {
      throw new Error("All formations assigned to an operation must belong to the same faction.");
    }
    if (alreadyAssigned.has(formation.id)) {
      throw new Error(`Formation ${formation.id} is already assigned to another operation.`);
    }
    const sectorIndex = routeIndex.get(formation.provinceId);
    if (sectorIndex === undefined) {
      throw new Error(`Formation ${formation.id} must occupy a sector on the operation route.`);
    }
    const sector = provinceById(theatre, formation.provinceId);
    if (sector.ownerId !== anchor.factionId ||
        (input.kind === "offensive-axis" && sectorIndex === destinationIndex)) {
      throw new Error("Assigned formations must occupy friendly sectors, not the hostile axis endpoint.");
    }
    if (occupiedSectors.has(sector.id)) {
      throw new Error("Only one formation may occupy each operation sector.");
    }
    occupiedSectors.add(sector.id);
    return { formationId: formation.id, provinceId: sector.id, sectorIndex };
  }).sort((left, right) => left.sectorIndex - right.sectorIndex);

  const plan: OperationPlan = {
    id: `operation-${state.nextSequence}`,
    kind: input.kind,
    factionId: anchor.factionId,
    formationAssignments,
    provincePathIds: [...input.provincePathIds],
    createdAtTick: input.createdAtTick,
  };
  return { plans: [...state.plans, plan], nextSequence: state.nextSequence + 1 };
}

/** Detaches one regiment; removing the last assignment removes the now-empty plan. */
export function removeFormationFromOperationPlan(
  state: OperationState,
  planId: string,
  formationId: string,
): OperationState {
  const plan = state.plans.find((item) => item.id === planId);
  if (!plan) throw new Error(`Unknown operation plan ID: ${planId}`);
  if (!plan.formationAssignments.some((item) => item.formationId === formationId)) {
    throw new Error(`Formation ${formationId} is not assigned to operation ${planId}.`);
  }
  const formationAssignments = plan.formationAssignments.filter((item) => item.formationId !== formationId);
  return {
    ...state,
    plans: formationAssignments.length === 0
      ? state.plans.filter((item) => item.id !== planId)
      : state.plans.map((item) => item.id === planId ? { ...item, formationAssignments } : item),
  };
}

export function cancelOperationPlan(state: OperationState, planId: string): OperationState {
  if (!state.plans.some((plan) => plan.id === planId)) {
    throw new Error(`Unknown operation plan ID: ${planId}`);
  }
  return { ...state, plans: state.plans.filter((plan) => plan.id !== planId) };
}
