import { describe, expect, it } from "vitest";
import { testMapPositions } from "../src/data/testMapPositions";
import { testTheatre } from "../src/data/testTheatre";
import { testFormationState } from "../src/data/testFormations";
import { INFANTRY_UNIT_TYPE, type InfantryFormation } from "../src/sim/formation";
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
      movementProgressTicks: 2,
    };
    const origin = testMapPositions.p06;
    const destination = testMapPositions.p10;

    expect(getFormationMapPosition(moving, testMapPositions, 0)).toEqual({
      longitude: (origin.longitude + destination.longitude) / 2,
      latitude: (origin.latitude + destination.latitude) / 2,
    });
  });

  it("approaches the destination just before the final movement tick", () => {
    const formation = testFormationState.formations[0];
    expect(formation).toBeDefined();
    if (!formation) return;

    const moving = {
      ...formation,
      order: { type: "advance" as const, destinationProvinceId: "p10" },
      movementProgressTicks: 3,
    };
    const origin = testMapPositions.p06;
    const destination = testMapPositions.p10;
    const progress = (3 + 0.99) / 4;

    expect(getFormationMapPosition(moving, testMapPositions, 0.99)).toEqual({
      longitude: origin.longitude + (destination.longitude - origin.longitude) * progress,
      latitude: origin.latitude + (destination.latitude - origin.latitude) * progress,
    });
  });

  it("rejects invalid fractional simulation time", () => {
    const formation = testFormationState.formations[0];
    expect(formation).toBeDefined();
    if (!formation) return;

    expect(() => getFormationMapPosition(formation, testMapPositions, 1))
      .toThrow("Partial tick");
  });
});


describe("retreat formation rendering", () => {
  it("interpolates a retreating formation toward its next stored fallback sector", () => {
    const unit: InfantryFormation = {
      id: "retreating",
      factionId: "west",
      unitType: INFANTRY_UNIT_TYPE,
      provinceId: "p06",
      personnel: 900,
      maximumPersonnel: 900,
      organisation: 80,
      order: {
        type: "retreat",
        fallbackPlanId: "operation-2",
        provincePathIds: ["p06", "p10", "p09"],
        currentPathIndex: 0,
      },
      movementProgressTicks: 2,
    };
    const position = getFormationMapPosition(unit, testMapPositions, 0.5);
    const origin = testMapPositions.p06;
    const destination = testMapPositions.p10;
    expect(position).toEqual({
      longitude: origin.longitude + (destination.longitude - origin.longitude) * 0.625,
      latitude: origin.latitude + (destination.latitude - origin.latitude) * 0.625,
    });
  });
});
