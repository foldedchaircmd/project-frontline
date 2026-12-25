import {
  addResources,
  emptyStock,
  setResource,
  subtractCost,
} from "./Buildings";
import type {
  LivingWorld,
  NetworkEdge,
  ResourceStock,
  ResourceType,
  SettlementState,
  SupplyDepot,
  SupplyShipment,
  TransportNetwork,
} from "./Types";

type RouteMode = "road" | "rail";
type VehicleMode = "truck" | "train";

function vehicleForRoute(mode: RouteMode): VehicleMode {
  return mode === "rail" ? "train" : "truck";
}

function capacityFor(mode: VehicleMode): number {
  return mode === "train" ? TRAIN_CAPACITY : TRUCK_CAPACITY;
}

const TRUCK_CAPACITY = 120;
const TRAIN_CAPACITY = 400;
// Speeds are projected map units travelled per 10 Hz logistics tick.
const TRUCK_SPEED = 2;
const TRAIN_SPEED = 4;

const MILITARY_ORDER: readonly ResourceType[] = [
  "military",
  "fuel",
  "food",
  "medical",
  "materials",
  "industrial",
];

/**
 * Find the shortest route through the transport network between two
 * settlements, considering only non-disrupted edges of the requested mode.
 * Returns the province-id path (origin first, destination last), or null.
 */
export function findRoute(
  network: TransportNetwork,
  fromProvinceId: string,
  toProvinceId: string,
  mode: "road" | "rail" = "road",
): readonly string[] | null {
  if (fromProvinceId === toProvinceId) return [fromProvinceId];

  const adjacency = new Map<
    string,
    { provinceId: string; distance: number }[]
  >();
  for (const edge of network.edges) {
    if (edge.disrupted) continue;
    if (edge.mode !== mode) continue;
    const distance =
      Number.isFinite(edge.distance) && edge.distance > 0 ? edge.distance : 1;
    pushWeightedAdjacency(
      adjacency,
      edge.fromProvinceId,
      edge.toProvinceId,
      distance,
    );
    pushWeightedAdjacency(
      adjacency,
      edge.toProvinceId,
      edge.fromProvinceId,
      distance,
    );
  }

  const distances = new Map<string, number>([[fromProvinceId, 0]]);
  const previous = new Map<string, string>();
  const visited = new Set<string>();

  // The Low Countries network is small, so a deterministic O(V²) Dijkstra
  // pass is simpler and sufficiently fast without a heap implementation.
  while (true) {
    let current: string | null = null;
    let currentDistance = Number.POSITIVE_INFINITY;
    for (const [provinceId, distance] of distances) {
      if (visited.has(provinceId)) continue;
      if (
        distance < currentDistance ||
        (distance === currentDistance &&
          (current === null || provinceId < current))
      ) {
        current = provinceId;
        currentDistance = distance;
      }
    }

    if (current === null) break;
    if (current === toProvinceId) break;
    visited.add(current);

    const neighbours = (adjacency.get(current) ?? [])
      .slice()
      .sort((a, b) => a.provinceId.localeCompare(b.provinceId));
    for (const neighbour of neighbours) {
      if (visited.has(neighbour.provinceId)) continue;
      const candidate = currentDistance + neighbour.distance;
      const existing = distances.get(neighbour.provinceId);
      const existingPrevious = previous.get(neighbour.provinceId);
      if (
        existing === undefined ||
        candidate < existing ||
        (candidate === existing &&
          (existingPrevious === undefined || current < existingPrevious))
      ) {
        distances.set(neighbour.provinceId, candidate);
        previous.set(neighbour.provinceId, current);
      }
    }
  }

  if (!distances.has(toProvinceId)) return null;
  const route = [toProvinceId];
  let current = toProvinceId;
  while (current !== fromProvinceId) {
    const predecessor = previous.get(current);
    if (predecessor === undefined) return null;
    route.push(predecessor);
    current = predecessor;
  }
  return route.reverse();
}

function pushWeightedAdjacency(
  map: Map<string, { provinceId: string; distance: number }[]>,
  from: string,
  to: string,
  distance: number,
): void {
  const list = map.get(from) ?? [];
  list.push({ provinceId: to, distance });
  map.set(from, list);
}

