import {
  SUPPLY_RESERVE_TICKS,
  findSupplyRoute,
  getEffectiveSupplyCapacity,
  getFormationSupplyPriority,
  type SupplyDeliveryReport,
  type SupplyState,
  getActiveSupplyEdgeId,
  getConvoyRaidLoss,
  getDeterministicRaidRoll,
  getSupplyEdgeRaidRisk,
  type SupplyRaidEvent,
} from "./supply";

export const SUPPLY_COMMODITIES = ["food", "ammunition", "fuel"] as const;
export type SupplyCommodity = (typeof SUPPLY_COMMODITIES)[number];
export type SupplyUnitType = "infantry" | "motorized" | "armour" | "artillery";

export interface SupplyQuantities {
  readonly food: number;
  readonly ammunition: number;
  readonly fuel: number;
}

export interface SupplyCommodityNodeInput {
  readonly nodeId: string;
  readonly initialStock: SupplyQuantities;
  readonly stockCapacity: SupplyQuantities;
  readonly restockTarget?: SupplyQuantities;
  readonly productionPerTick?: SupplyQuantities;
}

export interface SupplyCommodityNode {
  readonly nodeId: string;
  readonly factionId: string;
  readonly stock: SupplyQuantities;
  readonly stockCapacity: SupplyQuantities;
  readonly restockTarget: SupplyQuantities;
  readonly productionPerTick: SupplyQuantities;
  readonly dispatchCapacityPerTick: number;
}

export interface SupplyCommodityFormationInput {
  readonly id: string;
  readonly factionId: string;
  readonly provinceId: string;
  readonly personnel: number;
  readonly unitType?: SupplyUnitType;
}

export interface SupplyCommodityShipment {
  readonly id: string;
  readonly commodity: SupplyCommodity;
  readonly factionId: string;
  readonly originNodeId: string;
  readonly destinationNodeId: string;
  readonly routeNodeIds: readonly string[];
  readonly routeEdgeIds: readonly string[];
  readonly amount: number;
  readonly distanceKm: number;
  readonly totalTravelTicks: number;
  readonly remainingTravelTicks: number;
  readonly createdAtTick: number;
}

export interface SupplyCommodityStatus {
  readonly requested: number;
  readonly delivered: number;
  readonly coveragePercent: number;
  readonly reserveUnits: number;
}

export interface SupplyCommodityReport {
  readonly formationId: string;
  readonly provinceId: string;
  readonly byCommodity: Readonly<Record<SupplyCommodity, SupplyCommodityStatus>>;
  /** Food and required fuel govern the ability to move. */
  readonly movementCoveragePercent: number;
  /** Food and ammunition govern later combat effectiveness. */
  readonly combatCoveragePercent: number;
  readonly readinessPercent: number;
}

export interface SupplyCommodityState {
  readonly nodes: readonly SupplyCommodityNode[];
  readonly shipments: readonly SupplyCommodityShipment[];
  readonly reports: Readonly<Record<string, SupplyCommodityReport>>;
  readonly readinessByFormation: Readonly<Record<string, number>>;
  readonly raidEvents: readonly SupplyRaidEvent[];
  readonly nextShipmentSequence: number;
}

export const ZERO_SUPPLY_QUANTITIES: SupplyQuantities = {
  food: 0,
  ammunition: 0,
  fuel: 0,
};

function quantity(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0 || value > 1_000_000) {
    throw new RangeError(label + " must be a whole number from 0 to 1,000,000.");
  }
}

function validateQuantities(value: SupplyQuantities, label: string): void {
  for (const commodity of SUPPLY_COMMODITIES) quantity(value[commodity], label + " " + commodity);
}

function zeroQuantities(): SupplyQuantities {
  return { food: 0, ammunition: 0, fuel: 0 };
}

function addQuantity(
  left: SupplyQuantities,
  right: SupplyQuantities,
  capacities: SupplyQuantities,
): SupplyQuantities {
  return {
    food: Math.min(capacities.food, left.food + right.food),
    ammunition: Math.min(capacities.ammunition, left.ammunition + right.ammunition),
    fuel: Math.min(capacities.fuel, left.fuel + right.fuel),
  };
}

function compareIds(left: string, right: string): number {
  return left.localeCompare(right);
}

