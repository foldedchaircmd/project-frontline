import type {
  ProvinceDefinition,
  ProvinceGeometry,
  ProvincePosition,
  ProvinceRing,
} from "./Province";

function polygonsOf(geometry: ProvinceGeometry) {
  return geometry.type === "Polygon"
    ? [geometry.coordinates]
    : geometry.coordinates;
}

function ringsOf(geometry: ProvinceGeometry): readonly ProvinceRing[] {
  return polygonsOf(geometry).flat();
}

function coordinateKey([longitude, latitude]: ProvincePosition): string {
  // Natural Earth stores both sides of administrative borders at the same
  // precision. Quantising to 0.001° tolerates harmless JSON rounding while
  // remaining far finer than a strategic map tile.
  return `${Math.round(longitude * 1000)},${Math.round(latitude * 1000)}`;
}

function edgeKey(a: ProvincePosition, b: ProvincePosition): string | null {
  const first = coordinateKey(a);
  const second = coordinateKey(b);
  if (first === second) return null;
  return first < second ? `${first}|${second}` : `${second}|${first}`;
}

/**
 * Derive province adjacency from shared boundary segments, not from visual
 * proximity or manually guessed neighbour lists. Point-only contact is not
 * considered a passable border.
 */
export function buildProvinceAdjacency(
  provinces: readonly Pick<ProvinceDefinition, "id" | "geometry">[],
): ReadonlyMap<string, readonly string[]> {
  const edgeOwners = new Map<string, Set<string>>();
  const neighbours = new Map<string, Set<string>>(
    provinces.map((province) => [province.id, new Set<string>()]),
  );

  for (const province of provinces) {
    for (const ring of ringsOf(province.geometry)) {
      // GeoJSON rings are closed: the final coordinate repeats the first.
      for (let index = 0; index < ring.length - 1; index++) {
        const key = edgeKey(ring[index]!, ring[index + 1]!);
        if (key === null) continue;
        const owners = edgeOwners.get(key) ?? new Set<string>();
        owners.add(province.id);
        edgeOwners.set(key, owners);
      }
    }
  }

  for (const owners of edgeOwners.values()) {
    if (owners.size < 2) continue;
    const ids = [...owners].sort();
    for (let left = 0; left < ids.length; left++) {
      for (let right = left + 1; right < ids.length; right++) {
        neighbours.get(ids[left]!)?.add(ids[right]!);
        neighbours.get(ids[right]!)?.add(ids[left]!);
      }
    }
  }

  return new Map(
    [...neighbours.entries()].map(([id, ids]) => [id, [...ids].sort()]),
  );
}

function pointInRing(
  longitude: number,
  latitude: number,
  ring: ProvinceRing,
): boolean {
  let inside = false;
  for (
    let current = 0, previous = ring.length - 1;
    current < ring.length;
    previous = current++
  ) {
    const [currentX, currentY] = ring[current]!;
    const [previousX, previousY] = ring[previous]!;
    const crosses =
      (currentY > latitude) !== (previousY > latitude) &&
      longitude <
        ((previousX - currentX) * (latitude - currentY)) /
          (previousY - currentY) +
          currentX;
    if (crosses) inside = !inside;
  }
  return inside;
}

function pointInPolygon(
  longitude: number,
  latitude: number,
  rings: ProvincePolygonRings,
): boolean {
  const [outer, ...holes] = rings;
  if (!outer || !pointInRing(longitude, latitude, outer)) return false;
  return !holes.some((hole) => pointInRing(longitude, latitude, hole));
}

type ProvincePolygonRings = readonly ProvinceRing[];

/**
 * Tests a geographic point against all polygon parts, including interior holes.
 */
export function provinceContains(
  province: Pick<ProvinceDefinition, "geometry">,
  longitude: number,
  latitude: number,
): boolean {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return false;
  return polygonsOf(province.geometry).some((rings) =>
    pointInPolygon(longitude, latitude, rings),
  );
}

/**
 * Finds the province containing a longitude/latitude pair, if it is in this
 * theatre.
 */
export function provinceAt(
  provinces: readonly ProvinceDefinition[],
  longitude: number,
  latitude: number,
): ProvinceDefinition | undefined {
  return provinces.find((province) =>
    provinceContains(province, longitude, latitude),
  );
}
