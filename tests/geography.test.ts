/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Geography, LonLat, Polygon } from "../src/geo/geography";

const geography = JSON.parse(
  readFileSync(new URL("../public/geo/central-europe.json", import.meta.url), "utf8"),
) as Geography;

// Even-odd ray casting across every ring, matching how the map is filled.
function contains(polygons: readonly Polygon[], [x, y]: LonLat): boolean {
  let inside = false;
  for (const rings of polygons)
    for (const ring of rings)
      ring.forEach(([ax, ay], i) => {
        const [bx, by] = ring[(i + 1) % ring.length]!;
        if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
      });
  return inside;
}

describe("central Europe geography", () => {
  it("puts known places on land or water", () => {
    expect(contains(geography.land, [2.35, 48.86])).toBe(true); // Paris
    expect(contains(geography.land, [14.42, 50.09])).toBe(true); // Prague
    expect(contains(geography.land, [3, 56])).toBe(false); // North Sea
    expect(contains(geography.land, [-6, 46])).toBe(false); // Bay of Biscay
  });

  it("includes real rivers, lakes, ranges and surveyed peaks", () => {
    expect(geography.rivers.map((r) => r.name)).toEqual(expect.arrayContaining(["Rhine", "Seine", "Elbe"]));
    expect(geography.lakes.length).toBeGreaterThan(50);
    expect(geography.ranges.map((r) => r.name)).toEqual(expect.arrayContaining(["Alps", "Pyrenees"]));
    expect(geography.peaks.find((p) => p.name === "Mont Blanc")?.elevation).toBeGreaterThan(4800);
  });

  it("holds no political data", () => {
    expect(JSON.stringify(geography)).not.toMatch(/"(ownerId|factionId|provinceId)"/);
  });

  it("records where the data came from", () => {
    expect(geography.provenance.licence).toBe("Public domain");
    expect(Object.keys(geography.provenance.sha256)).toHaveLength(8);
  });
});