export function getFormationCommodityDemand(
  personnel: number,
  unitType: SupplyUnitType = "infantry",
): SupplyQuantities {
  quantity(personnel, "Formation personnel");
  const ceil = (divisor: number) => Math.ceil(personnel / divisor);
  switch (unitType) {
    case "infantry":
      return { food: ceil(75), ammunition: ceil(150), fuel: 0 };
    case "motorized":
      return { food: ceil(75), ammunition: ceil(120), fuel: ceil(90) };
    case "armour":
      return { food: ceil(120), ammunition: ceil(55), fuel: ceil(45) };
    case "artillery":
      return { food: ceil(120), ammunition: ceil(45), fuel: ceil(120) };
    default: {
      const exhaustive: never = unitType;
      throw new Error("Unsupported supply unit type: " + exhaustive);
    }
  }
}

export function createSupplyCommodityState(
  network: SupplyState,
  inputs: readonly SupplyCommodityNodeInput[],
): SupplyCommodityState {
  const byId = new Map(inputs.map((input) => [input.nodeId, input]));
  if (byId.size !== inputs.length) throw new Error("Duplicate commodity supply node configuration.");
  for (const input of inputs) {
    const node = network.nodes.find((candidate) => candidate.id === input.nodeId);
    if (!node) throw new Error("Commodity configuration references unknown supply node: " + input.nodeId);
    validateQuantities(input.initialStock, "Initial " + input.nodeId + " stock");
    validateQuantities(input.stockCapacity, input.nodeId + " stock capacity");
    validateQuantities(input.restockTarget ?? ZERO_SUPPLY_QUANTITIES, input.nodeId + " restock target");
    validateQuantities(input.productionPerTick ?? ZERO_SUPPLY_QUANTITIES, input.nodeId + " production");
    for (const commodity of SUPPLY_COMMODITIES) {
      if (input.initialStock[commodity] > input.stockCapacity[commodity]) {
        throw new RangeError(input.nodeId + " " + commodity + " stock exceeds its capacity.");
      }
      if ((input.restockTarget?.[commodity] ?? 0) > input.stockCapacity[commodity]) {
        throw new RangeError(input.nodeId + " " + commodity + " restock target exceeds capacity.");
      }
      if (node.kind !== "city" && (input.productionPerTick?.[commodity] ?? 0) > 0) {
        throw new Error("Only a city can autonomously produce commodity supplies.");
      }
    }
  }

  const nodes: SupplyCommodityNode[] = network.nodes.map((node) => {
    const input = byId.get(node.id);
    const stockCapacity = input?.stockCapacity ?? {
      food: node.storageCapacity,
      ammunition: node.storageCapacity,
      fuel: node.storageCapacity,
    };
    return {
      nodeId: node.id,
      factionId: node.factionId,
      stock: input?.initialStock ?? zeroQuantities(),
      stockCapacity,
      restockTarget: input?.restockTarget ?? zeroQuantities(),
      productionPerTick: input?.productionPerTick ?? zeroQuantities(),
      dispatchCapacityPerTick: node.source?.dispatchCapacityPerTick ?? 0,
    };
  }).sort((a, b) => compareIds(a.nodeId, b.nodeId));

  return {
    nodes,
    shipments: [],
    reports: {},
    readinessByFormation: {},
    raidEvents: [],
    nextShipmentSequence: 1,
  };
}

function syncCommodityNodes(
  state: SupplyCommodityState,
  network: SupplyState,
): SupplyCommodityNode[] {
  const existing = new Map(state.nodes.map((node) => [node.nodeId, node]));
  return network.nodes.map((node) => {
    const current = existing.get(node.id);
    if (current) {
      if (current.factionId !== node.factionId) {
        return { ...current, factionId: node.factionId };
      }
      return current;
    }
    // A newly constructed depot becomes a forward store without a second UI-side setup.
    const capacity = node.kind === "junction" ? 30 : Math.max(60, node.storageCapacity);
    return {
      nodeId: node.id,
      factionId: node.factionId,
      stock: zeroQuantities(),
      stockCapacity: { food: capacity, ammunition: capacity, fuel: capacity },
      restockTarget: node.kind === "depot"
        ? { food: Math.floor(capacity / 2), ammunition: Math.floor(capacity / 2), fuel: Math.floor(capacity / 2) }
        : zeroQuantities(),
      productionPerTick: zeroQuantities(),
      dispatchCapacityPerTick: node.source?.dispatchCapacityPerTick ?? 0,
    };
  }).sort((a, b) => compareIds(a.nodeId, b.nodeId));
}

