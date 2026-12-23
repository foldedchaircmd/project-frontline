import { beforeEach, describe, expect, it } from "vitest";
import {
  createElevationSampler,
  elevationAt,
  installTerrainGrid,
  slopeAt,
  type TerrainMetadata,
} from "../src/geo/terrain";

const metadata: TerrainMetadata = {
  schemaVersion: 1,
  source: "Copernicus DEM GLO-90",
  product: "synthetic-test-grid",
  sourceUrl: "https://example.invalid/source.tif",
  licenceUrl: "https://example.invalid/licence",
  attribution: "Synthetic test data.",
  modelType: "Digital Surface Model",
  verticalDatum: "EGM2008",
  crs: "EPSG:4326",
  width: 3,
  height: 3,
  bounds: { west: -0.5, south: -0.5, east: 2.5, north: 2.5 },
  pixelCenterWest: 0,
  pixelCenterNorth: 2,
  pixelSizeLongitude: 1,
  pixelSizeLatitude: 1,
  heightFile: "height.int16le",
  hillshadeFile: "hillshade.png",
  hillshadeProjection: "EPSG:3857",
  hillshadeWidth: 3,
  hillshadeHeight: 3,
  hillshadeBounds: [0, 0, 2, 2],
  noDataValue: -32768,
  units: "m",
  storage: "signed Int16 little-endian",
  sourceNoData: null,
  sourcePixelInterpretation: "Point",
};

describe("terrain elevation grid", () => {
  beforeEach(() => installTerrainGrid({ metadata, samples: new Int16Array(9).fill(0) }));

  it("returns known pixel-centre elevations", () => {
    const sampler = createElevationSampler(metadata, new Int16Array([10, 20, 30, 40, 50, 60, 70, 80, 90]));
    expect(sampler(2, 0)).toBe(10);
    expect(sampler(1, 1)).toBe(50);
    expect(sampler(0, 2)).toBe(90);
  });

  it("bilinearly interpolates a synthetic planar ramp", () => {
    const sampler = createElevationSampler(metadata, new Int16Array([0, 10, 20, 10, 20, 30, 20, 30, 40]));
    expect(sampler(1.5, 0.5)).toBeCloseTo(10);
    expect(sampler(1, 1)).toBe(20);
    expect(sampler(0.5, 1.5)).toBeCloseTo(30);
  });

  it("keeps north-to-south row orientation", () => {
    const sampler = createElevationSampler(metadata, new Int16Array([100, 100, 100, 50, 50, 50, 0, 0, 0]));
    expect(sampler(2, 1)).toBe(100);
    expect(sampler(0, 1)).toBe(0);
  });

  it("clamps the half-cell tile fringe to the nearest pixel centre", () => {
    const sampler = createElevationSampler(metadata, new Int16Array([11, 22, 33, 44, 55, 66, 77, 88, 99]));
    expect(sampler(2, -0.49)).toBe(11);
    expect(sampler(2.49, 0)).toBe(11);
    expect(sampler(2.49, -0.49)).toBe(11);
  });

  it("returns null outside coverage and for invalid coordinates", () => {
    const sampler = createElevationSampler(metadata, new Int16Array(9).fill(1));
    expect(sampler(2.51, 1)).toBeNull();
    expect(sampler(1, -0.51)).toBeNull();
    expect(sampler(Number.NaN, 1)).toBeNull();
    expect(sampler(1, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("returns null if an interpolation needs a NoData sample", () => {
    const sampler = createElevationSampler(metadata, new Int16Array([0, 10, 20, 10, -32768, 30, 20, 30, 40]));
    expect(sampler(1.5, 0.5)).toBeNull();
    expect(sampler(2, 0)).toBe(0);
  });

  it("exposes the installed grid through elevationAt", () => {
    expect(elevationAt(1, 1)).toBe(0);
    installTerrainGrid({ metadata, samples: new Int16Array([1, 2, 3, 4, 5, 6, 7, 8, 9]) });
    expect(elevationAt(1, 1)).toBe(5);
  });

  it("estimates slope from a planar ramp using physical ground distances", () => {
    const slopeMetadata: TerrainMetadata = {
      ...metadata,
      bounds: { west: -0.0005, south: 1.9975, east: 0.0025, north: 2.0005 },
      pixelSizeLongitude: 0.001,
      pixelSizeLatitude: 0.001,
    };
    installTerrainGrid({
      metadata: slopeMetadata,
      samples: new Int16Array([0, 10, 20, 10, 20, 30, 20, 30, 40]),
    });
    const slope = slopeAt(1.999, 0.001);
    expect(slope).not.toBeNull();
    expect(slope!).toBeGreaterThan(7);
    expect(slope!).toBeLessThan(8);
  });

  it("returns null when a central slope sample falls outside coverage", () => {
    expect(slopeAt(1, -0.5)).toBeNull();
  });

  it("rejects metadata/sample dimension mismatches", () => {
    expect(() => createElevationSampler(metadata, new Int16Array(8))).toThrow(/sample count/i);
  });
});
