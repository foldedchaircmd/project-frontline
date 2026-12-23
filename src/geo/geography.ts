// Physical geography only. Ownership, provinces and settlements belong to the
// political layer (src/sim, src/data) and must never be stored here.
export type LonLat = readonly [lon: number, lat: number];
export type Ring = readonly LonLat[];
export type Polygon = readonly Ring[];

export interface Bounds {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

export interface Lake {
  readonly name: string | null;
  readonly minZoom: number;
  readonly rings: Polygon;
}

export interface River {
  readonly name: string | null;
  readonly minZoom: number;
  readonly points: Ring;
}

export interface RangeLabel {
  readonly name: string;
  readonly lon: number;
  readonly lat: number;
  readonly tilt: number;
  readonly minZoom: number;
}

export interface Peak {
  readonly name: string;
  readonly elevation: number;
  readonly lon: number;
  readonly lat: number;
}

export interface Geography {
  readonly id: string;
  readonly bounds: Bounds;
  readonly provenance: {
    readonly dataset: string;
    readonly version: string;
    readonly licence: string;
    readonly sha256: Readonly<Record<string, string>>;
  };
  readonly land: readonly Polygon[];
  readonly islands: readonly Polygon[];
  readonly lakes: readonly Lake[];
  readonly rivers: readonly River[];
  readonly ranges: readonly RangeLabel[];
  readonly peaks: readonly Peak[];
}
