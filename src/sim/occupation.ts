import type { CombatState } from "./combat";
import type { FormationState, InfantryFormation } from "./formation";
import type { Theatre } from "./province";
import type { SupplyState } from "./supply";
import {
  getFormationCommodityDemand,
  type SupplyCommodityState,
} from "./supplyClasses";

export const OCCUPATION_TICKS = 4;
export const MINIMUM_OCCUPATION_COVERAGE_PERCENT = 50;
export const MINIMUM_OCCUPATION_READINESS_PERCENT = 25;
export const MAX_OCCUPATION_EVENTS = 100;

export interface OccupationOrder {
  readonly id: string;
  readonly formationId: string;
  readonly factionId: string;
  readonly originProvinceId: string;
  readonly targetProvinceId: string;
  readonly startedAtTick: number;
  readonly progressTicks: number;
}

export interface OccupationEvent {
  readonly id: string;
  readonly tick: number;
  readonly formationId: string;
  readonly factionId: string;
  readonly targetProvinceId: string;
  readonly status: "completed" | "cancelled";
  readonly reason: string;
}

export interface ProvinceControlState {
  /** Mutable controller overlay. Geographic province records remain immutable. */
  readonly controllerByProvince: Readonly<Record<string, string>>;
  readonly orders: readonly OccupationOrder[];
  readonly events: readonly OccupationEvent[];
  readonly nextSequence: number;
}

export interface OccupationStepResult {
  readonly control: ProvinceControlState;
  readonly formations: FormationState;
  readonly supply: SupplyState;
  readonly supplyClasses: SupplyCommodityState;
}

function requireId(value: string, label: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(label + " must not be empty.");
  }
}

export function createProvinceControlState(theatre: Theatre): ProvinceControlState {
  const controllerByProvince: Record<string, string> = {};
  for (const province of theatre.provinces) {
    requireId(province.id, "Province ID");
    if (controllerByProvince[province.id]) {
      throw new Error("Duplicate province ID: " + province.id);
    }
    if (!theatre.factions.some((faction) => faction.id === province.ownerId)) {
      throw new Error("Province " + province.id + " has an unknown initial controller.");
    }
    controllerByProvince[province.id] = province.ownerId;
  }
  return {
    controllerByProvince,
    orders: [],
    events: [],
    nextSequence: 1,
  };
}

export function getControlledTheatre(
  theatre: Theatre,
  control: ProvinceControlState,
): Theatre {
  const knownProvinceIds = new Set(theatre.provinces.map((province) => province.id));
  for (const provinceId of Object.keys(control.controllerByProvince)) {
    if (!knownProvinceIds.has(provinceId)) {
      throw new Error("Control state references unknown province: " + provinceId);
    }
  }
  return {
    factions: theatre.factions,
    provinces: theatre.provinces.map((province) => {
      const ownerId = control.controllerByProvince[province.id];
      if (!ownerId || !theatre.factions.some((faction) => faction.id === ownerId)) {
        throw new Error("Province " + province.id + " has no valid current controller.");
      }
      return ownerId === province.ownerId ? province : { ...province, ownerId };
    }),
  };
}

function hasOccupationSupply(
  formation: InfantryFormation,
  supply: SupplyState,
  supplyClasses: SupplyCommodityState,
): boolean {
  const generalReport = supply.reports[formation.id];
  const classReport = supplyClasses.reports[formation.id];
  if (!generalReport || !classReport ||
      generalReport.coveragePercent < MINIMUM_OCCUPATION_COVERAGE_PERCENT ||
      generalReport.readinessPercent < MINIMUM_OCCUPATION_READINESS_PERCENT ||
      classReport.movementCoveragePercent < MINIMUM_OCCUPATION_COVERAGE_PERCENT ||
      classReport.readinessPercent < MINIMUM_OCCUPATION_READINESS_PERCENT) return false;

  const networkNode = supply.nodes.find((node) =>
    node.provinceId === formation.provinceId && node.factionId === formation.factionId,
  );
  const commodityNode = networkNode
    ? supplyClasses.nodes.find((node) => node.nodeId === networkNode.id)
    : undefined;
  if (!commodityNode) return false;

  const demand = getFormationCommodityDemand(formation.personnel, formation.unitType);
  return commodityNode.stock.food >= demand.food &&
    commodityNode.stock.fuel >= demand.fuel;
}

function hasLivingDefenders(
  formations: FormationState,
  provinceId: string,
  factionId: string,
): boolean {
  return formations.formations.some((formation) =>
    formation.provinceId === provinceId &&
    formation.factionId !== factionId &&
    formation.personnel > 0,
  );
}

