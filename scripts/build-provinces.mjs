// Builds public/geo/provinces/provinces.json from Natural Earth (public domain).
// Usage: node scripts/build-provinces.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const VERSION = "v5.1.1";
const BOUNDS = { west: -11, south: 41, east: 27, north: 57 };
// Clip slightly beyond bounds to avoid edge artifacts.
const MARGIN = 1;
const clip = { west: BOUNDS.west - MARGIN, south: BOUNDS.south - MARGIN, east: BOUNDS.east + MARGIN, north: BOUNDS.north + MARGIN };

const raw = readFileSync("public/geo/provinces/raw.geojson");
const sourceHash = createHash("sha256").update(raw).digest("hex");
const data = JSON.parse(raw);

const inside = ([x, y]) => x >= clip.west && x <= clip.east && y >= clip.south && y <= clip.north;
const tidy = (points) => {
  const out = [];
  for (const [x, y] of points) {
    const p = [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out;
};

const parts = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);

const provinces = data.features
  .filter((f) => {
    if (!f.geometry || !f.geometry.coordinates) return false;
    // Strictly filter based on bounding box
    const allRings = parts(f.geometry).flat();
    return allRings.some(ring => ring.some(inside));
  })
  .map((f) => {
    const p = f.properties;
    return {
      id: p.adm1_code || p.gns_id || `prov-${p.name}-${p.adm0_a3}`, // Use stable ID from Natural Earth
      name: p.name ?? p.name_en,
      country: p.admin,
      countryCode: p.adm0_a3,
      isoCode: p.iso_3166_2,
      type: p.type_en || p.type,
      geometry: {
        type: f.geometry.type,
        coordinates: parts(f.geometry).map(rings => rings.map(tidy))
      }
    };
  });

// Filter out duplicates and ensure stable order
const uniqueProvinces = Array.from(new Map(provinces.map(p => [p.id, p])).values())
  .sort((a, b) => a.id.localeCompare(b.id));

const output = {
  version: VERSION,
  provenance: { dataset: "Natural Earth 1:10m Admin-1", version: VERSION, licence: "Public domain", sha256: sourceHash },
  provinces: uniqueProvinces
};

mkdirSync("public/geo/provinces", { recursive: true });
writeFileSync("public/geo/provinces/provinces.json", JSON.stringify(output));
console.log(`Generated ${uniqueProvinces.length} provinces.`);
