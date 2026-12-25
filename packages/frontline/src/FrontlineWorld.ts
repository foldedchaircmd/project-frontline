import { LOW_COUNTRIES_SCENARIO } from "./LowCountries";
import type { FrontlineScenario, ProvinceDefinition } from "./Province";

export type RegimentBranch = "infantry" | "artillery" | "armour" | "motorised";

export type RegimentOrder =
  | { readonly type: "hold" }
  | { readonly type: "defend" }
  | {
      readonly type: "move";
      readonly destinationProvinceId: string;
      /**
       * Includes the current province at zero and the destination as the final
       * entry.
       */
      readonly route: readonly string[];
      /** Index in route of the next province to enter. */
      readonly nextProvinceIndex: number;
      readonly ticksRemaining: number;
    };

export interface Regiment {
  readonly id: string;
  readonly name: string;
  readonly nationId: string;
  readonly branch: RegimentBranch;
  readonly personnel: number;
  readonly organization: number;
  readonly readiness: number;
  readonly currentProvinceId: string;
  readonly order: RegimentOrder;
}

export interface FrontlineWorld {
  readonly scenarioId: string;
  readonly tick: number;
  readonly nations: FrontlineScenario["nations"];
  readonly provinces: readonly ProvinceDefinition[];
  /** Original national title to a province; never changes during occupation. */
  readonly sovereigntyByProvince: Readonly<Record<string, string>>;
  /** Current holder of effective control; may differ from sovereignty. */
  readonly controllerByProvince: Readonly<Record<string, string>>;
  readonly regiments: readonly Regiment[];
}

export type MoveOrderError =
  | "regiment-not-found"
  | "province-not-found"
  | "destination-not-friendly"
  | "no-friendly-route";

export type MoveOrderResult =
  | {
      readonly ok: true;
      readonly world: FrontlineWorld;
      readonly route: readonly string[];
    }
  | { readonly ok: false; readonly error: MoveOrderError };

const MOVEMENT_TICKS: Readonly<Record<RegimentBranch, number>> = {
  infantry: 2,
  artillery: 3,
  armour: 1,
  motorised: 1,
};

export function movementTicks(branch: RegimentBranch): number {
  return MOVEMENT_TICKS[branch];
}

function provinceIndex(provinces: readonly ProvinceDefinition[]) {
  return new Map(provinces.map((province) => [province.id, province]));
}

function validateRegiment(
  regiment: Regiment,
  nations: ReadonlySet<string>,
  provinces: ReadonlyMap<string, ProvinceDefinition>,
): void {
  if (!regiment.id.trim()) throw new Error("Regiment id cannot be empty");
  if (!nations.has(regiment.nationId)) {
    throw new Error(`Unknown regiment nation: ${regiment.nationId}`);
  }
  if (!provinces.has(regiment.currentProvinceId)) {
    throw new Error(`Unknown regiment province: ${regiment.currentProvinceId}`);
  }
  if (!Number.isInteger(regiment.personnel) || regiment.personnel < 0) {
    throw new Error(`Invalid personnel for regiment ${regiment.id}`);
  }
  for (const [field, value] of [
    ["organization", regiment.organization],
    ["readiness", regiment.readiness],
  ] as const) {
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      throw new Error(`Invalid ${field} for regiment ${regiment.id}`);
    }
  }
}

export function createFrontlineWorld(
  scenario: FrontlineScenario,
  initialRegiments: readonly Regiment[] = [],
): FrontlineWorld {
  const nations = new Set(scenario.nations.map((nation) => nation.id));
  const provinces = provinceIndex(scenario.provinces);
  const sovereignty: Record<string, string> = {};
  const controllers: Record<string, string> = {};

  for (const province of scenario.provinces) {
    if (!nations.has(province.sovereignId)) {
      throw new Error(`Unknown sovereign nation for province ${province.id}`);
    }
    for (const neighbourId of province.neighbourIds) {
      if (!provinces.has(neighbourId)) {
        throw new Error(
          `Unknown neighbour ${neighbourId} on province ${province.id}`,
        );
      }
    }
    sovereignty[province.id] = province.sovereignId;
    controllers[province.id] = province.sovereignId;
  }

  const ids = new Set<string>();
  for (const regiment of initialRegiments) {
    if (ids.has(regiment.id)) {
      throw new Error(`Duplicate regiment id: ${regiment.id}`);
    }
    ids.add(regiment.id);
    validateRegiment(regiment, nations, provinces);
    if (controllers[regiment.currentProvinceId] !== regiment.nationId) {
      throw new Error(
        `Regiment ${regiment.id} starts outside friendly control`,
      );
    }
  }

  return {
    scenarioId: scenario.id,
    tick: 0,
    nations: scenario.nations,
    provinces: scenario.provinces,
    sovereigntyByProvince: sovereignty,
    controllerByProvince: controllers,
    regiments: initialRegiments.map((regiment) => ({
      ...regiment,
      order: { type: "hold" },
    })),
  };
}

