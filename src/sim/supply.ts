export const SUPPLY_RESERVE_TICKS = 3;
export const DEFAULT_SUPPLY_PRIORITY = 2;
export const SUPPLY_PRIORITIES = [1, 2, 3] as const;
export type SupplyPriority = (typeof SUPPLY_PRIORITIES)[number];
export type SupplyNodeKind = "junction" | "depot" | "city" | "port";
export type SupplyTransportMode = "road" | "rail";

export interface SupplyFormationInput {
  readonly id: string;
  readonly factionId: string;
  readonly provinceId: string;
  readonly personnel: number;
}
export interface SupplySourceState {
  readonly stock: number;
  readonly stockCapacity: number;
  readonly dispatchCapacityPerTick: number;
}
export interface SupplyNode {
  readonly id: string;
  readonly provinceId: string;
  readonly factionId: string;
  readonly kind: SupplyNodeKind;
  readonly storedSupply: number;
  readonly storageCapacity: number;
  readonly source: SupplySourceState | null;
}
export interface SupplyNodeInput {
  readonly id: string;
  readonly provinceId: string;
  readonly factionId: string;
  readonly kind: SupplyNodeKind;
  readonly initialStoredSupply: number;
  readonly storageCapacity: number;
  readonly source?: {
    readonly initialStock: number;
    readonly stockCapacity: number;
    readonly dispatchCapacityPerTick: number;
  };
}
export interface SupplyEdge {
  readonly id: string;
  readonly fromNodeId: string;
  readonly toNodeId: string;
  readonly mode: SupplyTransportMode;
  readonly distanceKm: number;
  readonly travelTicks: number;
  readonly capacityPerTick: number;
  readonly damagePercent: number;
  readonly interdictionPercent: number;
}
export interface SupplyShipment {
  readonly id: string;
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
export interface SupplyDeliveryReport {
  readonly formationId: string;
  readonly provinceId: string;
  readonly requestedUnits: number;
  readonly deliveredUnits: number;
  readonly coveragePercent: number;
  readonly reserveUnits: number;
  readonly readinessPercent: number;
}
export interface SupplyState {
  readonly nodes: readonly SupplyNode[];
  readonly edges: readonly SupplyEdge[];
  readonly shipments: readonly SupplyShipment[];
  readonly formationPriorities: Readonly<Record<string, SupplyPriority>>;
  readonly formationReadinessPercent: Readonly<Record<string, number>>;
  readonly reports: Readonly<Record<string, SupplyDeliveryReport>>;
  readonly nextShipmentSequence: number;
}
interface Route {
  readonly nodeIds: readonly string[];
  readonly edgeIds: readonly string[];
  readonly travelTicks: number;
  readonly distanceKm: number;
}

function requireId(value: string, label: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(label + " must not be empty.");
  }
}
function requireInteger(value: number, minimum: number, maximum: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(label + " must be an integer from " + minimum + " to " + maximum + ".");
  }
}
function requirePercent(value: number, label: string): void {
  requireInteger(value, 0, 100, label);
}
function compareRoutes(left: Route, right: Route): number {
  return left.travelTicks - right.travelTicks ||
    left.distanceKm - right.distanceKm ||
    left.nodeIds.join("/").localeCompare(right.nodeIds.join("/")) ||
    left.edgeIds.join("/").localeCompare(right.edgeIds.join("/"));
}

export function getInfantrySupplyDemand(personnel: number): number {
  requireInteger(personnel, 0, 1_000_000, "Formation personnel");
  return Math.ceil(personnel / 75);
}

