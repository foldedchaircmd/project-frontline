export interface GeoPosition {
  readonly lon: number;
  readonly lat: number;
}

export type Ring = readonly (readonly [number, number])[];
export type Polygon = readonly Ring[];
export type MultiPolygon = readonly Polygon[];

export interface GeographicProvince {
  readonly id: string;
  readonly name: string;
  readonly country: string;
  readonly countryCode: string;
  readonly isoCode?: string;
  readonly type?: string;
  readonly geometry: {
    readonly type: "Polygon" | "MultiPolygon";
    readonly coordinates: Polygon | MultiPolygon;
  };
}

export interface ProvinceDataset {
  readonly version: string;
  readonly provenance: {
    readonly dataset: string;
    readonly version: string;
    readonly licence: string;
    readonly sha256: string;
  };
  readonly provinces: readonly GeographicProvince[];
}
