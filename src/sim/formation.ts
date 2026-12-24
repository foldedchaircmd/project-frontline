import type { Province, Theatre } from "./province";
import type { SupplyDeliveryReport } from "./supply";

export const INFANTRY_UNIT_TYPE = "infantry" as const;
export const ARTILLERY_UNIT_TYPE = "artillery" as const;
export type FormationUnitType = typeof INFANTRY_UNIT_TYPE | typeof ARTILLERY_UNIT_TYPE;
export const TICKS_PER_PROVINCE_ADVANCE = 4;
export const ENTRENCHMENT_GAIN_PER_TICK = 2;
export const ENTRENCHMENT_MINIMUM_SUPPLY_PERCENT = 50;
export const ENTRENCHMENT_MINIMUM_READINESS_PERCENT = 25;

export type FormationStatus = "holding" | "advancing" | "retreating" | "attacking";

export type FormationOrder =
  | { readonly type: "hold" }
  | {
      readonly type: "advance";
      readonly destinationProvinceId: string;
    }
  | {
      readonly type: "retreat";
      readonly fallbackPlanId: string;
      readonly provincePathIds: readonly string[];
      /** Index of the province currently occupied in provincePathIds. */
      readonly currentPathIndex: number;
    }
  | {
      readonly type: "attack";
      readonly targetProvinceId: string;
      readonly preparationTicks: number;
    };

export interface InfantryFormation {
  readonly id: string;
  readonly factionId: string;
  readonly unitType: FormationUnitType;
  readonly provinceId: string;
  readonly personnel: number;
  readonly maximumPersonnel: number;
  /** Organisation is a percentage from 0 to 100. */
  readonly organisation: number;
  /** Dig-in level built while supplied and holding, from 0 to 100. */
  readonly entrenchmentPercent?: number;
  readonly order: FormationOrder;
  /** Completed movement ticks towards the current adjacent destination. */
  readonly movementProgressTicks: number;
}

export interface FormationState {
  readonly formations: readonly InfantryFormation[];
}

export interface NewInfantryFormation {
  readonly id: string;
  readonly factionId: string;
  readonly provinceId: string;
  readonly personnel: number;
  readonly maximumPersonnel: number;
  readonly organisation: number;
  readonly entrenchmentPercent?: number;
}

export type NewArtilleryFormation = NewInfantryFormation;

function requireNonEmpty(value: string, label: string): void {
  if (value.trim().length === 0) {
    throw new Error(`${label} must not be empty.`);
  }
}

function requireIntegerRange(
  value: number,
  minimum: number,
  maximum: number,
  label: string,
): void {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(`${label} must be an integer from ${minimum} to ${maximum}.`);
  }
}

function findProvince(theatre: Theatre, provinceId: string): Province {
  const province = theatre.provinces.find((candidate) => candidate.id === provinceId);
  if (!province) throw new Error(`Unknown province ID: ${provinceId}`);
  return province;
}

function findFormation(state: FormationState, formationId: string): InfantryFormation {
  const formation = state.formations.find((candidate) => candidate.id === formationId);
  if (!formation) throw new Error(`Unknown formation ID: ${formationId}`);
  return formation;
}

function replaceFormation(
  state: FormationState,
  updated: InfantryFormation,
): FormationState {
  return {
    formations: state.formations.map((formation) =>
      formation.id === updated.id ? updated : formation,
    ),
  };
}

function createFormationWithType(
  theatre: Theatre,
  input: NewInfantryFormation,
  unitType: FormationUnitType,
): InfantryFormation {
  requireNonEmpty(input.id, "Formation ID");
  requireNonEmpty(input.factionId, "Faction ID");
  requireIntegerRange(input.maximumPersonnel, 1, 1_000_000, "Maximum personnel");
  requireIntegerRange(input.personnel, 0, input.maximumPersonnel, "Personnel");
  requireIntegerRange(input.organisation, 0, 100, "Organisation");
  const entrenchmentPercent = input.entrenchmentPercent ?? 0;
  requireIntegerRange(entrenchmentPercent, 0, 100, "Entrenchment");

  const factionExists = theatre.factions.some((faction) => faction.id === input.factionId);
  if (!factionExists) throw new Error(`Unknown faction ID: ${input.factionId}`);

  const province = findProvince(theatre, input.provinceId);
  if (province.ownerId !== input.factionId) {
    throw new Error("A formation must start in a province controlled by its faction.");
  }

  return {
    ...input,
    unitType,
    entrenchmentPercent,
    order: { type: "hold" },
    movementProgressTicks: 0,
  };
}

export function createInfantryFormation(
  theatre: Theatre,
  input: NewInfantryFormation,
): InfantryFormation {
  return createFormationWithType(theatre, input, INFANTRY_UNIT_TYPE);
}

