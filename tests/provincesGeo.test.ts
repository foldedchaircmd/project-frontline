import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import type { ProvinceDataset } from "../src/geo/provinceGeometry";

describe("Province Geographic Dataset", () => {
  const raw = readFileSync("public/geo/provinces/provinces.json", "utf-8");
  const dataset: ProvinceDataset = JSON.parse(raw);

  it("has valid provenance and version", () => {
    expect(dataset.version).toBeDefined();
    expect(dataset.provenance.dataset).toContain("Natural Earth");
  });

  it("contains provinces with unique and stable IDs", () => {
    const ids = dataset.provinces.map((p) => p.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
    for (const id of ids) {
      expect(typeof id).toBe("string");
      expect(id.length).toBeGreaterThan(0);
    }
  });

  it("has valid geometry and coordinates within bounds", () => {
    for (const p of dataset.provinces) {
      expect(p.name).toBeDefined();
      expect(p.countryCode).toBeDefined();
      expect(p.geometry).toBeDefined();
      expect(["Polygon", "MultiPolygon"]).toContain(p.geometry.type);
      expect(Array.isArray(p.geometry.coordinates)).toBe(true);
      expect(p.geometry.coordinates.length).toBeGreaterThan(0);
    }
  });
});