export function createSupplyState(
  theatre: {
    readonly factions: readonly { readonly id: string }[];
    readonly provinces: readonly { readonly id: string; readonly ownerId: string }[];
  },
  nodeInputs: readonly SupplyNodeInput[],
  edges: readonly SupplyEdge[],
): SupplyState {
  if (nodeInputs.length === 0) throw new Error("A supply network needs at least one node.");
  const factionIds = new Set(theatre.factions.map((faction) => faction.id));
  const provinces = new Map(theatre.provinces.map((province) => [province.id, province]));
  const nodeIds = new Set<string>();
  const provinceIds = new Set<string>();

  const nodes = nodeInputs.map((input): SupplyNode => {
    requireId(input.id, "Supply node ID");
    if (nodeIds.has(input.id)) throw new Error("Duplicate supply node ID: " + input.id);
    nodeIds.add(input.id);
    if (provinceIds.has(input.provinceId)) {
      throw new Error("A province can have only one supply node: " + input.provinceId);
    }
    provinceIds.add(input.provinceId);
    const province = provinces.get(input.provinceId);
    if (!province) throw new Error("Unknown supply province ID: " + input.provinceId);
    if (!factionIds.has(input.factionId)) throw new Error("Unknown supply faction ID: " + input.factionId);
    if (province.ownerId !== input.factionId) {
      throw new Error("A supply node must be controlled by its assigned faction.");
    }
    if (!["junction", "depot", "city", "port"].includes(input.kind)) {
      throw new Error("Unsupported supply node kind: " + String(input.kind));
    }
    requireInteger(input.storageCapacity, 1, 1_000_000, "Supply storage capacity");
    requireInteger(input.initialStoredSupply, 0, input.storageCapacity, "Initial stored supply");
    let source: SupplySourceState | null = null;
    if (input.source) {
      if (input.kind === "junction") throw new Error("A junction cannot be a supply source.");
      requireInteger(input.source.stockCapacity, 1, 1_000_000, "Source stock capacity");
      requireInteger(input.source.initialStock, 0, input.source.stockCapacity, "Initial source stock");
      requireInteger(input.source.dispatchCapacityPerTick, 1, 1_000_000, "Source dispatch capacity");
      source = {
        stock: input.source.initialStock,
        stockCapacity: input.source.stockCapacity,
        dispatchCapacityPerTick: input.source.dispatchCapacityPerTick,
      };
    } else if (input.kind !== "junction") {
      throw new Error("A depot, city or port must have a supply source.");
    }
    return {
      id: input.id, provinceId: input.provinceId, factionId: input.factionId,
      kind: input.kind, storedSupply: input.initialStoredSupply,
      storageCapacity: input.storageCapacity, source,
    };
  });

  const edgeIds = new Set<string>();
  const checkedEdges = edges.map((edge): SupplyEdge => {
    requireId(edge.id, "Supply edge ID");
    if (edgeIds.has(edge.id)) throw new Error("Duplicate supply edge ID: " + edge.id);
    edgeIds.add(edge.id);
    if (edge.fromNodeId === edge.toNodeId) throw new Error("A supply edge cannot connect a node to itself.");
    const from = nodes.find((node) => node.id === edge.fromNodeId);
    const to = nodes.find((node) => node.id === edge.toNodeId);
    if (!from || !to) throw new Error("A supply edge references an unknown node.");
    if (from.factionId !== to.factionId) {
      throw new Error("A supply route cannot cross a hostile-controlled node.");
    }
    if (edge.mode !== "road" && edge.mode !== "rail") throw new Error("Unsupported supply transport mode.");
    if (!Number.isFinite(edge.distanceKm) || edge.distanceKm <= 0) {
      throw new RangeError("Supply edge distance must be a positive finite number.");
    }
    requireInteger(edge.travelTicks, 1, 10_000, "Supply edge travel time");
    requireInteger(edge.capacityPerTick, 1, 1_000_000, "Supply edge capacity");
    requirePercent(edge.damagePercent, "Supply edge damage");
    requirePercent(edge.interdictionPercent, "Supply edge interdiction");
    return { ...edge };
  });

  return {
    nodes, edges: checkedEdges, shipments: [],
    formationPriorities: {}, formationReadinessPercent: {}, reports: {},
    nextShipmentSequence: 1,
  };
}

