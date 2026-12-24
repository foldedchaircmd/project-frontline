export interface BeneluxTilePoint {
  readonly x: number;
  readonly y: number;
}

const NATIVE_MAP_WIDTH = 1604;
const NATIVE_MAP_HEIGHT = 1444;

const GEO_TO_X = {
  longitude: 269.6912854338233,
  latitude: 24.85693979689058,
  offset: -1827.8661247869632,
} as const;
const GEO_TO_Y = {
  longitude: -37.00178182339795,
  latitude: -262.5866263379314,
  offset: 14465.829906611332,
} as const;

/**
 * Projects Natural Earth coordinates into the OpenFront Benelux tile plane.
 * Provisional seven-anchor affine fit: about 29 tiles RMS at native size.
 * Check alignment against the game raster before relying on this for orders.
 */
export function projectBeneluxCoordinate(
  longitude: number,
  latitude: number,
  mapWidth = NATIVE_MAP_WIDTH,
  mapHeight = NATIVE_MAP_HEIGHT,
): BeneluxTilePoint {
  if (
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(mapWidth) ||
    !Number.isFinite(mapHeight) ||
    mapWidth <= 0 ||
    mapHeight <= 0
  ) {
    throw new Error("Invalid Benelux projection input");
  }

  return {
    x:
      (GEO_TO_X.longitude * longitude +
        GEO_TO_X.latitude * latitude +
        GEO_TO_X.offset) *
      (mapWidth / NATIVE_MAP_WIDTH),
    y:
      (GEO_TO_Y.longitude * longitude +
        GEO_TO_Y.latitude * latitude +
        GEO_TO_Y.offset) *
      (mapHeight / NATIVE_MAP_HEIGHT),
  };
}