function shipmentLegDistance(
  world: LivingWorld,
  shipment: SupplyShipment,
  legIndex: number,
): number {
  const fromProvinceId = shipment.route[legIndex];
  const toProvinceId = shipment.route[legIndex + 1];
  if (!fromProvinceId || !toProvinceId) return 1;

  const mode = shipment.mode === "train" ? "rail" : "road";
  const edge = world.network.edges.find(
    (candidate) =>
      candidate.mode === mode &&
      ((candidate.fromProvinceId === fromProvinceId &&
        candidate.toProvinceId === toProvinceId) ||
        (candidate.fromProvinceId === toProvinceId &&
          candidate.toProvinceId === fromProvinceId)),
  );
  if (edge && Number.isFinite(edge.distance) && edge.distance > 0) {
    return edge.distance;
  }

  const fromNode = world.network.nodes.find(
    (node) => node.provinceId === fromProvinceId,
  );
  const toNode = world.network.nodes.find(
    (node) => node.provinceId === toProvinceId,
  );
  if (fromNode && toNode) {
    const distance = Math.hypot(toNode.x - fromNode.x, toNode.y - fromNode.y);
    if (Number.isFinite(distance) && distance > 0) return distance;
  }
  return 1;
}

function shipmentRouteDistance(
  world: LivingWorld,
  shipment: SupplyShipment,
): number {
  let distance = 0;
  for (let index = 0; index < shipment.route.length - 1; index++) {
    distance += shipmentLegDistance(world, shipment, index);
  }
  return distance;
}

/**
 * Advance every active shipment by a fixed map distance per logistics tick.
 * Route index and leg progress are authoritative; totalProgress is derived
 * from the travelled distance over the complete province path.
 */
export function advanceShipments(world: LivingWorld): LivingWorld {
  let settlements = world.settlements;
  let depots = world.depots;
  const shipments = world.shipments.map((shipment) => {
    if (shipment.delivered || shipment.disrupted) return shipment;
    if (shipment.route.length < 2) return shipment;

    const speed = shipment.mode === "train" ? TRAIN_SPEED : TRUCK_SPEED;
    const lastRouteIndex = shipment.route.length - 1;
    let routeIndex = Math.min(lastRouteIndex, Math.max(0, shipment.routeIndex));
    let legProgress = Math.min(1, Math.max(0, shipment.progress));
    let remainingDistance = speed;

    // One tick may carry a fast train through more than one short province leg.
    while (routeIndex < lastRouteIndex && remainingDistance > 0) {
      const legDistance = shipmentLegDistance(world, shipment, routeIndex);
      const distanceToNextProvince = legDistance * (1 - legProgress);
      if (remainingDistance + 1e-9 >= distanceToNextProvince) {
        remainingDistance = Math.max(
          0,
          remainingDistance - distanceToNextProvince,
        );
        // Avoid carrying floating-point dust onto the next route leg.
        if (remainingDistance <= 1e-9) remainingDistance = 0;
        routeIndex++;
        legProgress = 0;
      } else {
        legProgress = Math.min(
          1,
          legProgress + remainingDistance / legDistance,
        );
        remainingDistance = 0;
      }
    }

    let travelledDistance = 0;
    for (let index = 0; index < routeIndex; index++) {
      travelledDistance += shipmentLegDistance(world, shipment, index);
    }
    if (routeIndex < lastRouteIndex) {
      travelledDistance +=
        shipmentLegDistance(world, shipment, routeIndex) * legProgress;
    }
    const routeDistance = shipmentRouteDistance(world, shipment);
    const totalProgress =
      routeIndex >= lastRouteIndex || routeDistance <= 0
        ? 1
        : Math.min(1, travelledDistance / routeDistance);

    if (routeIndex >= lastRouteIndex) {
      // Cargo enters the destination depot only when the convoy reaches the
      // final province on its actual transport route.
      const destinationDepot = depots.find(
        (depot) => depot.settlementId === shipment.toSettlementId,
      );
      if (destinationDepot) {
        depots = depots.map((depot) =>
          depot.id === destinationDepot.id
            ? {
                ...depot,
                stockpile: addResources(depot.stockpile, shipment.cargo),
              }
            : depot,
        );
      } else {
        settlements = settlements.map((settlement) =>
          settlement.id === shipment.toSettlementId
            ? {
                ...settlement,
                resources: addResources(settlement.resources, shipment.cargo),
                foodStock: settlement.foodStock + shipment.cargo.food,
              }
            : settlement,
        );
      }
      return {
        ...shipment,
        routeIndex: lastRouteIndex,
        progress: 1,
        totalProgress: 1,
        delivered: true,
      };
    }

    return {
      ...shipment,
      routeIndex,
      progress: legProgress,
      totalProgress,
    };
  });

  return { ...world, settlements, depots, shipments };
}

