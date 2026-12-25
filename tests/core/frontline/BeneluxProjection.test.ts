import {
  projectBeneluxCoordinate,
  unprojectBeneluxCoordinate,
} from "@frontline/core/BeneluxProjection";
import { describe, expect, it } from "vitest";

describe("Benelux coordinate projection", () => {
  it("round-trips geographic points at native map dimensions", () => {
    const points = [
      { longitude: 4.4025, latitude: 51.2194 },
      { longitude: 4.477, latitude: 51.571 },
      { longitude: 6.1296, latitude: 49.6116 },
      { longitude: 5.1214, latitude: 52.0907 },
    ];

    for (const point of points) {
      const projected = projectBeneluxCoordinate(
        point.longitude,
        point.latitude,
      );
      const geographic = unprojectBeneluxCoordinate(
        projected.x,
        projected.y,
      );
      expect(geographic.longitude).toBeCloseTo(point.longitude, 9);
      expect(geographic.latitude).toBeCloseTo(point.latitude, 9);
    }
  });

  it("round-trips when the map plane is scaled", () => {
    const width = 802;
    const height = 722;
    const projected = projectBeneluxCoordinate(4.4025, 51.2194, width, height);
    const geographic = unprojectBeneluxCoordinate(
      projected.x,
      projected.y,
      width,
      height,
    );

    expect(geographic.longitude).toBeCloseTo(4.4025, 9);
    expect(geographic.latitude).toBeCloseTo(51.2194, 9);
  });

  it("rejects invalid map coordinates and dimensions", () => {
    expect(() => unprojectBeneluxCoordinate(Number.NaN, 0)).toThrow(
      "Invalid Benelux inverse projection input",
    );
    expect(() => unprojectBeneluxCoordinate(0, 0, 0, 100)).toThrow(
      "Invalid Benelux inverse projection input",
    );
  });
});
