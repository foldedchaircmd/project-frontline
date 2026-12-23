import {
  issueRetreatOrder,
  type FormationState,
} from "./formation";
import type { OperationState } from "./operationPlan";
import { removeFormationFromOperationPlan } from "./operationPlan";
import type { Theatre } from "./province";
import type { SupplyState } from "./supply";
import type { SupplyCommodityState } from "./supplyClasses";
import { getFormationCommodityDemand } from "./supplyClasses";

export const MINIMUM_RETREAT_READINESS_PERCENT = 25;
export const MINIMUM_RETREAT_MOVEMENT_COVERAGE_PERCENT = 50;

export interface FallbackRetreatResult {
  readonly formations: FormationState;
  readonly operations: OperationState;
  readonly formationIds: readonly string[];
}

/**
 * Turns every linked contingency into a real retreat order, atomically.
 * All links must still be legal and each regiment must have one tick of food/fuel
 * reserves plus adequate current readiness and movement coverage.
 */
export function issueFallbackRetreats(
  formations: FormationState,
  theatre: Theatre,
  operations: OperationState,
  supply: SupplyState,
  supplyClasses: SupplyCommodityState,
  fallbackPlanId: string,
): FallbackRetreatResult {
  const fallback = operations.plans.find((plan) =>
    plan.id === fallbackPlanId && plan.kind === "fallback-line",
  );
  if (!fallback) throw new Error("Unknown fallback plan ID.");
  if (!fallback.fallbackForPlanId) {
    throw new Error("A fallback plan must remain linked to a defensive front.");
  }
  if (fallback.withdrawalLinks.length === 0) {
    throw new Error("This fallback plan has no regiments to withdraw.");
  }
  const parent = operations.plans.find((plan) =>
    plan.id === fallback.fallbackForPlanId && plan.kind === "defensive-line",
  );
  if (!parent) throw new Error("The defensive front linked to this fallback no longer exists.");

  let nextFormations = formations;
  const formationIds: string[] = [];
  const links = [...fallback.withdrawalLinks].sort((a, b) =>
    a.formationId.localeCompare(b.formationId),
  );

  // Validate every regiment before issuing any order: no partial retreat if one link is unsafe.
  for (const link of links) {
    const formation = nextFormations.formations.find((item) => item.id === link.formationId);
    if (!formation) throw new Error("Fallback regiment " + link.formationId + " no longer exists.");
    if (formation.factionId !== fallback.factionId ||
        formation.provinceId !== link.fromProvinceId ||
        formation.order.type !== "hold" || formation.movementProgressTicks !== 0) {
      throw new Error("Fallback regiment " + formation.id + " is no longer holding its assigned front sector.");
    }
    if (link.provincePathIds[0] !== link.fromProvinceId ||
        link.provincePathIds[link.provincePathIds.length - 1] !== link.toProvinceId ||
        link.provincePathIds.length < 2) {
      throw new Error("Fallback path for " + formation.id + " is malformed.");
    }
    for (let index = 0; index < link.provincePathIds.length; index += 1) {
      const province = theatre.provinces.find((item) => item.id === link.provincePathIds[index]);
      if (!province || province.ownerId !== formation.factionId) {
        throw new Error("Fallback route for " + formation.id + " is no longer friendly-held.");
      }
      if (index === 0) continue;
      const previous = theatre.provinces.find((item) => item.id === link.provincePathIds[index - 1]);
      if (!previous || !previous.neighbourIds.includes(province.id) ||
          !province.neighbourIds.includes(previous.id)) {
        throw new Error("Fallback route for " + formation.id + " is no longer contiguous.");
      }
    }

    const networkNode = supply.nodes.find((node) =>
      node.provinceId === formation.provinceId && node.factionId === formation.factionId,
    );
    if (!networkNode) {
      throw new Error("Fallback regiment " + formation.id + " has no local supply node for the withdrawal.");
    }
    const commodityNode = supplyClasses.nodes.find((node) => node.nodeId === networkNode.id);
    const generalReport = supply.reports[formation.id];
    const classReport = supplyClasses.reports[formation.id];
    if (!commodityNode || !generalReport || !classReport) {
      throw new Error("Current supply reports are unavailable for " + formation.id + ".");
    }
    if (generalReport.coveragePercent < MINIMUM_RETREAT_MOVEMENT_COVERAGE_PERCENT ||
        generalReport.readinessPercent < MINIMUM_RETREAT_READINESS_PERCENT ||
        classReport.movementCoveragePercent < MINIMUM_RETREAT_MOVEMENT_COVERAGE_PERCENT ||
        classReport.readinessPercent < MINIMUM_RETREAT_READINESS_PERCENT) {
      throw new Error("Fallback regiment " + formation.id + " lacks the supply readiness to withdraw safely.");
    }

    const demand = getFormationCommodityDemand(formation.personnel, formation.unitType);
    if (commodityNode.stock.food < demand.food) {
      throw new Error("Fallback regiment " + formation.id + " lacks one tick of food reserve.");
    }
    if (commodityNode.stock.fuel < demand.fuel) {
      throw new Error("Fallback regiment " + formation.id + " lacks one tick of fuel reserve.");
    }
    // Ammunition is deliberately not a movement prerequisite for an infantry withdrawal.

    nextFormations = issueRetreatOrder(
      nextFormations,
      theatre,
      formation.id,
      fallback.id,
      link.provincePathIds,
    );
    formationIds.push(formation.id);
  }

  let nextOperations = operations;
  for (const formationId of formationIds) {
    nextOperations = removeFormationFromOperationPlan(
      nextOperations,
      parent.id,
      formationId,
    );
  }

  return {
    formations: nextFormations,
    operations: nextOperations,
    formationIds,
  };
}
