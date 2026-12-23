import type { Province, Theatre } from "./province";
import type { SupplyDeliveryReport } from "./supply";

export const INFANTRY_UNIT_TYPE = "infantry" as const;
export const TICKS_PER_PROVINCE_ADVANCE = 4;

export type FormationStatus = "holding" | "advancing";

export type FormationOrder =
  | { readonly type: "hold" }
  | {
      readonly type: "advance";
      readonly destinationProvinceId: string;
    };

export interface InfantryFormation {
  readonly id: string;
  readonly factionId: string;
  readonly unitType: typeof INFANTRY_UNIT_TYPE;
  readonly provinceId: string;
  readonly personnel: number;
  readonly maximumPersonnel: number;
  /** Organisation is a percentage from 0 to 100. */
  readonly organisation: number;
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
}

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

export function createInfantryFormation(
  theatre: Theatre,
  input: NewInfantryFormation,
): InfantryFormation {
  requireNonEmpty(input.id, "Formation ID");
  requireNonEmpty(input.factionId, "Faction ID");
  requireIntegerRange(input.maximumPersonnel, 1, 1_000_000, "Maximum personnel");
  requireIntegerRange(input.personnel, 0, input.maximumPersonnel, "Personnel");
  requireIntegerRange(input.organisation, 0, 100, "Organisation");

  const factionExists = theatre.factions.some((faction) => faction.id === input.factionId);
  if (!factionExists) throw new Error(`Unknown faction ID: ${input.factionId}`);

  const province = findProvince(theatre, input.provinceId);
  if (province.ownerId !== input.factionId) {
    throw new Error("A formation must start in a province controlled by its faction.");
  }

  return {
    ...input,
    unitType: INFANTRY_UNIT_TYPE,
    order: { type: "hold" },
    movementProgressTicks: 0,
  };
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
    const base = createInfantryFormation(theatre, {
      id: formation.id,
      factionId: formation.factionId,
      provinceId: formation.provinceId,
      personnel: formation.personnel,
      maximumPersonnel: formation.maximumPersonnel,
      organisation: formation.organisation,
    });

    if (formation.unitType !== INFANTRY_UNIT_TYPE) {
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

    if (formation.order.type !== "advance") {
      throw new Error("Unsupported formation order.");
    }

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
    if (formation.order.type === "hold") {
      updates.set(formation.id, formation);
      continue;
    }

    const supply = supplyReports[formation.id];
    if (supply && (supply.coveragePercent < 50 || supply.readinessPercent < 25)) {
      updates.set(formation.id, formation);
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
      updates.set(formation.id, { ...formation, movementProgressTicks: nextProgress });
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
