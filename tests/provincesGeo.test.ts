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

  it("uses correct GeoJSON nesting, closed rings and preserved holes", () => {
    if (dataset.stats.featureCount !== dataset.provinces.length) throw new Error("Feature count mismatch");
    let multiCount = 0;
    let holeCount = 0;
    let polygonCount = 0;
    let coordinateCount = 0;

    for (const province of dataset.provinces) {
      const polygons = polygonsOf(province.geometry);
      if (!polygons.length) throw new Error("Empty geometry: " + province.id);
      if (province.geometry.type === "MultiPolygon") multiCount += 1;
      else if (province.geometry.type !== "Polygon") throw new Error("Unsupported geometry: " + province.id);

      for (const polygon of polygons) {
        polygonCount += 1;
        if (!polygon.length) throw new Error("Empty polygon: " + province.id);

        for (let ringIndex = 0; ringIndex < polygon.length; ringIndex += 1) {
          const ring = polygon[ringIndex];
          if (ringIndex > 0) holeCount += 1;
          if (ring.length < 4) throw new Error("Ring too short: " + province.id);
          const first = ring[0];
          const last = ring[ring.length - 1];
          if (first[0] !== last[0] || first[1] !== last[1]) {
            throw new Error("Ring is not closed: " + province.id);
          }

          for (const position of ring) {
            coordinateCount += 1;
            const lon = position[0];
            const lat = position[1];
            if (!Number.isFinite(lon) || !Number.isFinite(lat) ||
                lon < -180 || lon > 180 || lat < -90 || lat > 90) {
              throw new Error("Invalid coordinate in " + province.id);
            }
          }
        }
      }
    }

    expect(polygonCount).toBe(dataset.stats.polygonCount);
    expect(multiCount).toBe(dataset.stats.multiPolygonFeatureCount);
    expect(multiCount).toBe(100);
    expect(holeCount).toBe(dataset.stats.holeCount);
    expect(holeCount).toBe(43);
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
      if (west > limit.east + margin || east < limit.west - margin ||
          south > limit.north + margin || north < limit.south - margin) {
        throw new Error("Province outside selection extent: " + province.id);
      }
    }
  });
});