/** Artillery can move and hold, but supports attacks through fire rather than direct assaults. */
export function createArtilleryFormation(
  theatre: Theatre,
  input: NewArtilleryFormation,
): InfantryFormation {
  return createFormationWithType(theatre, input, ARTILLERY_UNIT_TYPE);
}

export function createFormationState(
  theatre: Theatre,
  formations: readonly InfantryFormation[],
): FormationState {
  const ids = new Set<string>();
  const checked = formations.map((formation) => {
    if (ids.has(formation.id)) throw new Error(`Duplicate formation ID: ${formation.id}`);
    ids.add(formation.id);

    // Revalidate imported/loaded data rather than assuming it came from our factory.
    const baseInput = {
      id: formation.id,
      factionId: formation.factionId,
      provinceId: formation.provinceId,
      personnel: formation.personnel,
      maximumPersonnel: formation.maximumPersonnel,
      organisation: formation.organisation,
      entrenchmentPercent: formation.entrenchmentPercent ?? 0,
    };
    const base = formation.unitType === INFANTRY_UNIT_TYPE
      ? createInfantryFormation(theatre, baseInput)
      : formation.unitType === ARTILLERY_UNIT_TYPE
        ? createArtilleryFormation(theatre, baseInput)
        : null;
    if (!base) throw new Error(`Unsupported unit type: ${String(formation.unitType)}`);

    requireIntegerRange(formation.entrenchmentPercent ?? 0, 0, 100, "Entrenchment");
    if (formation.unitType !== INFANTRY_UNIT_TYPE &&
        formation.unitType !== ARTILLERY_UNIT_TYPE) {
      throw new Error(`Unsupported unit type: ${String(formation.unitType)}`);
    }
    if (
      !Number.isSafeInteger(formation.movementProgressTicks) ||
      formation.movementProgressTicks < 0 ||
      formation.movementProgressTicks >= TICKS_PER_PROVINCE_ADVANCE
    ) {
      throw new RangeError("Movement progress is outside its valid range.");
    }

    if (formation.order.type === "hold") {
      if (formation.movementProgressTicks !== 0) {
        throw new Error("A holding formation cannot have movement progress.");
      }
      return base;
    }

    if (formation.order.type === "advance") {
      const destination = findProvince(theatre, formation.order.destinationProvinceId);
      const origin = findProvince(theatre, formation.provinceId);
      if (!origin.neighbourIds.includes(destination.id) ||
          !destination.neighbourIds.includes(origin.id)) {
        throw new Error("Advance destination must be an adjacent province.");
      }
      if (destination.ownerId !== formation.factionId) {
        throw new Error("Hostile provinces require combat before occupation.");
      }
      return {
        ...base,
        order: { type: "advance" as const, destinationProvinceId: destination.id },
        movementProgressTicks: formation.movementProgressTicks,
      };
    }

    if (formation.order.type === "attack") {
      if (formation.unitType !== INFANTRY_UNIT_TYPE) {
        throw new Error("Artillery formations provide supporting fire and cannot launch direct assaults.");
      }
      const target = findProvince(theatre, formation.order.targetProvinceId);
      const origin = findProvince(theatre, formation.provinceId);
      if (target.ownerId === formation.factionId) {
        throw new Error("An attack target must be hostile-held.");
      }
      if (!origin.neighbourIds.includes(target.id) || !target.neighbourIds.includes(origin.id)) {
        throw new Error("An attack target must be an adjacent province.");
      }
      requireIntegerRange(formation.order.preparationTicks, 0, 4, "Attack preparation ticks");
      if (formation.movementProgressTicks !== 0) {
        throw new Error("An attacking formation cannot have movement progress.");
      }
      return {
        ...base,
        order: {
          type: "attack" as const,
          targetProvinceId: target.id,
          preparationTicks: formation.order.preparationTicks,
        },
        movementProgressTicks: 0,
      };
    }

    if (formation.order.type === "retreat") {
      requireNonEmpty(formation.order.fallbackPlanId, "Fallback plan ID");
      const path = formation.order.provincePathIds;
      if (!Array.isArray(path) || path.length < 2 ||
          new Set(path).size !== path.length) {
        throw new Error("A retreat order needs a non-repeating friendly route.");
      }
      requireIntegerRange(
        formation.order.currentPathIndex,
        0,
        path.length - 2,
        "Retreat path index",
      );
      if (path[formation.order.currentPathIndex] !== formation.provinceId) {
        throw new Error("Retreat path index must point to the formation's current province.");
      }
      for (let index = 0; index < path.length; index += 1) {
        const province = findProvince(theatre, path[index]!);
        if (province.ownerId !== formation.factionId) {
          throw new Error("A retreat route must stay inside friendly territory.");
        }
        if (index === 0) continue;
        const previous = findProvince(theatre, path[index - 1]!);
        if (!previous.neighbourIds.includes(province.id) ||
            !province.neighbourIds.includes(previous.id)) {
          throw new Error("A retreat route must follow reciprocal adjacent provinces.");
        }
      }
      return {
        ...base,
        order: {
          type: "retreat" as const,
          fallbackPlanId: formation.order.fallbackPlanId,
          provincePathIds: [...path],
          currentPathIndex: formation.order.currentPathIndex,
        },
        movementProgressTicks: formation.movementProgressTicks,
      };
    }

    throw new Error("Unsupported formation order.");
  });

  return { formations: checked };
}