export function createLowCountriesWorld(): FrontlineWorld {
  return createFrontlineWorld(LOW_COUNTRIES_SCENARIO, [
    {
      id: "bel-1-infantry",
      name: "1st Belgian Infantry Regiment",
      nationId: "belgium",
      branch: "infantry",
      personnel: 3200,
      organization: 82,
      readiness: 90,
      currentProvinceId: "BEL-3480",
      order: { type: "hold" },
    },
    {
      id: "nld-1-infantry",
      name: "1st Dutch Infantry Regiment",
      nationId: "netherlands",
      branch: "infantry",
      personnel: 3000,
      organization: 78,
      readiness: 88,
      currentProvinceId: "NLD-3483",
      order: { type: "hold" },
    },
    {
      id: "lux-1-infantry",
      name: "1st Luxembourg Infantry Regiment",
      nationId: "luxembourg",
      branch: "infantry",
      personnel: 900,
      organization: 72,
      readiness: 85,
      currentProvinceId: "LUX-908",
      order: { type: "hold" },
    },
  ]);
}

function friendlyRoute(
  world: FrontlineWorld,
  fromProvinceId: string,
  toProvinceId: string,
  nationId: string,
): string[] | null {
  const byId = provinceIndex(world.provinces);
  const queue = [fromProvinceId];
  const previous = new Map<string, string | null>([[fromProvinceId, null]]);

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const currentId = queue[cursor]!;
    if (currentId === toProvinceId) break;
    const province = byId.get(currentId);
    if (!province) continue;

    for (const neighbourId of [...province.neighbourIds].sort()) {
      if (previous.has(neighbourId)) continue;
      if (world.controllerByProvince[neighbourId] !== nationId) continue;
      previous.set(neighbourId, currentId);
      queue.push(neighbourId);
    }
  }

  if (!previous.has(toProvinceId)) return null;
  const route: string[] = [];
  let current: string | null = toProvinceId;
  while (current !== null) {
    route.push(current);
    current = previous.get(current) ?? null;
  }
  return route.reverse();
}

/**
 * Issues a deterministic shortest route through provinces currently under
 * friendly control.
 */
export function issueMoveOrder(
  world: FrontlineWorld,
  regimentId: string,
  destinationProvinceId: string,
): MoveOrderResult {
  const regiment = world.regiments.find((item) => item.id === regimentId);
  if (!regiment) return { ok: false, error: "regiment-not-found" };
  if (
    !world.provinces.some((province) => province.id === destinationProvinceId)
  ) {
    return { ok: false, error: "province-not-found" };
  }
  if (world.controllerByProvince[destinationProvinceId] !== regiment.nationId) {
    return { ok: false, error: "destination-not-friendly" };
  }

  const route = friendlyRoute(
    world,
    regiment.currentProvinceId,
    destinationProvinceId,
    regiment.nationId,
  );
  if (!route) return { ok: false, error: "no-friendly-route" };

  const nextRegiment: Regiment = {
    ...regiment,
    order:
      route.length > 1
        ? {
            type: "move",
            destinationProvinceId,
            route,
            nextProvinceIndex: 1,
            ticksRemaining: movementTicks(regiment.branch),
          }
        : { type: "hold" },
  };

  return {
    ok: true,
    route,
    world: {
      ...world,
      regiments: world.regiments.map((item) =>
        item.id === regimentId ? nextRegiment : item,
      ),
    },
  };
}

/**
 * Places a regiment in a stationary hold posture.
 */