function reportClearedTarget(
  combat: CombatState,
  formationId: string,
  targetProvinceId: string,
): boolean {
  return [...combat.reports].reverse().some((report) =>
    report.targetProvinceId === targetProvinceId &&
    report.outcome === "unopposed" &&
    report.attackerFormationIds.includes(formationId),
  );
}

export function getAvailableOccupationTarget(
  control: ProvinceControlState,
  theatre: Theatre,
  formations: FormationState,
  combat: CombatState,
  supply: SupplyState,
  supplyClasses: SupplyCommodityState,
  formationId: string,
): string | undefined {
  const formation = formations.formations.find((item) => item.id === formationId);
  if (!formation || formation.order.type !== "hold" ||
      formation.movementProgressTicks !== 0 || !hasOccupationSupply(formation, supply, supplyClasses)) {
    return undefined;
  }

  const currentTheatre = getControlledTheatre(theatre, control);
  const origin = currentTheatre.provinces.find((province) => province.id === formation.provinceId);
  if (!origin) return undefined;

  const latestCleared = [...combat.reports].reverse().find((report) =>
    report.attackerFormationIds.includes(formationId) &&
    report.outcome === "unopposed" &&
    origin.neighbourIds.includes(report.targetProvinceId),
  );
  if (!latestCleared) return undefined;

  const target = currentTheatre.provinces.find((province) =>
    province.id === latestCleared.targetProvinceId,
  );
  if (!target || target.ownerId === formation.factionId ||
      !target.neighbourIds.includes(origin.id) ||
      hasLivingDefenders(formations, target.id, formation.factionId)) return undefined;
  if (control.orders.some((order) => order.targetProvinceId === target.id)) return undefined;
  if (control.orders.some((order) => order.formationId === formation.id)) return undefined;
  return target.id;
}

/** Starts a separate, explicit occupation action after a cleared unopposed engagement. */
export function issueOccupationOrder(
  control: ProvinceControlState,
  theatre: Theatre,
  formations: FormationState,
  combat: CombatState,
  supply: SupplyState,
  supplyClasses: SupplyCommodityState,
  formationId: string,
  tick: number,
): ProvinceControlState {
  requireId(formationId, "Formation ID");
  if (!Number.isSafeInteger(tick) || tick < 0) {
    throw new RangeError("Occupation start tick must be a non-negative safe integer.");
  }
  if (!Number.isSafeInteger(control.nextSequence) || control.nextSequence < 1) {
    throw new RangeError("Occupation sequence must be a positive safe integer.");
  }
  const targetProvinceId = getAvailableOccupationTarget(
    control, theatre, formations, combat, supply, supplyClasses, formationId,
  );
  if (!targetProvinceId) {
    throw new Error("Occupation requires a cleared adjacent sector, a stationary formation and adequate food/supply readiness.");
  }
  const formation = formations.formations.find((item) => item.id === formationId);
  if (!formation) throw new Error("Unknown occupation formation.");

  const order: OccupationOrder = {
    id: "occupation-" + String(control.nextSequence).padStart(5, "0"),
    formationId,
    factionId: formation.factionId,
    originProvinceId: formation.provinceId,
    targetProvinceId,
    startedAtTick: tick,
    progressTicks: 0,
  };
  return {
    ...control,
    orders: [...control.orders, order].sort((left, right) => left.id.localeCompare(right.id)),
    nextSequence: control.nextSequence + 1,
  };
}

function updateCapturedSupply(
  supply: SupplyState,
  supplyClasses: SupplyCommodityState,
  provinceId: string,
  newFactionId: string,
): { supply: SupplyState; supplyClasses: SupplyCommodityState } {
  const capturedNodeIds = new Set(
    supply.nodes.filter((node) => node.provinceId === provinceId).map((node) => node.id),
  );
  const nodes = supply.nodes.map((node) => {
    if (!capturedNodeIds.has(node.id)) return node;
    return {
      ...node,
      factionId: newFactionId,
      // Captured industrial sites lose their autonomous output until a later recovery system.
      source: node.source
        ? { ...node.source, productionPerTick: 0, constructionPointsPerTick: 0 }
        : null,
    };
  });
  const commodityNodes = supplyClasses.nodes.map((node) =>
    capturedNodeIds.has(node.nodeId) ? { ...node, factionId: newFactionId } : node,
  );
  return {
    supply: { ...supply, nodes },
    supplyClasses: { ...supplyClasses, nodes: commodityNodes },
  };
}

