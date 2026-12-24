import type { FormationState } from "./formation";
import type { Theatre } from "./province";

export const OPERATION_PLAN_KINDS = ["defensive-line", "offensive-axis", "fallback-line"] as const;
export type OperationPlanKind = (typeof OPERATION_PLAN_KINDS)[number];

export interface FormationSectorAssignment {
  readonly formationId: string;
  readonly provinceId: string;
  /** Zero-based position of the assigned sector on the ordered plan route. */
  readonly sectorIndex: number;
}

export interface WithdrawalLink {
  readonly formationId: string;
  readonly fromProvinceId: string;
  readonly toProvinceId: string;
  /** Shortest deterministic friendly-territory path from the main front to the fallback sector. */
  readonly provincePathIds: readonly string[];
}

export interface ReserveAssignment {
  readonly formationId: string;
  /** Friendly province off the front route where the formation held when assigned. */
  readonly provinceId: string;
  readonly assignedAtTick: number;
}

export interface OperationPlan {
  readonly id: string;
  readonly kind: OperationPlanKind;
  readonly factionId: string;
  readonly formationAssignments: readonly FormationSectorAssignment[];
  readonly withdrawalLinks: readonly WithdrawalLink[];
  /** Defensive lines only. Never counted as frontline assignments; absent when empty. */
  readonly reserveAssignments?: readonly ReserveAssignment[];
  /** Set only for a fallback line linked to one defensive front. */
  readonly fallbackForPlanId: string | null;
  /** Ordered province route. Defensive/fallback lines stay friendly; offensive axes end at the first hostile province. */
  readonly provincePathIds: readonly string[];
  readonly createdAtTick: number;
}

export interface OperationState {
  readonly plans: readonly OperationPlan[];
  readonly nextSequence: number;
}

export interface NewOperationPlan {
  readonly kind: OperationPlanKind;
  /** The selected formation whose current province anchors the start of the drawn route. */
  readonly anchorFormationId: string;
  readonly formationIds: readonly string[];
  readonly provincePathIds: readonly string[];
  readonly createdAtTick: number;
  /** Required for fallback-line plans and must identify an existing defensive line. */
  readonly fallbackForPlanId?: string;
}

interface WithdrawalOption {
  readonly toProvinceId: string;
  readonly sectorIndex: number;
  readonly provincePathIds: readonly string[];
}

export function createOperationState(): OperationState {
  return { plans: [], nextSequence: 1 };
}

/** Every formation that already holds a frontline or reserve assignment. */
export function getAssignedFormationIds(state: OperationState): ReadonlySet<string> {
  return new Set(state.plans.flatMap((plan) =>
    [...plan.formationAssignments, ...(plan.reserveAssignments ?? [])].map((item) => item.formationId),
  ));
}

function provinceById(theatre: Theatre, provinceId: string) {
  const province = theatre.provinces.find((item) => item.id === provinceId);
  if (!province) throw new Error(`Unknown province ID: ${provinceId}`);
  return province;
}

/** Checks whether a province can be appended to a contiguous operation route. */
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
  if (!next || start.ownerId !== factionId) return false;
  if (!last.neighbourIds.includes(next.id) || !next.neighbourIds.includes(last.id)) return false;

  if (kind === "defensive-line" || kind === "fallback-line") {
    return last.ownerId === factionId && next.ownerId === factionId;
  }
  if (last.ownerId !== factionId) return false;
  return next.ownerId === factionId ||
    theatre.factions.some((faction) => faction.id === next.ownerId);
}

/** Returns the shortest friendly route; lexical neighbour order resolves equal-length routes. */
export function findFriendlyWithdrawalPath(
  theatre: Theatre,
  factionId: string,
  fromProvinceId: string,
  toProvinceId: string,
): readonly string[] | undefined {
  const start = provinceById(theatre, fromProvinceId);
  const destination = provinceById(theatre, toProvinceId);
  if (start.ownerId !== factionId || destination.ownerId !== factionId) return undefined;
  if (fromProvinceId === toProvinceId) return [fromProvinceId];

  const previous = new Map<string, string | null>([[fromProvinceId, null]]);
  const queue = [fromProvinceId];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const currentId = queue[cursor]!;
    const current = provinceById(theatre, currentId);
    const neighbours = [...current.neighbourIds].sort((left, right) => left.localeCompare(right));
    for (const nextId of neighbours) {
      if (previous.has(nextId)) continue;
      const next = theatre.provinces.find((item) => item.id === nextId);
      if (!next || next.ownerId !== factionId || !next.neighbourIds.includes(currentId)) continue;
      previous.set(nextId, currentId);
      if (nextId === toProvinceId) {
        const path = [toProvinceId];
        let step = currentId;
        while (step !== fromProvinceId) {
          path.push(step);
          const prior = previous.get(step);
          if (!prior) return undefined;
          step = prior;
        }
        path.push(fromProvinceId);
        return path.reverse();
      }
      queue.push(nextId);
    }
  }
  return undefined;
}

