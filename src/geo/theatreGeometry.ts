import type { GeographicProvince, GeoPosition, MultiPolygon, Polygon } from "./provinceGeometry";

export type Segment = readonly [GeoPosition, GeoPosition];

const polygonsOf = (p: GeographicProvince): readonly Polygon[] =>
  p.geometry.type === "Polygon" ? [p.geometry.coordinates as Polygon] : p.geometry.coordinates as MultiPolygon;

const segmentsOf = (polygon: Polygon): Segment[] =>
  polygon.flatMap((ring) => ring.slice(1).map((point, i): Segment => [ring[i]!, point]));

const cache = new WeakMap<GeographicProvince, Segment[]>();
function outline(province: GeographicProvince): Segment[] {
  let segments = cache.get(province);
  if (!segments) cache.set(province, segments = polygonsOf(province).flatMap(segmentsOf));
  return segments;
}

/** Segments indexed by latitude band, so point tests only read the edges they can cross. */
const bandCache = new WeakMap<GeographicProvince, Map<number, Segment[]>>();
function band(province: GeographicProvince, y: number): readonly Segment[] {
  let bands = bandCache.get(province);
  if (!bands) {
    bandCache.set(province, bands = new Map());
    for (const segment of outline(province)) {
      const [[, ay], [, by]] = segment;
      for (let row = Math.floor(Math.min(ay, by) * 100); row <= Math.floor(Math.max(ay, by) * 100); row++) {
        const list = bands.get(row);
        if (list) list.push(segment); else bands.set(row, [segment]);
      }
    }
  }
  return bands.get(Math.floor(y * 100)) ?? [];
}

/** Even-odd test across every ring, so holes and islands behave. */
export function containsPoint(province: GeographicProvince, [x, y]: GeoPosition): boolean {
  let inside = false;
  for (const [[ax, ay], [bx, by]] of band(province, y)) {
    if ((ay > y) !== (by > y) && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  }
  return inside;
}

function distanceToSegment([x, y]: GeoPosition, [[ax, ay], [bx, by]]: Segment): number {
  const k = Math.cos((y * Math.PI) / 180);
  const dx = (bx - ax) * k;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, (((x - ax) * k) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot((x - ax) * k - t * dx, y - ay - t * dy);
}

/** The sampled point deepest inside the province (not the centroid, which may fall outside). */
export function interiorPoint(province: GeographicProvince): GeoPosition {
  const segments = outline(province);
  const lons = segments.map(([a]) => a[0]);
  const lats = segments.map(([a]) => a[1]);
  const west = Math.min(...lons), south = Math.min(...lats);
  const width = Math.max(...lons) - west, height = Math.max(...lats) - south;
  let best: GeoPosition | undefined;
  let bestDistance = -1;
  for (let i = 1; i < 40; i++) {
    for (let j = 1; j < 40; j++) {
      const point: GeoPosition = [west + (width * i) / 40, south + (height * j) / 40];
      if (!containsPoint(province, point)) continue;
      const distance = Math.min(...segments.map((s) => distanceToSegment(point, s)));
      if (distance > bestDistance) [best, bestDistance] = [point, distance];
    }
  }
  if (!best) throw new Error(\`No interior point for \${province.id}.\`);
  return best;
}

const key = (p: GeoPosition) => \`\${p[0].toFixed(4)},\${p[1].toFixed(4)}\`;

/** Edges that both provinces trace. A single shared vertex is not adjacency. */
export function sharedBorder(a: GeographicProvince, b: GeographicProvince): Segment[] {
  const edge = ([p, q]: Segment) => [key(p), key(q)].sort().join("|");
  const others = new Set(polygonsOf(b).flatMap(segmentsOf).map(edge));
  return polygonsOf(a).flatMap(segmentsOf).filter((s) => others.has(edge(s)));
}

/** Shortest grid walk from one point to another that never leaves the two provinces, then straightened. */
export function marchRoute(pair: readonly GeographicProvince[], from: GeoPosition, to: GeoPosition): GeoPosition[] {
  const inside = (p: GeoPosition) => pair.some((province) => containsPoint(province, p));
  const clear = (a: GeoPosition, b: GeoPosition) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.001);
    for (let i = 1; i < steps; i++) {
      if (!inside([a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps])) return false;
    }
    return true;
  };
  if (clear(from, to)) return [from, to];
  // Coarse first; finer grids only for narrow necks such as southern Limburg.
  for (const step of [0.06, 0.025, 0.01]) {
    const point = (i: number, j: number): GeoPosition => [from[0] + i * step, from[1] + j * step];
    const queue: { i: number; j: number; path: GeoPosition[] }[] = [{ i: 0, j: 0, path: [from] }];
    const seen = new Set(["0,0"]);
    for (let head = 0; head < queue.length && head < 40000; head++) {
      const { i, j, path } = queue[head]!;
      const here = path[path.length - 1]!;
      if (Math.hypot(to[0] - here[0], to[1] - here[1]) < step * 2 && clear(here, to)) {
        const full = [...path, to];
        const straight = [from];
        for (let k = 0; k < full.length - 1;) {
          let next = full.length - 1;
          while (next > k + 1 && !clear(full[k]!, full[next]!)) next--;
          straight.push(full[next]!);
          k = next;
        }
        return straight;
      }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const id = \`\${i + di},\${j + dj}\`;
        const next = point(i + di, j + dj);
        if (seen.has(id) || !inside(next) || !clear(here, next)) continue;
        seen.add(id);
        queue.push({ i: i + di, j: j + dj, path: [...path, next] });
      }
    }
  }
  throw new Error(\`No march route between \${pair.map((p) => p.name).join(" and ")}.\`);
}
