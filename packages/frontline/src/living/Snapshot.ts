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
  readonly route?: readonly { readonly x: number; readonly y: number }[];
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

  const nodeByProvince = new Map(
    world.network.nodes.map((node) => [node.provinceId, node]),
  );
  const renderRegiments: RenderRegiment[] = regiments.map((regiment) => {
    const node = nodeByProvince.get(regiment.currentProvinceId);
    const settlement = world.settlements.find(
      (item) => item.provinceId === regiment.currentProvinceId,
    );
    const fallback = settlement
      ? projectBeneluxCoordinate(
          settlement.longitude,
          settlement.latitude,
          NATIVE_MAP_WIDTH,
          NATIVE_MAP_HEIGHT,
        )
      : { x: 0, y: 0 };
    const point = node ?? fallback;
    return {
      id: regiment.id,
      nationId: regiment.nationId,
      branch: regiment.branch,
      x: point.x,
      y: point.y,
      moving: regiment.order.type === "move",
      selected: regiment.id === selectedRegimentId,
      route:
        regiment.order.type === "move"
          ? (regiment.order.route ?? [])
              .map((provinceId) => {
                const routeNode = nodeByProvince.get(provinceId);
                return routeNode
                  ? { x: routeNode.x, y: routeNode.y }
                  : undefined;
              })
              .filter(
                (point): point is { x: number; y: number } =>
                  point !== undefined,
              )
          : [],
    };
  });

  const convoys: RenderConvoy[] = world.shipments
    .filter((shipment) => !shipment.delivered)
    .map((shipment) => {
      const routeIndex = Math.min(
        Math.max(0, shipment.routeIndex),
        Math.max(0, shipment.route.length - 2),
      );
      const fromNode = nodeByProvince.get(shipment.route[routeIndex] ?? "");
      const toNode = nodeByProvince.get(shipment.route[routeIndex + 1] ?? "");
      const from = world.settlements.find(
        (settlement) => settlement.id === shipment.fromSettlementId,
      );
      const to = world.settlements.find(
        (settlement) => settlement.id === shipment.toSettlementId,
      );
      const fromPoint =
        fromNode ??
        (from
          ? projectBeneluxCoordinate(
              from.longitude,
              from.latitude,
              NATIVE_MAP_WIDTH,
              NATIVE_MAP_HEIGHT,
            )
          : { x: 0, y: 0 });
      const toPoint =
        toNode ??
        (to
          ? projectBeneluxCoordinate(
              to.longitude,
              to.latitude,
              NATIVE_MAP_WIDTH,
              NATIVE_MAP_HEIGHT,
            )
          : fromPoint);
      const legProgress = Math.min(1, Math.max(0, shipment.progress));
      return {
        id: shipment.id,
        mode: shipment.mode,
        nationId: shipment.nationId,
        x: fromPoint.x + (toPoint.x - fromPoint.x) * legProgress,
        y: fromPoint.y + (toPoint.y - fromPoint.y) * legProgress,
        progress: shipment.totalProgress,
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
