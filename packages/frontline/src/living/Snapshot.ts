import { projectBeneluxCoordinate } from "../BeneluxProjection";
import type { RegimentLike } from "./Integration";
import type { LivingWorld } from "./Types";

const NATIVE_MAP_WIDTH = 1604;
const NATIVE_MAP_HEIGHT = 1444;

export interface RenderSettlement {
  readonly id: string;
  readonly nationId: string;
  readonly tier: number;
  readonly specialization: string | null;
  readonly x: number;
  readonly y: number;
  readonly buildings: readonly {
    readonly type: string;
    readonly level: number;
  }[];
  readonly population: number;
  readonly prosperity: number;
  readonly selected: boolean;
}

export interface RenderRegiment {
  readonly id: string;
  readonly nationId: string;
  readonly branch: string;
  readonly x: number;
  readonly y: number;
  readonly moving: boolean;
  readonly selected: boolean;
}

export interface RenderConvoy {
  readonly id: string;
  readonly mode: "truck" | "train";
  readonly nationId: string;
  readonly x: number;
  readonly y: number;
  readonly progress: number;
  readonly moving: boolean;
}

export interface FrontlineRenderSnapshot {
  readonly mapWidth: number;
  readonly mapHeight: number;
  readonly settlements: readonly RenderSettlement[];
  readonly regiments: readonly RenderRegiment[];
  readonly convoys: readonly RenderConvoy[];
}

/**
 * Build the renderer snapshot from authoritative simulation state. Positions
 * are projected Benelux tile coordinates at native map resolution; the
 * renderer scales them to the actual canvas.
 */
export function buildRenderSnapshot(
  world: LivingWorld,
  regiments: readonly RegimentLike[],
  selectedRegimentId: string | null = null,
  selectedSettlementId: string | null = null,
): FrontlineRenderSnapshot {
  const settlements: RenderSettlement[] = world.settlements.map(
    (settlement) => {
      const point = projectBeneluxCoordinate(
        settlement.longitude,
        settlement.latitude,
        NATIVE_MAP_WIDTH,
        NATIVE_MAP_HEIGHT,
      );
      return {
        id: settlement.id,
        nationId: settlement.nationId,
        tier: settlement.tier,
        specialization: settlement.specialization,
        x: point.x,
        y: point.y,
        buildings: settlement.buildings.map((building) => ({
          type: building.typeId,
          level: building.level,
        })),
        population: settlement.population,
        prosperity: settlement.prosperity,
        selected: settlement.id === selectedSettlementId,
      };
    },
  );

  const renderRegiments: RenderRegiment[] = regiments.map((regiment) => {
    const point = projectBeneluxCoordinate(
      provinceLongitude(world, regiment.currentProvinceId),
      provinceLatitude(world, regiment.currentProvinceId),
      NATIVE_MAP_WIDTH,
      NATIVE_MAP_HEIGHT,
    );
    return {
      id: regiment.id,
      nationId: regiment.nationId,
      branch: regiment.branch,
      x: point.x,
      y: point.y,
      moving: regiment.order.type === "move",
      selected: regiment.id === selectedRegimentId,
    };
  });

  const convoys: RenderConvoy[] = world.shipments
    .filter((shipment) => !shipment.delivered)
    .map((shipment) => {
      const from = world.settlements.find(
        (s) => s.id === shipment.fromSettlementId,
      );
      const to = world.settlements.find(
        (s) => s.id === shipment.toSettlementId,
      );
      const fromPoint = from
        ? projectBeneluxCoordinate(
            from.longitude,
            from.latitude,
            NATIVE_MAP_WIDTH,
            NATIVE_MAP_HEIGHT,
          )
        : { x: 0, y: 0 };
      const toPoint = to
        ? projectBeneluxCoordinate(
            to.longitude,
            to.latitude,
            NATIVE_MAP_WIDTH,
            NATIVE_MAP_HEIGHT,
          )
        : { x: 0, y: 0 };
      const progress = shipment.progress;
      return {
        id: shipment.id,
        mode: shipment.mode,
        nationId: shipment.nationId,
        x: fromPoint.x + (toPoint.x - fromPoint.x) * progress,
        y: fromPoint.y + (toPoint.y - fromPoint.y) * progress,
        progress,
        moving: !shipment.disrupted,
      };
    });

  return {
    mapWidth: NATIVE_MAP_WIDTH,
    mapHeight: NATIVE_MAP_HEIGHT,
    settlements,
    regiments: renderRegiments,
    convoys,
  };
}

function provinceLongitude(world: LivingWorld, provinceId: string): number {
  const settlement = world.settlements.find((s) => s.provinceId === provinceId);
  return settlement?.longitude ?? 4.35;
}

function provinceLatitude(world: LivingWorld, provinceId: string): number {
  const settlement = world.settlements.find((s) => s.provinceId === provinceId);
  return settlement?.latitude ?? 50.85;
}
