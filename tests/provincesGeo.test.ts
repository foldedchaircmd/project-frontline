import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { MultiPolygon, Polygon, ProvinceDataset } from "../src/geo/provinceGeometry";

const dataset = JSON.parse(
  readFileSync("public/geo/provinces/provinces.json", "utf8"),
) as ProvinceDataset;

function polygonsOf(geometry: ProvinceDataset["provinces"][number]["geometry"]): readonly Polygon[] {
  return geometry.type === "Polygon"
    ? [geometry.coordinates as Polygon]
    : geometry.coordinates as MultiPolygon;
}

describe("Natural Earth province dataset", () => {
  it("records the pinned Natural Earth v5.1.2 source and provenance", () => {
    expect(dataset.version).toBe("v5.1.2");
    expect(dataset.provenance.version).toBe(dataset.version);
    expect(dataset.provenance.dataset).toContain("Natural Earth 1:10m Admin-1");
    expect(dataset.provenance.licence).toBe("Public domain");
    expect(dataset.provenance.sha256).toBe("22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5");
    expect(dataset.provenance.sourceUrl).toContain("/v5.1.2/");
  });

  it("contains 1,357 uniquely identified regional features", () => {
    expect(dataset.provinces.length).toBe(1357);
    const ids = dataset.provinces.map((province) => province.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.trim().length > 0)).toBe(true);
    expect(dataset.provinces.every((province) =>
      province.name.length > 0 && province.country.length > 0 && province.countryCode.length > 0,
    )).toBe(true);
  });

  it("uses correct GeoJSON Polygon and MultiPolygon nesting, closed rings and preserved holes", () => {
    expect(dataset.stats.featureCount).toBe(dataset.provinces.length);
    expect(dataset.stats.multiPolygonFeatureCount).toBe(100);
    expect(dataset.stats.holeCount).toBe(43);

    let multiCount = 0;
    let holeCount = 0;
    let polygonCount = 0;
    let coordinateCount = 0;

    for (const province of dataset.provinces) {
      const polygons = polygonsOf(province.geometry);
      expect(polygons.length).toBeGreaterThan(0);
      if (province.geometry.type === "MultiPolygon") multiCount += 1;

      for (const polygon of polygons) {
        polygonCount += 1;
        expect(polygon.length).toBeGreaterThan(0);
        for (const [ringIndex, ring] of polygon.entries()) {
          if (ringIndex > 0) holeCount += 1;
          expect(ring.length).toBeGreaterThanOrEqual(4);
          expect(ring[0]).toEqual(ring[ring.length - 1]);

          for (const position of ring) {
            coordinateCount += 1;
            expect(position).toHaveLength(2);
            expect(Number.isFinite(position[0])).toBe(true);
            expect(Number.isFinite(position[1])).toBe(true);
            expect(position[0]).toBeGreaterThanOrEqual(-180);
            expect(position[0]).toBeLessThanOrEqual(180);
            expect(position[1]).toBeGreaterThanOrEqual(-90);
            expect(position[1]).toBeLessThanOrEqual(90);
          }
        }
      }
    }

    expect(polygonCount).toBe(dataset.stats.polygonCount);
    expect(multiCount).toBe(dataset.stats.multiPolygonFeatureCount);
    expect(holeCount).toBe(dataset.stats.holeCount);
    expect(coordinateCount).toBe(dataset.stats.coordinateCount);
  });

  it("selects features intersecting the configured extent plus margin", () => {
    const limit = dataset.bounds;
    const margin = dataset.marginDegrees;
    for (const province of dataset.provinces) {
      let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
      for (const polygon of polygonsOf(province.geometry)) {
        for (const ring of polygon) {
          for (const [lon, lat] of ring) {
            west = Math.min(west, lon);
            south = Math.min(south, lat);
            east = Math.max(east, lon);
            north = Math.max(north, lat);
          }
        }
      }
      expect(west).toBeLessThanOrEqual(limit.east + margin);
      expect(east).toBeGreaterThanOrEqual(limit.west - margin);
      expect(south).toBeLessThanOrEqual(limit.north + margin);
      expect(north).toBeGreaterThanOrEqual(limit.south - margin);
    }
  });
});