export function issueHoldOrder(
  state: FormationState,
  formationId: string,
): FormationState {
  const formation = findFormation(state, formationId);
  return replaceFormation(state, {
    ...formation,
    order: { type: "hold" },
    movementProgressTicks: 0,
  });
}

/**
 * Advance is a movement order through friendly-held territory. Crossing an
 * enemy-held province will require a later attack/combat order; this model
 * deliberately does not silently occupy hostile territory.
 */
export function issueAdvanceOrder(
  state: FormationState,
  theatre: Theatre,
  formationId: string,
  destinationProvinceId: string,
): FormationState {
  const formation = findFormation(state, formationId);
  const origin = findProvince(theatre, formation.provinceId);
  const destination = findProvince(theatre, destinationProvinceId);

  if (!origin.neighbourIds.includes(destination.id) ||
      !destination.neighbourIds.includes(origin.id)) {
    throw new Error("Advance destination must be an adjacent province.");
  }
  if (destination.ownerId !== formation.factionId) {
    throw new Error("Hostile provinces require combat before occupation.");
  }

  return replaceFormation(state, {
    ...formation,
    order: { type: "advance", destinationProvinceId },
    entrenchmentPercent: 0,
    movementProgressTicks: 0,
  });
}

/** Issues a retreat along a previously confirmed, still-friendly fallback path. */
export function issueRetreatOrder(
  state: FormationState,
  theatre: Theatre,
  formationId: string,
  fallbackPlanId: string,
  provincePathIds: readonly string[],
): FormationState {
  const formation = findFormation(state, formationId);
  requireNonEmpty(fallbackPlanId, "Fallback plan ID");
  if (formation.order.type !== "hold" || formation.movementProgressTicks !== 0) {
    throw new Error("A regiment must be stationary and holding before withdrawal.");
  }
  if (provincePathIds.length < 2 || provincePathIds[0] !== formation.provinceId ||
      new Set(provincePathIds).size !== provincePathIds.length) {
    throw new Error("The withdrawal path must begin at the regiment's current sector and cannot repeat provinces.");
  }
  for (let index = 0; index < provincePathIds.length; index += 1) {
    const province = findProvince(theatre, provincePathIds[index]!);
    if (province.ownerId !== formation.factionId) {
      throw new Error("A withdrawal route must stay inside friendly territory.");
    }
    if (index === 0) continue;
    const previous = findProvince(theatre, provincePathIds[index - 1]!);
    if (!previous.neighbourIds.includes(province.id) ||
        !province.neighbourIds.includes(previous.id)) {
      throw new Error("A withdrawal route must follow reciprocal adjacent provinces.");
    }
  }

  return replaceFormation(state, {
    ...formation,
    order: {
      type: "retreat",
      fallbackPlanId,
      provincePathIds: [...provincePathIds],
      currentPathIndex: 0,
    },
    entrenchmentPercent: 0,
    movementProgressTicks: 0,
  });
}

/** Issues an attack preparation order against one adjacent hostile-held province. */
export function issueAttackOrder(
  state: FormationState,
  theatre: Theatre,
  formationId: string,
  targetProvinceId: string,
): FormationState {
  const formation = findFormation(state, formationId);
  if (formation.unitType !== INFANTRY_UNIT_TYPE) {
    throw new Error("Artillery formations provide supporting fire and cannot launch direct assaults.");
  }
  if (formation.order.type !== "hold" || formation.movementProgressTicks !== 0) {
    throw new Error("A formation must be stationary and holding before it can attack.");
  }
  const origin = findProvince(theatre, formation.provinceId);
  const target = findProvince(theatre, targetProvinceId);
  if (target.ownerId === formation.factionId) {
    throw new Error("An attack target must be hostile-held.");
  }
  if (!origin.neighbourIds.includes(target.id) || !target.neighbourIds.includes(origin.id)) {
    throw new Error("An attack target must be an adjacent province.");
  }
  return replaceFormation(state, {
    ...formation,
    order: { type: "attack", targetProvinceId, preparationTicks: 0 },
    entrenchmentPercent: 0,
    movementProgressTicks: 0,
  });
}