export function issueHoldOrder(
  world: FrontlineWorld,
  regimentId: string,
): FrontlineWorld {
  return setRegimentStance(world, regimentId, { type: "hold" });
}

/**
 * Orders a regiment to defend its current province. The order is distinct from
 * hold so later entrenchment and defensive-position systems have a clear hook.
 */
export function issueDefendOrder(
  world: FrontlineWorld,
  regimentId: string,
): FrontlineWorld {
  return setRegimentStance(world, regimentId, { type: "defend" });
}

/**
 * Cancels the current order at the regiment's actual province.
 */
export function cancelRegimentOrder(
  world: FrontlineWorld,
  regimentId: string,
): FrontlineWorld {
  return issueHoldOrder(world, regimentId);
}

function setRegimentStance(
  world: FrontlineWorld,
  regimentId: string,
  order: { readonly type: "hold" | "defend" },
): FrontlineWorld {
  let found = false;
  const regiments = world.regiments.map((regiment) => {
    if (regiment.id !== regimentId) return regiment;
    found = true;
    return { ...regiment, order };
  });
  return found ? { ...world, regiments } : world;
}

/**
 * Transfers effective control without rewriting the province's sovereign title.
 */
export function setProvinceController(
  world: FrontlineWorld,
  provinceId: string,
  nationId: string,
): FrontlineWorld {
  if (!(provinceId in world.controllerByProvince)) {
    throw new Error(`Unknown province: ${provinceId}`);
  }
  if (!world.nations.some((nation) => nation.id === nationId)) {
    throw new Error(`Unknown nation: ${nationId}`);
  }
  return {
    ...world,
    controllerByProvince: {
      ...world.controllerByProvince,
      [provinceId]: nationId,
    },
  };
}

/**
 * Advances one deterministic simulation tick and moves regiments between
 * province nodes.
 */
export function advanceFrontlineTick(world: FrontlineWorld): FrontlineWorld {
  const regiments = world.regiments.map((regiment): Regiment => {
    const order = regiment.order;
    if (order.type !== "move") return regiment;

    if (order.ticksRemaining > 1) {
      return {
        ...regiment,
        order: { ...order, ticksRemaining: order.ticksRemaining - 1 },
      };
    }

    const nextProvinceId = order.route[order.nextProvinceIndex];
    const previousProvinceId = order.route[order.nextProvinceIndex - 1];
    if (
      !nextProvinceId ||
      regiment.currentProvinceId !== previousProvinceId ||
      world.controllerByProvince[nextProvinceId] !== regiment.nationId
    ) {
      return { ...regiment, order: { type: "hold" } };
    }

    if (order.nextProvinceIndex === order.route.length - 1) {
      return {
        ...regiment,
        currentProvinceId: nextProvinceId,
        order: { type: "hold" },
      };
    }

    return {
      ...regiment,
      currentProvinceId: nextProvinceId,
      order: {
        ...order,
        nextProvinceIndex: order.nextProvinceIndex + 1,
        ticksRemaining: movementTicks(regiment.branch),
      },
    };
  });

  return { ...world, tick: world.tick + 1, regiments };
}

export interface FrontLineContact {
  readonly provinceId: string;
  readonly neighbourProvinceId: string;
  readonly controllerId: string;
  readonly neighbourControllerId: string;
}

/**
 * Returns every shared provincial boundary where effective control differs.
 */
export function frontLineContacts(world: FrontlineWorld): FrontLineContact[] {
  const contacts: FrontLineContact[] = [];
  for (const province of world.provinces) {
    const controllerId = world.controllerByProvince[province.id]!;
    for (const neighbourProvinceId of province.neighbourIds) {
      if (province.id >= neighbourProvinceId) continue;
      const neighbourControllerId =
        world.controllerByProvince[neighbourProvinceId]!;
      if (controllerId === neighbourControllerId) continue;
      contacts.push({
        provinceId: province.id,
        neighbourProvinceId,
        controllerId,
        neighbourControllerId,
      });
    }
  }
  return contacts.sort(
    (a, b) =>
      a.provinceId.localeCompare(b.provinceId) ||
      a.neighbourProvinceId.localeCompare(b.neighbourProvinceId),
  );
}
