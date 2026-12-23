// Builds public/geo/central-europe.json from Natural Earth (public domain).
// Usage: node scripts/build-geodata.mjs
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const VERSION = "v5.1.2";
const BASE = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${VERSION}/geojson`;
const BOUNDS = { west: -11, south: 41, east: 27, north: 57 };
// Geometry is clipped outside the viewable bounds, so cut edges never show.
const MARGIN = 2;
const clip = { west: BOUNDS.west - MARGIN, south: BOUNDS.south - MARGIN, east: BOUNDS.east + MARGIN, north: BOUNDS.north + MARGIN };
const sources = {};

async function load(name) {
  const file = `.geo-cache/${name}.json`;
  if (!existsSync(file)) {
    const res = await fetch(`${BASE}/ne_10m_${name}.geojson`);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    mkdirSync(".geo-cache", { recursive: true });
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  const raw = readFileSync(file);
  sources[`ne_10m_${name}`] = createHash("sha256").update(raw).digest("hex");
  return JSON.parse(raw).features;
}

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

// Sutherland-Hodgman against the four sides of the clip rectangle.
function clipRing(ring) {
  let points = ring;
  for (const [axis, limit, sign] of [[0, clip.west, 1], [0, clip.east, -1], [1, clip.south, 1], [1, clip.north, -1]]) {
    const next = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[(i + points.length - 1) % points.length];
      const b = points[i];
      const aIn = (a[axis] - limit) * sign >= 0;
      const bIn = (b[axis] - limit) * sign >= 0;
      if (aIn !== bIn) {
        const t = (limit - a[axis]) / (b[axis] - a[axis]);
        next.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
      if (bIn) next.push(b);
    }
    points = next;
  }
  return tidy(points);
}

const parts = (g, single) => (g.type === single ? [g.coordinates] : g.coordinates);
const polygons = (features) =>
  features.flatMap((f) =>
    parts(f.geometry, "Polygon")
      .map((rings) => rings.map(clipRing).filter((r) => r.length >= 3))
      .filter((rings) => rings.length > 0),
  );

function lines(features) {
  const out = [];
  for (const f of features) {
    const p = f.properties;
    if (!f.geometry || /canal/i.test(p.featurecla)) continue;
    for (const line of parts(f.geometry, "LineString")) {
      let run = [];
      const flush = () => {
        const points = tidy(run);
        if (points.length > 1) out.push({ name: p.name ?? null, minZoom: p.min_zoom, points });
        run = [];
      };
      for (const point of line) (inside(point) ? run.push(point) : flush());
      flush();
    }
  }
  return out;
}

// Reservoirs are left out: many post-date the 1914-1945 setting.
const lakes = (features) =>
  features
    .filter((f) => !/reservoir/i.test(f.properties.featurecla) && !(f.properties.year > 1945))
    .flatMap((f) =>
      polygons([f]).map((rings) => ({ name: f.properties.name ?? null, minZoom: f.properties.min_zoom, rings })),
    );

const centre = BOUNDS;
const within = (x, y) => x > centre.west && x < centre.east && y > centre.south && y < centre.north;

// Label anchor and tilt from the principal axis of the range outline.
function rangeLabel(f) {
  const ring = parts(f.geometry, "Polygon")[0][0];
  const n = ring.length;
  const mx = ring.reduce((s, p) => s + p[0], 0) / n;
  const my = ring.reduce((s, p) => s + p[1], 0) / n;
  const k = Math.cos((my * Math.PI) / 180);
  let xx = 0, yy = 0, xy = 0;
  for (const [x, y] of ring) {
    const dx = (x - mx) * k, dy = y - my;
    xx += dx * dx; yy += dy * dy; xy += dx * dy;
  }
  return {
    name: f.properties.NAME_EN || f.properties.NAME,
    lon: Math.round(mx * 1000) / 1000,
    lat: Math.round(my * 1000) / 1000,
    tilt: Math.round((0.5 * Math.atan2(2 * xy, xx - yy) * 180) / Math.PI),
    minZoom: f.properties.MIN_LABEL,
  };
}

const geography = {
  id: "central-europe",
  bounds: BOUNDS,
  provenance: { dataset: "Natural Earth 1:10m", version: VERSION, licence: "Public domain", sha256: sources },
  land: polygons(await load("land")),
  islands: polygons(await load("minor_islands")),
  lakes: [...lakes(await load("lakes")), ...lakes(await load("lakes_europe"))],
  rivers: [...lines(await load("rivers_lake_centerlines")), ...lines(await load("rivers_europe"))],
  ranges: (await load("geography_regions_polys"))
    .filter((f) => f.properties.FEATURECLA === "Range/mtn")
    .map(rangeLabel)
    .filter((r) => within(r.lon, r.lat)),
  peaks: (await load("geography_regions_elevation_points"))
    .map((f) => ({ name: f.properties.name, elevation: f.properties.elevation, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], kind: f.properties.featurecla }))
    .filter((p) => p.kind === "mountain" && within(p.lon, p.lat))
    .map(({ kind, ...p }) => p),
};

mkdirSync("public/geo", { recursive: true });
writeFileSync("public/geo/central-europe.json", JSON.stringify(geography));
for (const key of ["land", "islands", "lakes", "rivers", "ranges", "peaks"]) console.log(key, geography[key].length);