/** Advances each formation by one fixed simulation tick in stable ID order. */
export function stepInfantryFormations(
  state: FormationState,
  theatre: Theatre,
  supplyReports: Readonly<Record<string, SupplyDeliveryReport>> = {},
): FormationState {
  const updates = new Map<string, InfantryFormation>();

  for (const formation of [...state.formations].sort((a, b) => a.id.localeCompare(b.id))) {
    const supply = supplyReports[formation.id];
    if (formation.order.type === "hold") {
      const canEntrench = formation.personnel > 0 &&
        supply !== undefined &&
        supply.coveragePercent >= ENTRENCHMENT_MINIMUM_SUPPLY_PERCENT &&
        supply.readinessPercent >= ENTRENCHMENT_MINIMUM_READINESS_PERCENT;
      const entrenchmentPercent = canEntrench
        ? Math.min(100, (formation.entrenchmentPercent ?? 0) + ENTRENCHMENT_GAIN_PER_TICK)
        : (formation.entrenchmentPercent ?? 0);
      updates.set(formation.id, entrenchmentPercent === (formation.entrenchmentPercent ?? 0)
        ? formation
        : { ...formation, entrenchmentPercent });
      continue;
    }
    if (supply && (supply.coveragePercent < 50 || supply.readinessPercent < 25)) {
      updates.set(formation.id, formation);
      continue;
    }

    if (formation.order.type === "attack") {
      const origin = findProvince(theatre, formation.provinceId);
      const target = findProvince(theatre, formation.order.targetProvinceId);
      if (target.ownerId === formation.factionId ||
          !origin.neighbourIds.includes(target.id) ||
          !target.neighbourIds.includes(origin.id)) {
        updates.set(formation.id, { ...formation, order: { type: "hold" }, movementProgressTicks: 0 });
        continue;
      }
      updates.set(formation.id, {
        ...formation,
        order: {
          ...formation.order,
          preparationTicks: Math.min(4, formation.order.preparationTicks + 1),
        },
        movementProgressTicks: 0,
      });
      continue;
    }

    if (formation.order.type === "retreat") {
      const nextPathIndex = formation.order.currentPathIndex + 1;
      const nextProvinceId = formation.order.provincePathIds[nextPathIndex];
      if (!nextProvinceId) {
        throw new Error(`Formation ${formation.id} has an incomplete retreat route.`);
      }
      const origin = findProvince(theatre, formation.provinceId);
      const destination = findProvince(theatre, nextProvinceId);
      if (destination.ownerId !== formation.factionId ||
          !origin.neighbourIds.includes(destination.id) ||
          !destination.neighbourIds.includes(origin.id)) {
        // Keep the withdrawal order and wait; the route must be made friendly/legal again.
        updates.set(formation.id, formation);
        continue;
      }
      const nextProgress = formation.movementProgressTicks + 1;
      if (nextProgress < TICKS_PER_PROVINCE_ADVANCE) {
        updates.set(formation.id, { ...formation, entrenchmentPercent: 0, movementProgressTicks: nextProgress });
      } else {
        const arrivedAtFallback = nextPathIndex === formation.order.provincePathIds.length - 1;
        updates.set(formation.id, {
          ...formation,
          provinceId: destination.id,
          order: arrivedAtFallback
            ? { type: "hold" }
            : { ...formation.order, currentPathIndex: nextPathIndex },
          movementProgressTicks: 0,
        });
      }
      continue;
    }

    const origin = findProvince(theatre, formation.provinceId);
    const destination = findProvince(theatre, formation.order.destinationProvinceId);
    if (!origin.neighbourIds.includes(destination.id) ||
        !destination.neighbourIds.includes(origin.id)) {
      throw new Error(`Formation ${formation.id} has an invalid advance route.`);
    }
    if (destination.ownerId !== formation.factionId) {
      throw new Error("Hostile provinces require combat before occupation.");
    }

    const nextProgress = formation.movementProgressTicks + 1;
    if (nextProgress < TICKS_PER_PROVINCE_ADVANCE) {
      updates.set(formation.id, { ...formation, entrenchmentPercent: 0, movementProgressTicks: nextProgress });
    } else {
      updates.set(formation.id, {
        ...formation,
        provinceId: destination.id,
        order: { type: "hold" },
        movementProgressTicks: 0,
      });
    }
  }

  // Preserve the roster's display order; simulation processing itself is ID-sorted.
  return {
    formations: state.formations.map((formation) => updates.get(formation.id) ?? formation),
  };
}
