import type { Theatre } from "./province";

export interface OwnershipState {
  readonly ownershipMap: Readonly<Record<string, string>>; // provinceId -> factionId
}

export function createOwnershipState(theatre: Theatre): OwnershipState {
  const map: Record<string, string> = {};
  for (const p of theatre.provinces) {
    map[p.id] = p.ownerId;
  }
  return { ownershipMap: map };
}

export function getProvinceOwner(state: OwnershipState, provinceId: string): string | undefined {
  return state.ownershipMap[provinceId];
}

export function transferOwnership(
  state: OwnershipState,
  theatre: Theatre,
  provinceId: string,
  newFactionId: string
): OwnershipState {
  if (!state.ownershipMap[provinceId]) {
    throw new Error(`Unknown province ID: ${provinceId}`);
  }
  const factionExists = theatre.factions.some((f) => f.id === newFactionId);
  if (!factionExists) {
    throw new Error(`Unknown faction ID: ${newFactionId}`);
  }

  return {
    ownershipMap: {
      ...state.ownershipMap,
      [provinceId]: newFactionId,
    },
  };
}