function createWithdrawalLinks(
  theatre: Theatre,
  factionId: string,
  parentAssignments: readonly FormationSectorAssignment[],
  formations: FormationState,
  selectedFormationIds: readonly string[],
  fallbackRoute: readonly string[],
): readonly WithdrawalLink[] {
  const formationById = new Map(formations.formations.map((formation) => [formation.id, formation]));
  const assignmentById = new Map(parentAssignments.map((assignment) => [assignment.formationId, assignment]));
  const sourceProvinceIds = new Set(parentAssignments.map((assignment) => assignment.provinceId));
  if (fallbackRoute.slice(1).some((provinceId) => sourceProvinceIds.has(provinceId))) {
    throw new Error("Fallback sectors must be behind the main front, not occupied main-front sectors.");
  }
  const targetIds = fallbackRoute.slice(1).filter((provinceId) => !sourceProvinceIds.has(provinceId));
  if (selectedFormationIds.length > targetIds.length) {
    throw new Error("The fallback line needs at least one distinct rear sector for every selected regiment.");
  }

  const optionsByFormation = new Map<string, WithdrawalOption[]>();
  const orderedSelected = [...selectedFormationIds]
    .map((formationId) => {
      const assignment = assignmentById.get(formationId);
      const formation = formationById.get(formationId);
      if (!assignment || !formation) {
        throw new Error(`Formation ${formationId} is not assigned to the linked defensive front.`);
      }
      if (formation.factionId !== factionId || formation.provinceId !== assignment.provinceId) {
        throw new Error(`Formation ${formationId} has moved or no longer belongs to the linked front; update the front before planning withdrawal.`);
      }
      if (formation.order.type !== "hold" || formation.movementProgressTicks !== 0) {
        throw new Error(`Formation ${formationId} must be holding its assigned front sector before a withdrawal link can be planned.`);
      }
      return { formationId, assignment };
    })
    .sort((left, right) =>
      left.assignment.sectorIndex - right.assignment.sectorIndex ||
      left.formationId.localeCompare(right.formationId),
    );

  for (const selected of orderedSelected) {
    const options = targetIds.flatMap((targetId, offset) => {
      const provincePathIds = findFriendlyWithdrawalPath(
        theatre, factionId, selected.assignment.provinceId, targetId,
      );
      return provincePathIds
        ? [{ toProvinceId: targetId, sectorIndex: offset + 1, provincePathIds }]
        : [];
    }).sort((left, right) =>
      left.provincePathIds.length - right.provincePathIds.length ||
      left.sectorIndex - right.sectorIndex,
    );
    if (options.length === 0) {
      throw new Error(`No friendly withdrawal route exists for ${selected.formationId}.`);
    }
    optionsByFormation.set(selected.formationId, options);
  }

  // Deterministic bipartite matching avoids placing two regiments in one fallback sector
  // and can reassign an earlier choice when a later regiment has fewer reachable sectors.
  const orderedForMatching = [...orderedSelected].sort((left, right) =>
    (optionsByFormation.get(left.formationId)?.length ?? 0) -
      (optionsByFormation.get(right.formationId)?.length ?? 0) ||
    left.assignment.sectorIndex - right.assignment.sectorIndex ||
    left.formationId.localeCompare(right.formationId),
  );
  const formationByTarget = new Map<string, string>();
  const optionByFormation = new Map<string, WithdrawalOption>();

  const assignTarget = (formationId: string, visited: Set<string>): boolean => {
    for (const option of optionsByFormation.get(formationId) ?? []) {
      if (visited.has(option.toProvinceId)) continue;
      visited.add(option.toProvinceId);
      const previousFormation = formationByTarget.get(option.toProvinceId);
      if (!previousFormation || assignTarget(previousFormation, visited)) {
        formationByTarget.set(option.toProvinceId, formationId);
        optionByFormation.set(formationId, option);
        return true;
      }
    }
    return false;
  };

  for (const selected of orderedForMatching) {
    if (!assignTarget(selected.formationId, new Set())) {
      throw new Error("The fallback line does not have enough distinct reachable sectors for these regiments.");
    }
  }

  return orderedSelected.map((selected) => {
    const option = optionByFormation.get(selected.formationId);
    if (!option) throw new Error(`No fallback sector was allocated to ${selected.formationId}.`);
    return {
      formationId: selected.formationId,
      fromProvinceId: selected.assignment.provinceId,
      toProvinceId: option.toProvinceId,
      provincePathIds: [...option.provincePathIds],
    };
  });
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

  if (input.kind === "fallback-line") {
    if (!input.fallbackForPlanId) {
      throw new Error("A fallback line must link to an existing defensive front.");
    }
    const parent = state.plans.find((plan) => plan.id === input.fallbackForPlanId);
    if (!parent || parent.kind !== "defensive-line") {
      throw new Error("A fallback line can only link to an existing defensive line.");
    }
    if (parent.factionId !== anchor.factionId) {
      throw new Error("A fallback line must belong to the same faction as its defensive front.");
    }
    if (state.plans.some((plan) => plan.kind === "fallback-line" && plan.fallbackForPlanId === parent.id)) {
      throw new Error("This defensive front already has a fallback line.");
    }
    const parentAssignments = new Map(parent.formationAssignments.map((item) => [item.formationId, item]));
    for (const formation of assignedFormations) {
      if (!parentAssignments.has(formation.id)) {
        throw new Error(`Formation ${formation.id} is not assigned to the linked defensive front.`);
      }
    }
    const withdrawalLinks = createWithdrawalLinks(
      theatre, anchor.factionId, parent.formationAssignments, formations,
      input.formationIds, input.provincePathIds,
    );
    const plan: OperationPlan = {
      id: `operation-${state.nextSequence}`,
      kind: input.kind,
      factionId: anchor.factionId,
      formationAssignments: [],
      withdrawalLinks,
      fallbackForPlanId: parent.id,
      provincePathIds: [...input.provincePathIds],
      createdAtTick: input.createdAtTick,
    };
    return { plans: [...state.plans, plan], nextSequence: state.nextSequence + 1 };
  }

  if (input.fallbackForPlanId) {
    throw new Error("Only fallback-line plans may link to a defensive front.");
  }
  if (input.kind === "offensive-axis") {
    const endpoint = provinceById(theatre, input.provincePathIds[input.provincePathIds.length - 1]!);
    if (endpoint.ownerId === anchor.factionId) {
      throw new Error("An offensive axis must terminate at hostile territory.");
    }
  }

  const routeIndex = new Map(input.provincePathIds.map((provinceId, index) => [provinceId, index]));
  const occupiedSectors = new Set<string>();
  const alreadyAssigned = getAssignedFormationIds(state);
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
        (input.kind === "offensive-axis" && sectorIndex === input.provincePathIds.length - 1)) {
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
    withdrawalLinks: [],
    fallbackForPlanId: null,
    provincePathIds: [...input.provincePathIds],
    createdAtTick: input.createdAtTick,
  };
  return { plans: [...state.plans, plan], nextSequence: state.nextSequence + 1 };
}

