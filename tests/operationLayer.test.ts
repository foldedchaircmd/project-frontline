import { describe, expect, it } from "vitest";
import { testMapPositions } from "../src/data/testMapPositions";
import { testTheatre } from "../src/data/testTheatre";
import { findNearestAppendableProvince, provinceScreenPoint } from "../src/ui/map/operationLayer";
import { project } from "../src/ui/map/camera";

const size = { width: 1000, height: 800 };
const origin = testMapPositions.p06;
const [x, y] = project(origin.longitude, origin.latitude);
const camera = { x, y, scale: 0.08 };

describe("operation map snapping", () => {
  it("snaps to the nearest friendly neighbour for a defensive line", () => {
    const target = provinceScreenPoint("p05", testMapPositions, camera, size);
    expect(target).toBeDefined();
    if (!target) return;

    expect(findNearestAppendableProvince(
      target.x, target.y, testTheatre, testMapPositions,
      camera, size, "west", "defensive-line", ["p06"], 2,
    )).toBe("p05");
  });

  it("allows an offensive axis to snap to an enemy border province", () => {
    const target = provinceScreenPoint("p07", testMapPositions, camera, size);
    expect(target).toBeDefined();
    if (!target) return;

    expect(findNearestAppendableProvince(
      target.x, target.y, testTheatre, testMapPositions,
      camera, size, "west", "offensive-axis", ["p06"], 2,
    )).toBe("p07");
  });

  it("snaps fallback lines through friendly rear sectors only", () => {
    const target = provinceScreenPoint("p10", testMapPositions, camera, size);
    const enemy = provinceScreenPoint("p07", testMapPositions, camera, size);
    expect(target).toBeDefined();
    expect(enemy).toBeDefined();
    if (!target || !enemy) return;

    expect(findNearestAppendableProvince(
      target.x, target.y, testTheatre, testMapPositions,
      camera, size, "west", "fallback-line", ["p06"], 2,
    )).toBe("p10");
    expect(findNearestAppendableProvince(
      enemy.x, enemy.y, testTheatre, testMapPositions,
      camera, size, "west", "fallback-line", ["p06"], 2,
    )).toBeUndefined();
  });

  it("does not offer an enemy province to a defensive line", () => {
    const target = provinceScreenPoint("p07", testMapPositions, camera, size);
    expect(target).toBeDefined();
    if (!target) return;

    expect(findNearestAppendableProvince(
      target.x, target.y, testTheatre, testMapPositions,
      camera, size, "west", "defensive-line", ["p06"], 2,
    )).toBeUndefined();
  });
});
