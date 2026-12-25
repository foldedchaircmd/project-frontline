import { addResources, emptyStock, setResource } from "./Buildings";
import { advanceEconomyMonth } from "./Economy";
import {
  advanceShipments,
  consumeRegimentSupplies,
  planSupplyShipments,
  rerouteShipment,
} from "./Logistics";
import type {
  DevelopmentPolicy,
  LivingWorld,
  RegimentSupply,
  ResourceStock,
  SettlementState,
} from "./Types";

/** One simulation tick = one regiment-movement step; 30 ticks = one month. */
export const TICKS_PER_MONTH = 30;

export interface RegimentLike {
  readonly id: string;
  readonly name: string;
  readonly nationId: string;
  readonly branch: string;
  readonly personnel: number;
  readonly organization: number;
  readonly readiness: number;
  readonly currentProvinceId: string;
  readonly order: {
    readonly type: string;
    readonly route?: readonly string[];
  };
  readonly supply: RegimentSupply;
}

/**
 * Advance the whole living world by one deterministic tick. Economy advances
 * once per month (every TICKS_PER_MONTH ticks); logistics and regiment supply
 * advance every tick.
 */
export function advanceLivingWorld(
  world: LivingWorld,
  regiments: readonly RegimentLike[],
): { world: LivingWorld; regiments: readonly RegimentLike[] } {
  const tick = world.tick + 1;

  // Logistics: advance active convoys, reroute disrupted shipments, then
  // plan new deliveries from real stockpiles.
  let next = advanceShipments(world);
  const disruptedIds = next.shipments
    .filter((shipment) => shipment.disrupted && !shipment.delivered)
    .map((shipment) => shipment.id);
  for (const shipmentId of disruptedIds) {
    next = rerouteShipment(next, shipmentId);
  }
  next = planSupplyShipments(next);

  // Regiment supply consumption, every tick. Thread the world through so
  // resource consumption propagates to the authoritative stockpiles.
  let supplyWorld = next;
  const nextRegiments = regiments.map((regiment) => {
    const consumed = consumeRegimentSupplies(
      supplyWorld,
      regiment.currentProvinceId,
      regiment.supply.supplies,
    );
    supplyWorld = consumed.world;
    const { supplies, shortage } = consumed;
    const condition = shortage
      ? Math.max(0, regiment.supply.condition - 4)
      : Math.min(100, regiment.supply.condition + 2);
    return {
      ...regiment,
      supply: {
        ...regiment.supply,
        supplies,
        condition,
        shortage,
        sourceDepotId: findDepotId(supplyWorld, regiment.currentProvinceId),
        incoming: incomingFor(supplyWorld, regiment.currentProvinceId),
        supplyDays: shortage ? 7 : 30,
      },
    };
  });

  // Economy: one monthly period per TICKS_PER_MONTH ticks.
  if (tick % TICKS_PER_MONTH === 0) {
    supplyWorld = advanceEconomyMonth(supplyWorld);
  }

  return { world: { ...supplyWorld, tick }, regiments: nextRegiments };
}

function findDepotId(world: LivingWorld, provinceId: string): string | null {
  const depot = world.depots.find((d) => d.provinceId === provinceId);
  return depot?.id ?? null;
}

function incomingFor(
  world: LivingWorld,
  provinceId: string,
): readonly string[] {
  return world.shipments
    .filter(
      (shipment) =>
        !shipment.delivered &&
        !shipment.disrupted &&
        shipment.route[shipment.route.length - 1] === provinceId,
    )
    .map((shipment) => shipment.id);
}

/** Set a settlement's development policy (player influence). */
export function setPolicy(
  world: LivingWorld,
  settlementId: string,
  policy: DevelopmentPolicy,
): LivingWorld {
  return {
    ...world,
    settlements: world.settlements.map((s) =>
      s.id === settlementId ? { ...s, policy } : s,
    ),
    policies: { ...world.policies, [settlementId]: policy },
  };
}

/** Give a settlement resources (test / setup helper). */
export function grantResources(
  world: LivingWorld,
  settlementId: string,
  resources: ResourceStock,
): LivingWorld {
  return {
    ...world,
    settlements: world.settlements.map((s) =>
      s.id === settlementId
        ? {
            ...s,
            resources: addResources(s.resources, resources),
            foodStock: s.foodStock + (resources.food ?? 0),
          }
        : s,
    ),
  };
}

/** The resource stock available to a regiment at a province. */
export function availableAt(
  world: LivingWorld,
  provinceId: string,
): ResourceStock {
  const settlement = world.settlements.find((s) => s.provinceId === provinceId);
  const depot = world.depots.find((d) => d.provinceId === provinceId);
  let base = emptyStock();
  if (settlement) {
    for (const key of Object.keys(base) as (keyof ResourceStock)[]) {
      base = setResource(base, key, base[key] + settlement.resources[key]);
    }
  }
  if (depot) {
    for (const key of Object.keys(base) as (keyof ResourceStock)[]) {
      base = setResource(base, key, base[key] + depot.stockpile[key]);
    }
  }
  return base;
}

export function settlementById(
  world: LivingWorld,
  id: string,
): SettlementState | undefined {
  return world.settlements.find((s) => s.id === id);
}
