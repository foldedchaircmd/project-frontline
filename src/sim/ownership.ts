import type { Theatre } from "./province";

export interface OwnershipState {
  /** Province ID to faction ID. This is scenario state, not geographic data. */
  readonly ownershipMap: Readonly<Record<string, string>>;
}

export function createOwnershipState(theatre: Theatre): OwnershipState {
  const ownershipMap: Record<string, string> = Object.create(null) as Record<string, string>;
  for (const province of theatre.provinces) {
    ownershipMap[province.id] = province.ownerId;
  }
  return { ownershipMap };
}

export function getProvinceOwner(state: OwnershipState, provinceId: string): string | undefined {
  return state.ownershipMap[provinceId];
}

export function transferOwnership(
  state: OwnershipState,
  theatre: Theatre,
  provinceId: string,
  newFactionId: string,
): OwnershipState {
  const provinceExists = theatre.provinces.some((province) => province.id === provinceId);
  if (!provinceExists || !Object.hasOwn(state.ownershipMap, provinceId)) {
    throw new Error("Unknown province ID: " + provinceId);
  }
  const factionExists = theatre.factions.some((faction) => faction.id === newFactionId);
  if (!factionExists) {
    throw new Error("Unknown faction ID: " + newFactionId);
  }

  return {
    ownershipMap: {
      ...state.ownershipMap,
      [provinceId]: newFactionId,
    },
  };
}
