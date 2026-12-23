import { describe, expect, it } from "vitest";
import { testTheatre } from "../src/data/testTheatre";
import { createOwnershipState, getProvinceOwner, transferOwnership } from "../src/sim/ownership";

describe("Ownership management", () => {
  it("initializes ownership from the theatre", () => {
    const state = createOwnershipState(testTheatre);
    const first = testTheatre.provinces[0];
    expect(getProvinceOwner(state, first.id)).toBe(first.ownerId);
  });

  it("transfers ownership immutably", () => {
    const state = createOwnershipState(testTheatre);
    const first = testTheatre.provinces[0];
    const faction = testTheatre.factions.find((candidate) => candidate.id !== first.ownerId);
    if (!faction) throw new Error("Test theatre requires two factions");

    const updated = transferOwnership(state, testTheatre, first.id, faction.id);
    expect(getProvinceOwner(updated, first.id)).toBe(faction.id);
    expect(getProvinceOwner(state, first.id)).toBe(first.ownerId);
    expect(updated).not.toBe(state);
    expect(updated.ownershipMap).not.toBe(state.ownershipMap);
  });

  it("rejects provinces not present in the theatre", () => {
    const state = createOwnershipState(testTheatre);
    expect(() => transferOwnership(state, testTheatre, "missing-province", testTheatre.factions[0].id))
      .toThrow("Unknown province ID");
  });

  it("rejects factions not present in the theatre", () => {
    const state = createOwnershipState(testTheatre);
    const first = testTheatre.provinces[0];
    expect(() => transferOwnership(state, testTheatre, first.id, "missing-faction"))
      .toThrow("Unknown faction ID");
  });
});