function routeHasActiveConvoy(
  supply: SupplyState,
  supplyClasses: SupplyCommodityState,
  provinceId: string,
): boolean {
  const nodeIds = new Set(supply.nodes
    .filter((node) => node.provinceId === provinceId)
    .map((node) => node.id));
  return supply.shipments.some((shipment) =>
    shipment.routeNodeIds.some((nodeId) => nodeIds.has(nodeId)),
  ) || supplyClasses.shipments.some((shipment) =>
    shipment.routeNodeIds.some((nodeId) => nodeIds.has(nodeId)),
  );
}

export function stepOccupation(
  previous: ProvinceControlState,
  theatre: Theatre,
  formations: FormationState,
  supply: SupplyState,
  supplyClasses: SupplyCommodityState,
  tick: number,
): OccupationStepResult {
  if (!Number.isSafeInteger(tick) || tick < 1) {
    throw new RangeError("Occupation tick must be a positive safe integer.");
  }
  if (previous.orders.length === 0) {
    return { control: previous, formations, supply, supplyClasses };
  }

  let control = previous;
  let nextFormations = [...formations.formations];
  let nextSupply = supply;
  let nextSupplyClasses = supplyClasses;
  const current = () => getControlledTheatre(theatre, control);

  for (const order of [...previous.orders].sort((left, right) => left.id.localeCompare(right.id))) {
    const formation = nextFormations.find((item) => item.id === order.formationId);
    const currentTheatre = current();
    const origin = currentTheatre.provinces.find((province) => province.id === order.originProvinceId);
    const target = currentTheatre.provinces.find((province) => province.id === order.targetProvinceId);
    let cancellationReason: string | undefined;

    if (!formation || formation.factionId !== order.factionId ||
        formation.provinceId !== order.originProvinceId ||
        formation.order.type !== "hold" || formation.movementProgressTicks !== 0) {
      cancellationReason = "The occupying formation left its staging sector or received another order.";
    } else if (!origin || !target || target.ownerId === order.factionId ||
        !origin.neighbourIds.includes(target.id) ||
        !target.neighbourIds.includes(origin.id)) {
      cancellationReason = "The target is no longer hostile-held and adjacent.";
    } else if (hasLivingDefenders({ formations: nextFormations }, target.id, order.factionId)) {
      cancellationReason = "Enemy defenders returned to the sector.";
    } else if (routeHasActiveConvoy(nextSupply, nextSupplyClasses, target.id)) {
      // Do not transfer a logistics node while a convoy is still routed through it.
      continue;
    }

    if (cancellationReason) {
      const event: OccupationEvent = {
        id: order.id + "-cancelled-" + tick,
        tick, formationId: order.formationId, factionId: order.factionId,
        targetProvinceId: order.targetProvinceId, status: "cancelled",
        reason: cancellationReason,
      };
      control = {
        ...control,
        orders: control.orders.filter((item) => item.id !== order.id),
        events: [...control.events, event].slice(-MAX_OCCUPATION_EVENTS),
      };
      continue;
    }
    if (!formation || !hasOccupationSupply(formation, nextSupply, nextSupplyClasses)) {
      // A supply shortfall pauses occupation; the player can restore the route and resume.
      continue;
    }

    const progressTicks = order.progressTicks + 1;
    if (progressTicks < OCCUPATION_TICKS) {
      control = {
        ...control,
        orders: control.orders.map((item) => item.id === order.id ? { ...item, progressTicks } : item),
      };
      continue;
    }

    const controllerByProvince = {
      ...control.controllerByProvince,
      [order.targetProvinceId]: order.factionId,
    };
    const event: OccupationEvent = {
      id: order.id + "-completed",
      tick, formationId: order.formationId, factionId: order.factionId,
      targetProvinceId: order.targetProvinceId, status: "completed",
      reason: "The sector was cleared, secured and occupied.",
    };
    control = {
      ...control,
      controllerByProvince,
      orders: control.orders.filter((item) => item.id !== order.id),
      events: [...control.events, event].slice(-MAX_OCCUPATION_EVENTS),
    };
    nextFormations = nextFormations.map((item) => item.id === order.formationId
      ? { ...item, provinceId: order.targetProvinceId, order: { type: "hold" }, movementProgressTicks: 0 }
      : item);
    const captured = updateCapturedSupply(
      nextSupply, nextSupplyClasses, order.targetProvinceId, order.factionId,
    );
    nextSupply = captured.supply;
    nextSupplyClasses = captured.supplyClasses;
  }

  return {
    control,
    formations: { formations: nextFormations },
    supply: nextSupply,
    supplyClasses: nextSupplyClasses,
  };
}
