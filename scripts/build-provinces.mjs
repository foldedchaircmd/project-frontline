// Rebuilds public/geo/provinces/provinces.json from the pinned Natural Earth source.
// The worldwide source is processed in memory and is never copied into public/.
// Usage: node scripts/build-provinces.mjs
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const VERSION = "v5.1.2";
const SOURCE_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_1_states_provinces.geojson";
const SOURCE_SHA256 = "22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5";
const BOUNDS = { west: -11, south: 41, east: 27, north: 57 };
const MARGIN_DEGREES = 1;

const response = await fetch(SOURCE_URL);
if (!response.ok) throw new Error("Natural Earth download failed: HTTP " + response.status);

const bytes = Buffer.from(await response.arrayBuffer());
const sourceSha256 = createHash("sha256").update(bytes).digest("hex");
if (sourceSha256 !== SOURCE_SHA256) throw new Error("Natural Earth SHA-256 mismatch");

const source = JSON.parse(bytes.toString("utf8"));
if (source.type !== "FeatureCollection" || !Array.isArray(source.features)) {
  throw new Error("Invalid Natural Earth FeatureCollection");
}

const extent = {
  west: BOUNDS.west - MARGIN_DEGREES,
  south: BOUNDS.south - MARGIN_DEGREES,
  east: BOUNDS.east + MARGIN_DEGREES,
  north: BOUNDS.north + MARGIN_DEGREES,
};

function polygonsOf(geometry) {
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

function intersectsByVertex(geometry) {
  return polygonsOf(geometry).some((polygon) =>
    polygon.some((ring) => ring.some(([lon, lat]) =>
      lon >= extent.west && lon <= extent.east &&
      lat >= extent.south && lat <= extent.north
    ))
  );
}

function normalizeRing(ring, provinceId) {
  if (!Array.isArray(ring) || ring.length < 4) throw new Error("Invalid ring in " + provinceId);
  const normalized = [];

  for (const position of ring) {
    if (!Array.isArray(position) || position.length < 2) {
      throw new Error("Invalid coordinate in " + provinceId);
    }
    const lon = position[0];
    const lat = position[1];
    if (!Number.isFinite(lon) || !Number.isFinite(lat) ||
        lon < -180 || lon > 180 || lat < -90 || lat > 90) {
      throw new Error("Out-of-range coordinate in " + provinceId);
    }

    const round = (value) => {
      const result = Number(value.toFixed(3));
      return Object.is(result, -0) ? 0 : result;
    };
    const point = [round(lon), round(lat)];
    const last = normalized[normalized.length - 1];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) normalized.push(point);
  }

  if (normalized.length < 3) throw new Error("Degenerate ring in " + provinceId);
  const first = normalized[0];
  const last = normalized[normalized.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) normalized.push([...first]);
  if (normalized.length < 4) throw new Error("Degenerate closed ring in " + provinceId);
  return normalized;
}

const ids = new Set();
const provinces = [];
let polygonFeatureCount = 0;
let multiPolygonFeatureCount = 0;
let polygonCount = 0;
let ringCount = 0;
let holeCount = 0;
let coordinateCount = 0;

for (const feature of source.features) {
  const geometry = feature.geometry;
  const properties = feature.properties || {};
  if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type)) continue;
  if (!intersectsByVertex(geometry)) continue;

  const fallbackId = "prov-" + (properties.name || "") + "-" + (properties.adm0_a3 || "");
  const id = String(properties.adm1_code || properties.gns_id || fallbackId).trim();
  const name = String(properties.name || properties.name_en || "").trim();
  const country = String(properties.admin || "").trim();
  const countryCode = String(properties.adm0_a3 || "").trim();

  if (!id || !name || !country || !countryCode) {
    throw new Error("Missing province identity fields: " + (id || name || "unknown"));
  }
  if (ids.has(id)) throw new Error("Duplicate province ID: " + id);
  ids.add(id);

  const polygons = polygonsOf(geometry);
  if (polygons.length === 0) throw new Error("Empty geometry: " + id);

  const normalizedPolygons = polygons.map((polygon) => {
    if (!Array.isArray(polygon) || polygon.length === 0) throw new Error("Empty polygon: " + id);
    return polygon.map((ring, index) => {
      ringCount += 1;
      if (index > 0) holeCount += 1;
      const normalized = normalizeRing(ring, id);
      coordinateCount += normalized.length;
      return normalized;
    });
  });

  if (geometry.type === "Polygon") polygonFeatureCount += 1;
  else multiPolygonFeatureCount += 1;
  polygonCount += normalizedPolygons.length;

  provinces.push({
    id,
    name,
    country,
    countryCode,
    ...(properties.iso_3166_2 ? { isoCode: properties.iso_3166_2 } : {}),
    ...((properties.type_en || properties.type) ? { type: properties.type_en || properties.type } : {}),
    geometry: {
      type: geometry.type,
      // GeoJSON Polygon is [rings]; MultiPolygon is [polygons].
      coordinates: geometry.type === "Polygon" ? normalizedPolygons[0] : normalizedPolygons,
    },
  });
}

provinces.sort((a, b) => a.id.localeCompare(b.id));
if (provinces.length !== 1357) {
  throw new Error("Expected 1,357 regional features, received " + provinces.length);
}

const output = {
  version: VERSION,
  bounds: BOUNDS,
  marginDegrees: MARGIN_DEGREES,
  stats: {
    featureCount: provinces.length,
    polygonCount,
    polygonFeatureCount,
    multiPolygonFeatureCount,
    ringCount,
    holeCount,
    coordinateCount,
  },
  provenance: {
    dataset: "Natural Earth 1:10m Admin-1 States, Provinces",
    version: VERSION,
    sourceUrl: "https://github.com/nvkelso/natural-earth-vector/blob/" + VERSION + "/geojson/ne_10m_admin_1_states_provinces.geojson",
    licence: "Public domain",
    sha256: sourceSha256,
  },
  provinces,
};

mkdirSync("public/geo/provinces", { recursive: true });
writeFileSync("public/geo/provinces/provinces.json", JSON.stringify(output) + "\n");
console.log(JSON.stringify(output.stats, null, 2));