/**
 * The autonomous logistics planner: top up depots from their settlements and
 * create new shipments where forward demand exceeds local stock. Cargo comes
 * from real stockpiles; nothing is created from nothing.
 */
export function planSupplyShipments(world: LivingWorld): LivingWorld {
  let nextWorld = world;
  let newShipments = [...world.shipments];
  const activeBySettlement = new Map<string, number>();

  for (const shipment of world.shipments) {
    if (shipment.delivered || shipment.disrupted) continue;
    activeBySettlement.set(
      shipment.fromSettlementId,
      (activeBySettlement.get(shipment.fromSettlementId) ?? 0) + 1,
    );
  }

  for (const depot of world.depots) {
    const settlement = world.settlements.find(
      (s) => s.id === depot.settlementId,
    );
    if (!settlement) continue;

    const demand = demandForDepot(depot);
    const depotStock = totalStock(depot.stockpile);
    const shortfall = demand - depotStock;
    const availableCapacity = Math.max(0, depot.capacity - depotStock);
    const deliveryBudget = Math.min(shortfall, availableCapacity);
    if (deliveryBudget <= 0) continue;
    if ((activeBySettlement.get(depot.settlementId) ?? 0) >= 2) continue;

    const source = findSource(nextWorld, depot, settlement);
    if (!source) continue;

    // A settlement and depot in the same province share a local stock point.
    // Transfer directly; a one-node route is not a moving shipment.
    if (source.id === settlement.id) {
      const cargo = buildCargo(source, deliveryBudget, deliveryBudget);
      if (totalStock(cargo) <= 0) continue;
      const updatedSource = {
        ...source,
        resources: subtractCost(source.resources, cargo),
        foodStock: Math.max(0, source.foodStock - cargo.food),
      };
      const updatedDepot = {
        ...depot,
        stockpile: addResources(depot.stockpile, cargo),
      };
      nextWorld = {
        ...nextWorld,
        settlements: nextWorld.settlements.map((item) =>
          item.id === source.id ? updatedSource : item,
        ),
        depots: nextWorld.depots.map((item) =>
          item.id === depot.id ? updatedDepot : item,
        ),
      };
      continue;
    }

    const mode = chooseMode(
      nextWorld.network,
      source.provinceId,
      depot.provinceId,
    );
    const route = findRoute(
      nextWorld.network,
      source.provinceId,
      depot.provinceId,
      mode,
    );
    if (!route || route.length < 2) continue;

    const vehicle = vehicleForRoute(mode);
    const capacity = Math.min(capacityFor(vehicle), deliveryBudget);
    const cargo = buildCargo(source, deliveryBudget, capacity);
    if (totalStock(cargo) <= 0) continue;

    const shipment: SupplyShipment = {
      id: `ship-${depot.id}-${world.month}-${world.tick}-${
        newShipments.length
      }`,
      mode: vehicle,
      nationId: depot.nationId,
      fromSettlementId: source.id,
      toSettlementId: depot.settlementId,
      cargo,
      route,
      routeIndex: 0,
      progress: 0,
      totalProgress: 0,
      capacity,
      disrupted: false,
      delivered: false,
    };

    const updatedSource = {
      ...source,
      resources: subtractCost(source.resources, cargo),
      foodStock: Math.max(0, source.foodStock - cargo.food),
    };
    nextWorld = {
      ...nextWorld,
      settlements: nextWorld.settlements.map((s) =>
        s.id === source.id ? updatedSource : s,
      ),
    };
    newShipments = [...newShipments, shipment];
  }

  return { ...nextWorld, shipments: newShipments };
}