/** Detaches one regiment and keeps the linked contingency record consistent. */
export function removeFormationFromOperationPlan(
  state: OperationState,
  planId: string,
  formationId: string,
): OperationState {
  const plan = state.plans.find((item) => item.id === planId);
  if (!plan) throw new Error(`Unknown operation plan ID: ${planId}`);

  if (plan.kind === "fallback-line") {
    if (!plan.withdrawalLinks.some((item) => item.formationId === formationId)) {
      throw new Error(`Formation ${formationId} is not linked to fallback plan ${planId}.`);
    }
    const withdrawalLinks = plan.withdrawalLinks.filter((item) => item.formationId !== formationId);
    return {
      ...state,
      plans: withdrawalLinks.length === 0
        ? state.plans.filter((item) => item.id !== planId)
        : state.plans.map((item) => item.id === planId ? { ...item, withdrawalLinks } : item),
    };
  }

  if (!plan.formationAssignments.some((item) => item.formationId === formationId)) {
    throw new Error(`Formation ${formationId} is not assigned to operation ${planId}.`);
  }
  const formationAssignments = plan.formationAssignments.filter((item) => item.formationId !== formationId);
  const updatedPlans = state.plans.flatMap((item) => {
    if (item.id === planId) {
      return formationAssignments.length > 0 ? [{ ...item, formationAssignments }] : [];
    }
    if (item.kind === "fallback-line" && item.fallbackForPlanId === planId) {
      const withdrawalLinks = item.withdrawalLinks.filter((link) => link.formationId !== formationId);
      return withdrawalLinks.length > 0 ? [{ ...item, withdrawalLinks }] : [];
    }
    return [item];
  });
  return { ...state, plans: updatedPlans };
}

export function cancelOperationPlan(state: OperationState, planId: string): OperationState {
  const plan = state.plans.find((item) => item.id === planId);
  if (!plan) throw new Error(`Unknown operation plan ID: ${planId}`);
  return {
    ...state,
    plans: state.plans.filter((item) =>
      item.id !== planId && !(plan.kind === "defensive-line" && item.fallbackForPlanId === planId),
    ),
  };
}