export function setFormationSupplyPriority(
  state: SupplyState, formationId: string, priority: SupplyPriority,
): SupplyState {
  requireId(formationId, "Formation ID");
  if (!(SUPPLY_PRIORITIES as readonly number[]).includes(priority)) {
    throw new RangeError("Supply priority must be 1 (low), 2 (normal) or 3 (high).");
  }
  return { ...state, formationPriorities: { ...state.formationPriorities, [formationId]: priority } };
}
export function getFormationSupplyPriority(state: SupplyState, formationId: string): SupplyPriority {
  return state.formationPriorities[formationId] ?? DEFAULT_SUPPLY_PRIORITY;
}
export function setSupplyEdgeCondition(
  state: SupplyState,
  edgeId: string,
  condition: { readonly damagePercent?: number; readonly interdictionPercent?: number },
): SupplyState {
  const existing = state.edges.find((edge) => edge.id === edgeId);
  if (!existing) throw new Error("Unknown supply edge ID: " + edgeId);
  const damagePercent = condition.damagePercent ?? existing.damagePercent;
  const interdictionPercent = condition.interdictionPercent ?? existing.interdictionPercent;
  requirePercent(damagePercent, "Supply edge damage");
  requirePercent(interdictionPercent, "Supply edge interdiction");
  return {
    ...state,
    edges: state.edges.map((edge) => edge.id === edgeId
      ? { ...edge, damagePercent, interdictionPercent } : edge),
  };
}
export function getEffectiveSupplyCapacity(edge: SupplyEdge): number {
  return Math.floor(edge.capacityPerTick * (100 - edge.damagePercent) *
    (100 - edge.interdictionPercent) / 10_000);
}

function findRoute(
  fromId: string, toId: string, factionId: string,
  nodes: ReadonlyMap<string, SupplyNode>, edges: readonly SupplyEdge[],
  remainingCapacity: ReadonlyMap<string, number>,
): Route | null {
  const start = nodes.get(fromId);
  const destination = nodes.get(toId);
  if (!start || !destination || start.factionId !== factionId ||
      destination.factionId !== factionId) return null;
  if (fromId === toId) return { nodeIds: [fromId], edgeIds: [], travelTicks: 0, distanceKm: 0 };
  const queue: Route[] = [{ nodeIds: [fromId], edgeIds: [], travelTicks: 0, distanceKm: 0 }];
  const best = new Map<string, Route>();
  while (queue.length > 0) {
    queue.sort(compareRoutes);
    const current = queue.shift()!;
    const currentId = current.nodeIds[current.nodeIds.length - 1]!;
    const previous = best.get(currentId);
    if (previous && compareRoutes(previous, current) <= 0) continue;
    best.set(currentId, current);
    if (currentId === toId) return current;
    const adjacent = edges.filter((edge) =>
      edge.fromNodeId === currentId || edge.toNodeId === currentId,
    ).sort((left, right) => left.id.localeCompare(right.id));
    for (const edge of adjacent) {
      if ((remainingCapacity.get(edge.id) ?? 0) <= 0) continue;
      const nextId = edge.fromNodeId === currentId ? edge.toNodeId : edge.fromNodeId;
      const next = nodes.get(nextId);
      if (!next || next.factionId !== factionId || current.nodeIds.includes(nextId)) continue;
      const candidate: Route = {
        nodeIds: [...current.nodeIds, nextId],
        edgeIds: [...current.edgeIds, edge.id],
        travelTicks: current.travelTicks + edge.travelTicks,
        distanceKm: current.distanceKm + edge.distanceKm,
      };
      const known = best.get(nextId);
      if (!known || compareRoutes(candidate, known) < 0) queue.push(candidate);
    }
  }
  return null;
}