function createEmptyReport(
  formation: SupplyCommodityFormationInput,
): SupplyCommodityReport {
  const demand = getFormationCommodityDemand(formation.personnel, formation.unitType ?? "infantry");
  const byCommodity = {} as Record<SupplyCommodity, SupplyCommodityStatus>;
  for (const commodity of SUPPLY_COMMODITIES) {
    byCommodity[commodity] = {
      requested: demand[commodity],
      delivered: 0,
      coveragePercent: demand[commodity] === 0 ? 100 : 0,
      reserveUnits: 0,
    };
  }
  const movementCoveragePercent = Math.min(
    byCommodity.food.coveragePercent,
    demand.fuel > 0 ? byCommodity.fuel.coveragePercent : 100,
  );
  const combatCoveragePercent = Math.min(
    byCommodity.food.coveragePercent,
    demand.ammunition > 0 ? byCommodity.ammunition.coveragePercent : 100,
  );
  return {
    formationId: formation.id,
    provinceId: formation.provinceId,
    byCommodity,
    movementCoveragePercent,
    combatCoveragePercent,
    readinessPercent: 0,
  };
}

export function stepSupplyCommodities(
  previous: SupplyCommodityState,
  network: SupplyState,
  formations: readonly SupplyCommodityFormationInput[],
  tick: number,
): SupplyCommodityState {
  if (!Number.isSafeInteger(tick) || tick < 1) {
    throw new RangeError("Simulation tick must be a positive safe integer.");
  }
  const nodes = syncCommodityNodes(previous, network);
  const nodeById = new Map(network.nodes.map((node) => [node.id, node]));
  const nodeByProvince = new Map(network.nodes.map((node) => [node.provinceId, node]));
  const stores = new Map(nodes.map((node) => [node.nodeId, { ...node.stock }]));
  const nodeState = new Map(nodes.map((node) => [node.nodeId, node]));

  // City industry produces each commodity independently and respects each stock ceiling.
  for (const node of nodes) {
    if (node.productionPerTick.food === 0 &&
        node.productionPerTick.ammunition === 0 &&
        node.productionPerTick.fuel === 0) continue;
    stores.set(node.nodeId, addQuantity(
      stores.get(node.nodeId) ?? zeroQuantities(),
      node.productionPerTick,
      node.stockCapacity,
    ));
  }

  const pending: SupplyCommodityShipment[] = [];
  const raidEvents: SupplyRaidEvent[] = [...previous.raidEvents];
  for (const shipment of [...previous.shipments].sort((a, b) => compareIds(a.id, b.id))) {
    const destination = nodeState.get(shipment.destinationNodeId);
    if (!destination) throw new Error("A commodity convoy has an unknown destination.");
    const activeEdgeId = getActiveSupplyEdgeId(shipment, network.edges);
    const activeEdge = network.edges.find((edge) => edge.id === activeEdgeId);
    const raidRiskPercent = activeEdge ? getSupplyEdgeRaidRisk(activeEdge) : 0;
    const raided = Boolean(activeEdge && raidRiskPercent > 0 &&
      getDeterministicRaidRoll(shipment.id, activeEdge.id, tick) < raidRiskPercent);
    const lostUnits = raided ? getConvoyRaidLoss(shipment.amount) : 0;
    const cargo = shipment.amount - lostUnits;
    if (activeEdge && lostUnits > 0) {
      raidEvents.push({
        id: "raid-" + shipment.id + "-" + activeEdge.id + "-" + tick,
        tick, shipmentId: shipment.id, cargoKind: shipment.commodity,
        edgeId: activeEdge.id, lostUnits, remainingUnits: cargo, raidRiskPercent,
      });
    }
    if (cargo <= 0) continue;
    const remainingTravelTicks = shipment.remainingTravelTicks - 1;
    if (remainingTravelTicks <= 0) {
      const current = stores.get(destination.nodeId) ?? zeroQuantities();
      stores.set(destination.nodeId, {
        ...current,
        [shipment.commodity]: Math.min(
          destination.stockCapacity[shipment.commodity],
          current[shipment.commodity] + cargo,
        ),
      });
    } else {
      pending.push({ ...shipment, amount: cargo, remainingTravelTicks });
    }
  }

  const ordered = [...formations].sort((a, b) => compareIds(a.id, b.id));
  const demandByNode = new Map<string, Array<{
    formation: SupplyCommodityFormationInput;
    demand: SupplyQuantities;
    priority: number;
  }>>();
  const reports: Record<string, SupplyCommodityReport> = {};
  const readiness: Record<string, number> = { ...previous.readinessByFormation };

  for (const formation of ordered) {
    const demand = getFormationCommodityDemand(formation.personnel, formation.unitType ?? "infantry");
    const networkNode = nodeByProvince.get(formation.provinceId);
    const commodityNode = networkNode ? nodeState.get(networkNode.id) : undefined;
    if (!networkNode || !commodityNode || networkNode.factionId !== formation.factionId) {
      const empty = createEmptyReport(formation);
      const readinessPercent = Math.max(0, (readiness[formation.id] ?? 100) - 2);
      readiness[formation.id] = readinessPercent;
      reports[formation.id] = { ...empty, readinessPercent };
      continue;
    }
    const entries = demandByNode.get(networkNode.id) ?? [];
    entries.push({
      formation,
      demand,
      priority: getFormationSupplyPriority(network, formation.id),
    });
    demandByNode.set(networkNode.id, entries);
  }

  const demandTotals = new Map<string, SupplyQuantities>();
  const maxPriority = new Map<string, number>();
  for (const [nodeId, entries] of demandByNode) {
    const total: Record<SupplyCommodity, number> = { food: 0, ammunition: 0, fuel: 0 };
    for (const entry of entries) {
      for (const commodity of SUPPLY_COMMODITIES) {
        total[commodity] += entry.demand[commodity];
      }
    }
    demandTotals.set(nodeId, total);
    maxPriority.set(nodeId, Math.max(...entries.map((entry) => entry.priority)));
    for (const entry of [...entries].sort((a, b) =>
      b.priority - a.priority || compareIds(a.formation.id, b.formation.id),
    )) {
      const current: Record<SupplyCommodity, number> = {
        ...(stores.get(nodeId) ?? zeroQuantities()),
      };
      const byCommodity = {} as Record<SupplyCommodity, SupplyCommodityStatus>;
      for (const commodity of SUPPLY_COMMODITIES) {
        const delivered = Math.min(current[commodity], entry.demand[commodity]);
        current[commodity] -= delivered;
        byCommodity[commodity] = {
          requested: entry.demand[commodity],
          delivered,
          coveragePercent: entry.demand[commodity] === 0
            ? 100
            : Math.floor(delivered * 100 / entry.demand[commodity]),
          reserveUnits: 0,
        };
      }
      stores.set(nodeId, current);
      const foodCoverage = byCommodity.food.coveragePercent;
      const readinessBefore = readiness[entry.formation.id] ?? 100;
      const readinessPercent = foodCoverage >= 100
        ? Math.min(100, readinessBefore + 1)
        : Math.max(0, readinessBefore - (foodCoverage >= 50 ? 1 : 2));
      readiness[entry.formation.id] = readinessPercent;
      const movementCoveragePercent = Math.min(
        foodCoverage,
        entry.demand.fuel > 0 ? byCommodity.fuel.coveragePercent : 100,
      );
      const combatCoveragePercent = Math.min(
        foodCoverage,
        entry.demand.ammunition > 0 ? byCommodity.ammunition.coveragePercent : 100,
      );
      reports[entry.formation.id] = {
        formationId: entry.formation.id,
        provinceId: entry.formation.provinceId,
        byCommodity,
        movementCoveragePercent,
        combatCoveragePercent,
        readinessPercent,
      };
    }
  }

  const inbound = new Map<string, number>();
  for (const shipment of pending) {
    const key = shipment.destinationNodeId + ":" + shipment.commodity;
    inbound.set(key, (inbound.get(key) ?? 0) + shipment.amount);
  }
  const edgeCapacity = new Map(network.edges.map((edge) =>
    [edge.id, getEffectiveSupplyCapacity(edge)],
  ));
  // The base supply system already dispatched its convoys this tick; specialist cargo shares the remaining capacity.
  for (const shipment of network.shipments) {
    for (const edgeId of shipment.routeEdgeIds) {
      if (!edgeCapacity.has(edgeId)) continue;
      edgeCapacity.set(edgeId, Math.max(0, (edgeCapacity.get(edgeId) ?? 0) - shipment.amount));
    }
  }
  for (const shipment of previous.shipments) {
    for (const edgeId of shipment.routeEdgeIds) {
      if (!edgeCapacity.has(edgeId)) continue;
      edgeCapacity.set(edgeId, Math.max(0, (edgeCapacity.get(edgeId) ?? 0) - shipment.amount));
    }
  }
  const sourceDispatch = new Map(nodes.map((node) => {
    const alreadyDispatched = network.shipments
      .filter((shipment) => shipment.createdAtTick === tick && shipment.originNodeId === node.nodeId)
      .reduce((sum, shipment) => sum + shipment.amount, 0);
    return [node.nodeId, Math.max(0, node.dispatchCapacityPerTick - alreadyDispatched)];
  }));
  const created: SupplyCommodityShipment[] = [];
  let sequence = previous.nextShipmentSequence;

  const destinations = new Set(demandByNode.keys());
  for (const node of nodes) {
    if (SUPPLY_COMMODITIES.some((commodity) => node.restockTarget[commodity] > 0)) {
      destinations.add(node.nodeId);
    }
  }
  const orderedDestinations = [...destinations].sort((a, b) =>
    (maxPriority.get(b) ?? 2) - (maxPriority.get(a) ?? 2) || compareIds(a, b),
  );

  for (const destinationId of orderedDestinations) {
    const destination = nodeState.get(destinationId);
    const networkDestination = nodeById.get(destinationId);
    if (!destination || !networkDestination) continue;
    const formationDemand = demandTotals.get(destinationId) ?? zeroQuantities();
    for (const commodity of SUPPLY_COMMODITIES) {
      const reserveTarget = Math.min(
        destination.stockCapacity[commodity],
        Math.max(
          formationDemand[commodity] * SUPPLY_RESERVE_TICKS,
          destination.restockTarget[commodity],
        ),
      );
      const inboundKey = destinationId + ":" + commodity;
      let inboundUnits = inbound.get(inboundKey) ?? 0;
      let deficit = Math.max(
        0,
        reserveTarget - (stores.get(destinationId)?.[commodity] ?? 0) - inboundUnits,
      );

      while (deficit > 0) {
        const candidates: Array<{ sourceNode: SupplyCommodityNode; route: ReturnType<typeof findSupplyRoute> }> = [];
        for (const sourceNode of nodes) {
          if (sourceNode.nodeId === destinationId || sourceNode.factionId !== destination.factionId ||
              sourceNode.dispatchCapacityPerTick <= 0) continue;
          const sourceDemand = demandTotals.get(sourceNode.nodeId) ?? zeroQuantities();
          const protectedStock = sourceDemand[commodity] * SUPPLY_RESERVE_TICKS;
          const availableStock = (stores.get(sourceNode.nodeId)?.[commodity] ?? 0) - protectedStock;
          const dispatch = sourceDispatch.get(sourceNode.nodeId) ?? 0;
          if (availableStock <= 0 || dispatch <= 0) continue;
          const route = findSupplyRoute(
            sourceNode.nodeId,
            destinationId,
            destination.factionId,
            nodeById,
            network.edges,
            edgeCapacity,
          );
          if (route && route.edgeIds.length > 0) candidates.push({ sourceNode, route });
        }
        candidates.sort((a, b) =>
          (a.route?.travelTicks ?? Number.MAX_SAFE_INTEGER) -
            (b.route?.travelTicks ?? Number.MAX_SAFE_INTEGER) ||
          (a.route?.distanceKm ?? Number.MAX_SAFE_INTEGER) -
            (b.route?.distanceKm ?? Number.MAX_SAFE_INTEGER) ||
          compareIds(a.sourceNode.nodeId, b.sourceNode.nodeId),
        );
        const chosen = candidates[0];
        if (!chosen?.route) break;
        const sourceStock = stores.get(chosen.sourceNode.nodeId)?.[commodity] ?? 0;
        const localDemand = (demandTotals.get(chosen.sourceNode.nodeId) ?? zeroQuantities())[commodity];
        const protectedStock = localDemand * SUPPLY_RESERVE_TICKS;
        const amount = Math.min(
          deficit,
          sourceStock - protectedStock,
          sourceDispatch.get(chosen.sourceNode.nodeId) ?? 0,
          ...chosen.route.edgeIds.map((edgeId) => edgeCapacity.get(edgeId) ?? 0),
        );
        if (amount <= 0) break;

        const currentSource = stores.get(chosen.sourceNode.nodeId) ?? zeroQuantities();
        stores.set(chosen.sourceNode.nodeId, {
          ...currentSource,
          [commodity]: currentSource[commodity] - amount,
        });
        sourceDispatch.set(
          chosen.sourceNode.nodeId,
          (sourceDispatch.get(chosen.sourceNode.nodeId) ?? 0) - amount,
        );
        for (const edgeId of chosen.route.edgeIds) {
          edgeCapacity.set(edgeId, (edgeCapacity.get(edgeId) ?? 0) - amount);
        }

        created.push({
          id: "class-convoy-" + String(tick).padStart(6, "0") + "-" +
            String(sequence).padStart(6, "0"),
          commodity,
          factionId: destination.factionId,
          originNodeId: chosen.sourceNode.nodeId,
          destinationNodeId: destinationId,
          routeNodeIds: [...chosen.route.nodeIds],
          routeEdgeIds: [...chosen.route.edgeIds],
          amount,
          distanceKm: chosen.route.distanceKm,
          totalTravelTicks: chosen.route.travelTicks,
          remainingTravelTicks: chosen.route.travelTicks,
          createdAtTick: tick,
        });
        sequence += 1;
        inboundUnits += amount;
        inbound.set(inboundKey, inboundUnits);
        deficit = Math.max(
          0,
          reserveTarget - (stores.get(destinationId)?.[commodity] ?? 0) - inboundUnits,
        );
      }
    }
  }

  const finalNodes = nodes.map((node) => ({
    ...node,
    stock: stores.get(node.nodeId) ?? node.stock,
  }));
  const finalByProvince = new Map(finalNodes.map((node) => [node.nodeId, node]));
  for (const formation of ordered) {
    const report = reports[formation.id];
    if (!report) continue;
    const networkNode = nodeByProvince.get(formation.provinceId);
    const finalNode = networkNode ? finalByProvince.get(networkNode.id) : undefined;
    if (!finalNode || finalNode.factionId !== formation.factionId) continue;
    const byCommodity = {} as Record<SupplyCommodity, SupplyCommodityStatus>;
    for (const commodity of SUPPLY_COMMODITIES) {
      byCommodity[commodity] = {
        ...report.byCommodity[commodity],
        reserveUnits: finalNode.stock[commodity],
      };
    }
    reports[formation.id] = { ...report, byCommodity };
  }

  return {
    ...previous,
    nodes: finalNodes,
    shipments: [...pending, ...created].sort((a, b) => compareIds(a.id, b.id)),
    reports,
    readinessByFormation: readiness,
    raidEvents: raidEvents.slice(-500),
    nextShipmentSequence: sequence,
  };
}

export function mergeSupplyClassMovementReports(
  baseReports: Readonly<Record<string, SupplyDeliveryReport>>,
  classReports: Readonly<Record<string, SupplyCommodityReport>>,
): Readonly<Record<string, SupplyDeliveryReport>> {
  const merged: Record<string, SupplyDeliveryReport> = { ...baseReports };
  for (const [formationId, classReport] of Object.entries(classReports)) {
    const base = merged[formationId];
    if (!base) continue;
    merged[formationId] = {
      ...base,
      coveragePercent: Math.min(base.coveragePercent, classReport.movementCoveragePercent),
      readinessPercent: Math.min(base.readinessPercent, classReport.readinessPercent),
    };
  }
  return merged;
}
