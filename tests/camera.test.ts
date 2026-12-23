import { describe, expect, it } from "vitest";
import { clampCamera, fitCamera, MAX_MAGNIFICATION, minScale, zoomAt } from "../src/ui/map/camera";

const bounds = { west: -11, south: 41, east: 27, north: 57 };
const size = { width: 1366, height: 768 };

describe("map camera", () => {
  it("opens filling the screen", () => {
    expect(fitCamera(bounds, size).scale).toBeCloseTo(minScale(bounds, size));
  });

  it("limits how far in and out it can zoom", () => {
    const start = fitCamera(bounds, size);
    expect(zoomAt(start, 0.01, 0, 0, bounds, size).scale).toBeCloseTo(start.scale);
    expect(zoomAt(start, 1000, 0, 0, bounds, size).scale).toBeCloseTo(start.scale * MAX_MAGNIFICATION);
  });

  it("keeps the point under the cursor still while zooming", () => {
    const start = zoomAt(fitCamera(bounds, size), 3, 683, 384, bounds, size);
    const next = zoomAt(start, 2, 900, 300, bounds, size);
    const worldX = (c: typeof start) => c.x + (900 - size.width / 2) / c.scale;
    expect(worldX(next)).toBeCloseTo(worldX(start), 6);
  });

  it("cannot pan outside the mapped area", () => {
    const start = fitCamera(bounds, size);
    const lost = clampCamera({ ...start, x: 0, y: 0 }, bounds, size);
    expect(lost).toEqual(clampCamera(lost, bounds, size));
    expect(lost.x).toBeGreaterThan(0);
  });
});
