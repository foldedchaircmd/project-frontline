export type ProvincePosition = readonly [
  longitude: number,
  latitude: number,
];
export type ProvinceRing = readonly ProvincePosition[];
export type ProvincePolygon = readonly ProvinceRing[];

export type ProvinceGeometry =
  | {
      readonly type: "Polygon";
      readonly coordinates: ProvincePolygon;
    }
  | {
      readonly type: "MultiPolygon";
      readonly coordinates: readonly ProvincePolygon[];
    };

export interface ProvinceSource {
  readonly id: string;
  readonly name: string;
  readonly country: string;
  readonly countryCode: string;
  readonly isoCode?: string | null;
  readonly type?: string | null;
  readonly geometry: ProvinceGeometry;
}

export interface ProvinceDefinition extends ProvinceSource {
  /** The country that legally holds sovereignty in the scenario. */
  readonly sovereignId: string;
  /**
   * Current regional military/political controller, independent of sovereignty.
   */
  readonly neighbourIds: readonly string[];
}

export interface NationDefinition {
  readonly id: string;
  readonly name: string;
  readonly countryCode: string;
}

export interface ProvinceDataProvenance {
  readonly dataset: string;
  readonly version: string;
  readonly sourceUrl: string;
  readonly licence: string;
  readonly sha256: string;
}

export interface FrontlineScenario {
  readonly id: string;
  readonly name: string;
  readonly geographyVersion: string;
  readonly geographyProvenance: ProvinceDataProvenance;
  readonly nations: readonly NationDefinition[];
  readonly provinces: readonly ProvinceDefinition[];
}

export interface ProvinceDataset {
  readonly version: string;
  readonly bounds: {
    readonly west: number;
    readonly south: number;
    readonly east: number;
    readonly north: number;
  };
  readonly stats: {
    readonly featureCount: number;
    readonly polygonCount: number;
    readonly polygonFeatureCount: number;
    readonly multiPolygonFeatureCount: number;
    readonly ringCount: number;
    readonly holeCount: number;
    readonly coordinateCount: number;
  };
  readonly provenance: ProvinceDataProvenance;
  readonly provinces: readonly ProvinceSource[];
}
