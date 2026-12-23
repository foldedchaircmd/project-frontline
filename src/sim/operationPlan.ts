import type { FormationState } from "./formation";
import type { Theatre } from "./province";

export const OPERATION_PLAN_KINDS = ["defensive-line", "offensive-axis"] as const;
export type OperationPlanKind = (typeof OPERATION_PLAN_KINDS)[number];

export interface OperationPlan {
  readonly id: string;
  readonly kind: OperationPlanKind;
  readonly factionId: string;
  readonly formationId: string;
  /** Ordered province route. A defensive line stays friendly; an offensive axis ends at the first hostile province. */
  readonly provincePathIds: readonly string[];
  readonly createdAtTick: number;
}

export interface OperationState {
  readonly plans: readonly OperationPlan[];
  readonly nextSequence: number;
}

export interface NewOperationPlan {
  readonly kind: OperationPlanKind;
  readonly formationId: string;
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

/** Checks whether a province can be appended to the current contiguous plan path. */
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

  // An offensive axis may traverse friendly territory and terminate at the
  // first hostile province. It cannot continue through hostile territory.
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

  const formation = formations.formations.find((item) => item.id === input.formationId);
  if (!formation) throw new Error(`Unknown formation ID: ${input.formationId}`);
  if (input.provincePathIds.length < 2) {
    throw new Error("An operation plan needs at least two provinces.");
  }
  if (input.provincePathIds[0] !== formation.provinceId) {
    throw new Error("An operation plan must begin at the assigned formation's current province.");
  }

  const seen = new Set<string>();
  for (const provinceId of input.provincePathIds) {
    if (seen.has(provinceId)) {
      throw new Error("An operation path cannot revisit a province.");
    }
    seen.add(provinceId);
    provinceById(theatre, provinceId);
  }

  for (let index = 1; index < input.provincePathIds.length; index += 1) {
    const nextProvinceId = input.provincePathIds[index]!;
    const previousPath = input.provincePathIds.slice(0, index);
    if (!canAppendOperationProvince(
      theatre,
      formation.factionId,
      input.kind,
      previousPath,
      nextProvinceId,
    )) {
      throw new Error("Operation path must follow adjacent provinces and respect territorial limits.");
    }
  }

  const destination = provinceById(theatre, input.provincePathIds[input.provincePathIds.length - 1]!);
  if (input.kind === "offensive-axis" && destination.ownerId === formation.factionId) {
    throw new Error("An offensive axis must terminate at hostile territory.");
  }

  const plan: OperationPlan = {
    id: `operation-${state.nextSequence}`,
    kind: input.kind,
    factionId: formation.factionId,
    formationId: formation.id,
    provincePathIds: [...input.provincePathIds],
    createdAtTick: input.createdAtTick,
  };

  return {
    plans: [...state.plans, plan],
    nextSequence: state.nextSequence + 1,
  };
}

export function cancelOperationPlan(
  state: OperationState,
  planId: string,
): OperationState {
  if (!state.plans.some((plan) => plan.id === planId)) {
    throw new Error(`Unknown operation plan ID: ${planId}`);
  }

  return {
    ...state,
    plans: state.plans.filter((plan) => plan.id !== planId),
  };
}
