/**
 * Physical elevation data only. No rendering or DOM dependencies.
 * Grid samples are signed Int16 metres, row-major from north to south.
 */
export interface TerrainBounds {
  readonly west: number; readonly south: number; readonly east: number; readonly north: number;
}
export interface TerrainMetadata {
  readonly schemaVersion: 1;
  readonly source: string;
  readonly product: string;
  readonly sourceUrl: string;
  readonly licenceUrl: string;
  readonly attribution: string;
  readonly modelType: "Digital Surface Model";
  readonly verticalDatum: string;
  readonly crs: string;
  readonly width: number;
  readonly height: number;
  readonly bounds: TerrainBounds;
  readonly pixelCenterWest: number;
  readonly pixelCenterNorth: number;
  readonly pixelSizeLongitude: number;
  readonly pixelSizeLatitude: number;
  readonly heightFile: string;
  readonly hillshadeFile: string;
  readonly hillshadeProjection: "EPSG:3857";
  readonly hillshadeWidth: number;
  readonly hillshadeHeight: number;
  readonly hillshadeBounds: readonly [west: number, south: number, east: number, north: number];
  readonly noDataValue: number;
  readonly units: "m";
  readonly storage: "signed Int16 little-endian";
  readonly sourceNoData: number | null;
  readonly sourcePixelInterpretation: string;
}
export interface TerrainGrid { readonly metadata: TerrainMetadata; readonly samples: Int16Array; }
export type ElevationSampler = (lat: number, lon: number) => number | null;

export function createElevationSampler(metadata: TerrainMetadata, samples: Int16Array): ElevationSampler {
  const { width, height, bounds } = metadata;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2) {
    throw new Error("Terrain dimensions must be integers of at least 2 × 2.");
  }
  if (samples.length !== width * height) throw new Error("Terrain sample count does not match metadata dimensions.");
  if (
    !Number.isFinite(metadata.pixelCenterWest) || !Number.isFinite(metadata.pixelCenterNorth) ||
    !Number.isFinite(metadata.pixelSizeLongitude) || !Number.isFinite(metadata.pixelSizeLatitude) ||
    metadata.pixelSizeLongitude <= 0 || metadata.pixelSizeLatitude <= 0 ||
    bounds.west >= bounds.east || bounds.south >= bounds.north
  ) throw new Error("Terrain metadata contains invalid geographic coordinates.");

  return (lat: number, lon: number): number | null => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (lon < bounds.west || lon > bounds.east || lat < bounds.south || lat > bounds.north) return null;
    const rawX = (lon - metadata.pixelCenterWest) / metadata.pixelSizeLongitude;
    const rawY = (metadata.pixelCenterNorth - lat) / metadata.pixelSizeLatitude;
    if (rawX < -0.5 || rawX > width - 0.5 || rawY < -0.5 || rawY > height - 0.5) return null;
    const x = Math.min(width - 1, Math.max(0, rawX));
    const y = Math.min(height - 1, Math.max(0, rawY));
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const x1 = Math.min(width - 1, x0 + 1), y1 = Math.min(height - 1, y0 + 1);
    const tx = x - x0, ty = y - y0;
    const corners = [
      { value: samples[y0 * width + x0], weight: (1 - tx) * (1 - ty) },
      { value: samples[y0 * width + x1], weight: tx * (1 - ty) },
      { value: samples[y1 * width + x0], weight: (1 - tx) * ty },
      { value: samples[y1 * width + x1], weight: tx * ty },
    ];
    let total = 0;
    for (const corner of corners) {
      if (corner.weight <= 1e-12) continue;
      if (corner.value === metadata.noDataValue) return null;
      total += corner.value * corner.weight;
    }
    return Number.isFinite(total) ? total : null;
  };
}

let activeSampler: ElevationSampler | null = null;
let activeGrid: TerrainGrid | null = null;

export function installTerrainGrid(grid: TerrainGrid): void {
  activeSampler = createElevationSampler(grid.metadata, grid.samples);
  activeGrid = grid;
}
export function elevationAt(lat: number, lon: number): number | null {
  return activeSampler ? activeSampler(lat, lon) : null;
}

/** Central-difference terrain slope in degrees; null at tile or NoData edges. */
export function slopeAt(lat: number, lon: number): number | null {
  if (!activeGrid || !activeSampler || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const { pixelSizeLongitude: dLon, pixelSizeLatitude: dLat } = activeGrid.metadata;
  const west = activeSampler(lat, lon - dLon), east = activeSampler(lat, lon + dLon);
  const north = activeSampler(lat + dLat, lon), south = activeSampler(lat - dLat, lon);
  if (west === null || east === null || north === null || south === null) return null;
  const radians = Math.PI / 180, radius = 6_371_008.8;
  const horizontalMetres = 2 * dLon * radians * radius * Math.max(1e-6, Math.cos(lat * radians));
  const verticalMetres = 2 * dLat * radians * radius;
  const eastGradient = (east - west) / horizontalMetres;
  const northGradient = (north - south) / verticalMetres;
  return Math.atan(Math.hypot(eastGradient, northGradient)) / radians;
}

export async function loadTerrainTile(baseUrl: string): Promise<TerrainGrid> {
  const base = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
  const metadataResponse = await fetch(base + "metadata.json");
  if (!metadataResponse.ok) throw new Error("Terrain metadata request failed: HTTP " + metadataResponse.status);
  const metadata = (await metadataResponse.json()) as TerrainMetadata;
  if (metadata.schemaVersion !== 1 || metadata.storage !== "signed Int16 little-endian") {
    throw new Error("Unsupported terrain asset schema or encoding.");
  }
  const heightResponse = await fetch(base + metadata.heightFile);
  if (!heightResponse.ok) throw new Error("Terrain height request failed: HTTP " + heightResponse.status);
  const buffer = await heightResponse.arrayBuffer();
  const expectedBytes = metadata.width * metadata.height * 2;
  if (buffer.byteLength !== expectedBytes) {
    throw new Error("Terrain height file has " + buffer.byteLength + " bytes; expected " + expectedBytes + ".");
  }
  const view = new DataView(buffer);
  const samples = new Int16Array(metadata.width * metadata.height);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true);
  return { metadata, samples };
}
