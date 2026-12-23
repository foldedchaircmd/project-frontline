import { describe, it, expect } from "vitest";
import { testTheatre } from "../src/data/testTheatre";
import { createOwnershipState, getProvinceOwner, transferOwnership } from "../src/sim/ownership";

describe("Ownership management", () => {
  it("initializes ownership from theatre", () => {
    const theatre = testTheatre;
    const state = createOwnershipState(theatre);
    const firstProv = theatre.provinces[0];
    expect(getProvinceOwner(state, firstProv.id)).toBe(firstProv.ownerId);
  });

  it("transfers ownership successfully", () => {
    const theatre = testTheatre;
    const state = createOwnershipState(theatre);
    const firstProv = theatre.provinces[0];
    const otherFaction = theatre.factions.find((f) => f.id !== firstProv.ownerId)?.id ?? "east";

    const updated = transferOwnership(state, theatre, firstProv.id, otherFaction);
    expect(getProvinceOwner(updated, firstProv.id)).toBe(otherFaction);
    // original state should be immutable
    expect(getProvinceOwner(state, firstProv.id)).toBe(firstProv.ownerId);
  });

  it("rejects unknown province IDs", () => {
    const theatre = testTheatre;
    const state = createOwnershipState(theatre);
    expect(() => transferOwnership(state, theatre, "fake-prov", theatre.factions[0].id)).toThrow();
  });

  it("rejects unknown faction IDs", () => {
    const theatre = testTheatre;
    const state = createOwnershipState(theatre);
    const firstProv = theatre.provinces[0];
    expect(() => transferOwnership(state, theatre, firstProv.id, "fake-faction")).toThrow();
  });
});