function demandForDepot(depot: SupplyDepot): number {
  return depot.level * 100 + depot.throughput;
}

function findSource(
  world: LivingWorld,
  depot: SupplyDepot,
  settlement: SettlementState,
): SettlementState | null {
  const own = world.settlements.find((s) => s.id === depot.settlementId);
  if (
    own &&
    own.nationId === depot.nationId &&
    totalStock(own.resources) > 100
  ) {
    return own;
  }
  const connected = world.settlements
    .filter((source) => {
      if (
        source.id === settlement.id ||
        source.nationId !== depot.nationId ||
        totalStock(source.resources) <= 100
      ) {
        return false;
      }

      // A source can be several provinces away. Only consider it when a
      // complete, undisturbed route of one transport mode reaches the depot.
      const mode = chooseMode(
        world.network,
        source.provinceId,
        settlement.provinceId,
      );
      return (
        findRoute(
          world.network,
          source.provinceId,
          settlement.provinceId,
          mode,
        ) !== null
      );
    })
    .sort((a, b) => totalStock(b.resources) - totalStock(a.resources));
  return connected[0] ?? null;
}

function chooseMode(
  network: TransportNetwork,
  fromProvinceId: string,
  toProvinceId: string,
): "road" | "rail" {
  if (findRoute(network, fromProvinceId, toProvinceId, "rail")) return "rail";
  return "road";
}

function buildCargo(
  source: SettlementState,
  shortfall: number,
  capacity: number,
): ResourceStock {
  const budget = Math.min(capacity, shortfall);
  let cargo: ResourceStock = emptyStock();
  let used = 0;
  for (const type of MILITARY_ORDER) {
    const amount = Math.min(source.resources[type], budget - used);
    if (amount > 0) {
      cargo = setResource(cargo, type, amount);
      used += amount;
    }
  }
  return cargo;
}

function totalStock(stock: ResourceStock): number {
  return Object.values(stock).reduce((sum, value) => sum + value, 0);
}

/**
 * Disrupt a route (e.g. a destroyed bridge, enemy control). Affected
 * shipments are marked disrupted; they preserve their cargo and do not
 * deliver. The route is recalculated on the next logistics pass.
 */
export function disruptRoute(
  world: LivingWorld,
  fromProvinceId: string,
  toProvinceId: string,
): LivingWorld {
  const edges: NetworkEdge[] = world.network.edges.map((edge) =>
    (edge.fromProvinceId === fromProvinceId &&
      edge.toProvinceId === toProvinceId) ||
    (edge.fromProvinceId === toProvinceId &&
      edge.toProvinceId === fromProvinceId)
      ? { ...edge, disrupted: true }
      : edge,
  );
  const shipments = world.shipments.map((shipment) => {
    if (shipment.delivered) return shipment;
    const usesEdge = shipment.route.some(
      (provinceId, index) =>
        index < shipment.route.length - 1 &&
        ((shipment.route[index + 1] === fromProvinceId &&
          provinceId === toProvinceId) ||
          (shipment.route[index + 1] === toProvinceId &&
            provinceId === fromProvinceId)),
    );
    return usesEdge ? { ...shipment, disrupted: true } : shipment;
  });
  return {
    ...world,
    network: { ...world.network, edges },
    shipments,
  };
}