export function stepSupplyNetwork(
  state: SupplyState, formations: readonly SupplyFormationInput[], tick: number,
): SupplyState {
  requireInteger(tick, 1, Number.MAX_SAFE_INTEGER, "Supply simulation tick");
  const stored = new Map(state.nodes.map((node) => [node.id, node.storedSupply]));
  const sourceStock = new Map(state.nodes.map((node) => [node.id, node.source?.stock ?? 0]));
  const nodeById = new Map(state.nodes.map((node) => [node.id, node]));
  const pending: SupplyShipment[] = [];

  // Existing convoys advance first; arrivals enter the destination's local stockpile.
  for (const shipment of [...state.shipments].sort((a, b) => a.id.localeCompare(b.id))) {
    const destination = nodeById.get(shipment.destinationNodeId);
    if (!destination) throw new Error("A supply shipment has an unknown destination.");
    const remaining = shipment.remainingTravelTicks - 1;
    if (remaining <= 0) {
      const accepted = Math.min(shipment.amount,
        destination.storageCapacity - (stored.get(destination.id) ?? 0));
      stored.set(destination.id, (stored.get(destination.id) ?? 0) + Math.max(0, accepted));
    } else {
      pending.push({ ...shipment, remainingTravelTicks: remaining });
    }
  }

  const nodeByProvince = new Map(state.nodes.map((node) => [node.provinceId, node]));
  const demandByNode = new Map<string, Array<{
    formation: SupplyFormationInput; demand: number; priority: SupplyPriority;
  }>>();
  const reports: Record<string, SupplyDeliveryReport> = {};
  const readiness: Record<string, number> = { ...state.formationReadinessPercent };
  const orderedFormations = [...formations].sort((a, b) => a.id.localeCompare(b.id));

  for (const formation of orderedFormations) {
    requireId(formation.id, "Formation ID");
    const demand = getInfantrySupplyDemand(formation.personnel);
    const node = nodeByProvince.get(formation.provinceId);
    if (!node || node.factionId !== formation.factionId) {
      const readinessPercent = Math.max(0, (readiness[formation.id] ?? 100) - 2);
      readiness[formation.id] = readinessPercent;
      reports[formation.id] = {
        formationId: formation.id, provinceId: formation.provinceId,
        requestedUnits: demand, deliveredUnits: 0, coveragePercent: 0,
        reserveUnits: 0, readinessPercent,
      };
      continue;
    }
    const entries = demandByNode.get(node.id) ?? [];
    entries.push({
      formation, demand, priority: getFormationSupplyPriority(state, formation.id),
    });
    demandByNode.set(node.id, entries);
  }

  const totalDemand = new Map<string, number>();
  const maxPriority = new Map<string, SupplyPriority>();
  for (const [nodeId, entries] of demandByNode) {
    totalDemand.set(nodeId, entries.reduce((sum, entry) => sum + entry.demand, 0));
    maxPriority.set(nodeId, Math.max(...entries.map((entry) => entry.priority)) as SupplyPriority);
    for (const entry of [...entries].sort((a, b) =>
      b.priority - a.priority || a.formation.id.localeCompare(b.formation.id),
    )) {
      const local = Math.min(stored.get(nodeId) ?? 0, entry.demand);
      stored.set(nodeId, (stored.get(nodeId) ?? 0) - local);
      const fromSource = Math.min(sourceStock.get(nodeId) ?? 0, entry.demand - local);
      sourceStock.set(nodeId, (sourceStock.get(nodeId) ?? 0) - fromSource);
      const delivered = local + fromSource;
      const coverage = entry.demand === 0 ? 100 : Math.floor(delivered * 100 / entry.demand);
      const previous = readiness[entry.formation.id] ?? 100;
      const next = delivered >= entry.demand
        ? Math.min(100, previous + 1)
        : Math.max(0, previous - (coverage >= 50 ? 1 : 2));
      readiness[entry.formation.id] = next;
      reports[entry.formation.id] = {
        formationId: entry.formation.id, provinceId: entry.formation.provinceId,
        requestedUnits: entry.demand, deliveredUnits: delivered, coveragePercent: coverage,
        reserveUnits: 0, readinessPercent: next,
      };
    }
  }

  const inbound = new Map<string, number>();
  for (const shipment of pending) {
    inbound.set(shipment.destinationNodeId,
      (inbound.get(shipment.destinationNodeId) ?? 0) + shipment.amount);
  }
  const edgeCapacity = new Map(state.edges.map((edge) =>
    [edge.id, getEffectiveSupplyCapacity(edge)],
  ));
  const sourceDispatch = new Map(state.nodes.filter((node) => node.source)
    .map((node) => [node.id, node.source!.dispatchCapacityPerTick]));
  const created: SupplyShipment[] = [];
  let sequence = state.nextShipmentSequence;
  const destinations = [...demandByNode.keys()].sort((a, b) =>
    (maxPriority.get(b) ?? 2) - (maxPriority.get(a) ?? 2) || a.localeCompare(b),
  );

  for (const destinationId of destinations) {
    const destination = nodeById.get(destinationId)!;
    const target = Math.min(destination.storageCapacity,
      (totalDemand.get(destinationId) ?? 0) * SUPPLY_RESERVE_TICKS);
    let inboundUnits = inbound.get(destinationId) ?? 0;
    let deficit = Math.max(0, target - (stored.get(destinationId) ?? 0) -
      (sourceStock.get(destinationId) ?? 0) - inboundUnits);

    while (deficit > 0) {
      const candidates: Array<{ sourceNode: SupplyNode; route: Route; stock: number }> = [];
      for (const sourceNode of state.nodes.filter((node) =>
        node.source && node.factionId === destination.factionId && node.id !== destinationId,
      ).sort((a, b) => a.id.localeCompare(b.id))) {
        const protectedStock = (totalDemand.get(sourceNode.id) ?? 0) * SUPPLY_RESERVE_TICKS;
        const stock = Math.min(
          (sourceStock.get(sourceNode.id) ?? 0) - protectedStock,
          sourceDispatch.get(sourceNode.id) ?? 0,
        );
        if (stock <= 0) continue;
        const route = findRoute(sourceNode.id, destinationId, destination.factionId,
          nodeById, state.edges, edgeCapacity);
        if (route && route.edgeIds.length > 0) candidates.push({ sourceNode, route, stock });
      }
      candidates.sort((a, b) => compareRoutes(a.route, b.route) ||
        a.sourceNode.id.localeCompare(b.sourceNode.id));
      const chosen = candidates[0];
      if (!chosen) break;
      const pathCapacity = Math.min(...chosen.route.edgeIds.map((id) => edgeCapacity.get(id) ?? 0));
      const amount = Math.min(deficit, chosen.stock, pathCapacity);
      if (amount <= 0) break;

      sourceStock.set(chosen.sourceNode.id, (sourceStock.get(chosen.sourceNode.id) ?? 0) - amount);
      sourceDispatch.set(chosen.sourceNode.id, (sourceDispatch.get(chosen.sourceNode.id) ?? 0) - amount);
      for (const edgeId of chosen.route.edgeIds) {
        edgeCapacity.set(edgeId, (edgeCapacity.get(edgeId) ?? 0) - amount);
      }
      created.push({
        id: "convoy-" + String(tick).padStart(6, "0") + "-" + String(sequence).padStart(6, "0"),
        factionId: destination.factionId,
        originNodeId: chosen.sourceNode.id,
        destinationNodeId: destinationId,
        routeNodeIds: [...chosen.route.nodeIds],
        routeEdgeIds: [...chosen.route.edgeIds],
        amount, distanceKm: chosen.route.distanceKm,
        totalTravelTicks: chosen.route.travelTicks,
        remainingTravelTicks: chosen.route.travelTicks,
        createdAtTick: tick,
      });
      sequence += 1;
      inboundUnits += amount;
      inbound.set(destinationId, inboundUnits);
      deficit = Math.max(0, target - (stored.get(destinationId) ?? 0) -
        (sourceStock.get(destinationId) ?? 0) - inboundUnits);
    }
  }

  const nodes = state.nodes.map((node) => ({
    ...node,
    storedSupply: stored.get(node.id) ?? node.storedSupply,
    source: node.source
      ? { ...node.source, stock: sourceStock.get(node.id) ?? node.source.stock }
      : null,
  })).sort((a, b) => a.id.localeCompare(b.id));
  const finalByProvince = new Map(nodes.map((node) => [node.provinceId, node]));
  for (const formation of orderedFormations) {
    const report = reports[formation.id];
    const node = finalByProvince.get(formation.provinceId);
    if (report && node && node.factionId === formation.factionId) {
      reports[formation.id] = {
        ...report, reserveUnits: node.storedSupply + (node.source?.stock ?? 0),
      };
    }
  }

  return {
    ...state, nodes,
    shipments: [...pending, ...created].sort((a, b) => a.id.localeCompare(b.id)),
    formationReadinessPercent: readiness, reports, nextShipmentSequence: sequence,
  };
}
