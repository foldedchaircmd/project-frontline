export type GeoPosition = readonly [lon: number, lat: number];
export type Ring = readonly GeoPosition[];
export type Polygon = readonly Ring[];
export type MultiPolygon = readonly Polygon[];

export interface ProvinceBounds {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

export interface GeographicProvince {
  readonly id: string;
  readonly name: string;
  readonly country: string;
  readonly countryCode: string;
  readonly isoCode?: string | null;
  readonly type?: string | null;
  readonly geometry: {
    readonly type: "Polygon" | "MultiPolygon";
    readonly coordinates: Polygon | MultiPolygon;
  };
}

export interface ProvinceDataset {
  readonly version: string;
  readonly bounds: ProvinceBounds;
  readonly marginDegrees: number;
  readonly stats: {
    readonly featureCount: number;
    readonly polygonCount: number;
    readonly polygonFeatureCount: number;
    readonly multiPolygonFeatureCount: number;
    readonly ringCount: number;
    readonly holeCount: number;
    readonly coordinateCount: number;
  };
  readonly provenance: {
    readonly dataset: string;
    readonly version: string;
    readonly sourceUrl: string;
    readonly licence: string;
    readonly sha256: string;
  };
  readonly provinces: readonly GeographicProvince[];
}