/** Re-route a disrupted shipment along a new path, or leave it disrupted. */
export function rerouteShipment(
  world: LivingWorld,
  shipmentId: string,
): LivingWorld {
  const shipment = world.shipments.find((s) => s.id === shipmentId);
  if (!shipment || shipment.delivered || !shipment.disrupted) return world;
  const from = world.settlements.find(
    (s) => s.id === shipment.fromSettlementId,
  );
  const to = world.settlements.find((s) => s.id === shipment.toSettlementId);
  if (!from || !to) return world;

  const routeMode = shipment.mode === "train" ? "rail" : "road";
  const route = findRoute(
    world.network,
    from.provinceId,
    to.provinceId,
    routeMode,
  );
  if (!route) return world;

  return {
    ...world,
    shipments: world.shipments.map((s) =>
      s.id === shipmentId
        ? {
            ...s,
            route,
            routeIndex: 0,
            progress: 0,
            totalProgress: 0,
            disrupted: false,
          }
        : s,
    ),
  };
}

/** Restore a disrupted edge. */
export function restoreRoute(
  world: LivingWorld,
  fromProvinceId: string,
  toProvinceId: string,
): LivingWorld {
  const edges = world.network.edges.map((edge) =>
    (edge.fromProvinceId === fromProvinceId &&
      edge.toProvinceId === toProvinceId) ||
    (edge.fromProvinceId === toProvinceId &&
      edge.toProvinceId === fromProvinceId)
      ? { ...edge, disrupted: false }
      : edge,
  );
  return { ...world, network: { ...world.network, edges } };
}

/** A regiment's supply consumption for one tick. */
export const REGIMENT_REQUIREMENTS: ResourceStock = {
  food: 5,
  materials: 1,
  industrial: 1,
  fuel: 3,
  military: 6,
  medical: 2,
};

/**
 * Consume supplies for a regiment at its province, drawing from the local
 * settlement/depot. Returns the updated world, the updated supplies, and a
 * shortage flag. Cargo is conserved: carried supplies are consumed first,
 * then the local pool.
 */
export function consumeRegimentSupplies(
  world: LivingWorld,
  provinceId: string,
  supplies: ResourceStock,
): { world: LivingWorld; supplies: ResourceStock; shortage: boolean } {
  const depot = world.depots.find((d) => d.provinceId === provinceId);
  const settlement = world.settlements.find((s) => s.provinceId === provinceId);

  let current = { ...supplies };
  let nextDepot = depot;
  let nextSettlement = settlement;
  let shortage = false;

  for (const type of Object.keys(REGIMENT_REQUIREMENTS) as ResourceType[]) {
    let remaining = REGIMENT_REQUIREMENTS[type];

    // Carried supplies are consumed first.
    const carried = Math.min(Math.max(0, current[type]), remaining);
    current = setResource(current, type, Math.max(0, current[type] - carried));
    remaining -= carried;

    // Then draw from the depot, without assuming it can cover the entire bill.
    if (remaining > 0 && nextDepot) {
      const depotAvailable = Math.max(0, nextDepot.stockpile[type]);
      const fromDepot = Math.min(depotAvailable, remaining);
      if (fromDepot > 0) {
        nextDepot = {
          ...nextDepot,
          stockpile: setResource(
            nextDepot.stockpile,
            type,
            depotAvailable - fromDepot,
          ),
        };
        remaining -= fromDepot;
      }
    }

    // Finally draw any remainder from the local settlement stockpile.
    if (remaining > 0 && nextSettlement) {
      const settlementAvailable = Math.max(0, nextSettlement.resources[type]);
      const fromSettlement = Math.min(settlementAvailable, remaining);
      if (fromSettlement > 0) {
        const resources = setResource(
          nextSettlement.resources,
          type,
          settlementAvailable - fromSettlement,
        );
        nextSettlement = {
          ...nextSettlement,
          resources,
          foodStock:
            type === "food"
              ? Math.max(0, nextSettlement.foodStock - fromSettlement)
              : nextSettlement.foodStock,
        };
        remaining -= fromSettlement;
      }
    }

    if (remaining > 0) shortage = true;
  }

  const nextWorld: LivingWorld = {
    ...world,
    depots: nextDepot
      ? world.depots.map((d) => (d.id === nextDepot!.id ? nextDepot! : d))
      : world.depots,
    settlements: nextSettlement
      ? world.settlements.map((s) =>
          s.id === nextSettlement!.id ? nextSettlement! : s,
        )
      : world.settlements,
  };

  return { world: nextWorld, supplies: current, shortage };
}
