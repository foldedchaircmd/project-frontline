import { describe, expect, it } from "vitest";
import { testMapPositions } from "../src/data/testMapPositions";
import { testTheatre } from "../src/data/testTheatre";
import { testFormationState } from "../src/data/testFormations";
import { getFormationMapPosition } from "../src/ui/map/infantryLayer";

describe("test formation map positions", () => {
  it("provides a presentation anchor for every synthetic test province", () => {
    for (const province of testTheatre.provinces) {
      expect(testMapPositions[province.id]).toBeDefined();
    }
  });

  it("keeps a holding formation at its current province", () => {
    const formation = testFormationState.formations[0];
    expect(formation).toBeDefined();
    if (!formation) return;

    expect(getFormationMapPosition(formation, testMapPositions, 0.75))
      .toEqual(testMapPositions[formation.provinceId]);
  });

  it("interpolates an advancing formation between province anchors", () => {
    const formation = testFormationState.formations[0];
    expect(formation).toBeDefined();
    if (!formation) return;

    const moving = {
      ...formation,
      order: { type: "advance" as const, destinationProvinceId: "p10" },
      movementProgressTicks: 1,
    };
    const origin = testMapPositions.p06;
    const destination = testMapPositions.p10;

    expect(getFormationMapPosition(moving, testMapPositions, 1)).toEqual({
      longitude: (origin.longitude + destination.longitude) / 2,
      latitude: (origin.latitude + destination.latitude) / 2,
    });
  });

  it("returns to province position at the end of the movement segment", () => {
    const formation = testFormationState.formations[0];
    expect(formation).toBeDefined();
    if (!formation) return;

    const moving = {
      ...formation,
      order: { type: "advance" as const, destinationProvinceId: "p10" },
      movementProgressTicks: 3,
    };

    expect(getFormationMapPosition(moving, testMapPositions, 0.5))
      .toEqual(testMapPositions.p10);
  });

  it("rejects invalid fractional simulation time", () => {
    const formation = testFormationState.formations[0];
    expect(formation).toBeDefined();
    if (!formation) return;

    expect(() => getFormationMapPosition(formation, testMapPositions, 1))
      .toThrow("Partial tick");
  });
});
