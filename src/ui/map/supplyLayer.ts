import type { SupplyState, SupplyShipment } from "../../sim/supply";
import type { SupplyCommodityShipment } from "../../sim/supplyClasses";
import { pointAlong, type MarchRoutes } from "./infantryLayer";
import type { TestMapPosition } from "../../data/testMapPositions";
import { project, type Camera, type Size } from "./camera";

export interface SupplyScreenPoint {
  readonly x: number;
  readonly y: number;
}

function screenPoint(
  position: TestMapPosition,
  camera: Camera,
  size: Size,
): SupplyScreenPoint {
  const [worldX, worldY] = project(position.longitude, position.latitude);
  const originX = size.width / 2 - camera.x * camera.scale;
  const originY = size.height / 2 - camera.y * camera.scale;
  return {
    x: worldX * camera.scale + originX,
    y: worldY * camera.scale + originY,
  };
}

export function getSupplyShipmentMapPosition(
  shipment: SupplyShipment | SupplyCommodityShipment,
  supply: SupplyState,
  positions: Readonly<Record<string, TestMapPosition>>,
  partialTick = 0,
  routes?: MarchRoutes,
): TestMapPosition | undefined {
  if (!Number.isFinite(partialTick) || partialTick < 0 || partialTick >= 1) {
    throw new RangeError("Partial tick must be from 0 (inclusive) to 1 (exclusive).");
  }
  const nodes = new Map(supply.nodes.map((node) => [node.id, node]));
  const edges = new Map(supply.edges.map((edge) => [edge.id, edge]));
  let elapsed = Math.max(0, shipment.totalTravelTicks - shipment.remainingTravelTicks + partialTick);

  for (let index = 0; index < shipment.routeEdgeIds.length; index += 1) {
    const edge = edges.get(shipment.routeEdgeIds[index]!);
    const fromNode = nodes.get(shipment.routeNodeIds[index]!);
    const toNode = nodes.get(shipment.routeNodeIds[index + 1]!);
    const from = fromNode ? positions[fromNode.provinceId] : undefined;
    const to = toNode ? positions[toNode.provinceId] : undefined;
    if (!edge || !from || !to) return undefined;
    if (elapsed <= edge.travelTicks) {
      const progress = Math.max(0, Math.min(1, elapsed / edge.travelTicks));
      return pointAlong(routes?.[`${fromNode!.provinceId}>${toNode!.provinceId}`]
        ?? [[from.longitude, from.latitude], [to.longitude, to.latitude]], progress);
    }
    elapsed -= edge.travelTicks;
  }

  const lastNode = nodes.get(shipment.routeNodeIds[shipment.routeNodeIds.length - 1] ?? "");
  return lastNode ? positions[lastNode.provinceId] : undefined;
}

/** Draws the synthetic road/rail network and small in-transit supply markers. */
export function drawSupplyNetwork(
  ctx: CanvasRenderingContext2D,
  supply: SupplyState,
  positions: Readonly<Record<string, TestMapPosition>>,
  camera: Camera,
  size: Size,
  ratio: number,
  partialTick: number,
  commodityShipments: readonly SupplyCommodityShipment[] = [],
  routes?: MarchRoutes,
): void {
  const nodes = new Map(supply.nodes.map((node) => [node.id, node]));
  ctx.save();
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  for (const edge of supply.edges) {
    const fromNode = nodes.get(edge.fromNodeId);
    const toNode = nodes.get(edge.toNodeId);
    const from = fromNode ? positions[fromNode.provinceId] : undefined;
    const to = toNode ? positions[toNode.provinceId] : undefined;
    if (!from || !to) continue;
    const start = screenPoint(from, camera, size);
    const end = screenPoint(to, camera, size);
    const disrupted = edge.damagePercent > 0 || edge.interdictionPercent > 0;
    const secured = (edge.securityPercent ?? 0) > 0;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    for (const [longitude, latitude] of routes?.[`${fromNode!.provinceId}>${toNode!.provinceId}`]?.slice(1, -1) ?? []) {
      const via = screenPoint({ longitude, latitude }, camera, size);
      ctx.lineTo(via.x, via.y);
    }
    ctx.lineTo(end.x, end.y);
    ctx.strokeStyle = disrupted
      ? secured ? "rgba(130,100,47,0.82)" : "rgba(133,62,43,0.62)"
      : secured ? "rgba(70,101,64,0.82)" : "rgba(67,78,67,0.48)";
    ctx.lineWidth = edge.mode === "rail" ? 1.5 : 1;
    ctx.globalAlpha = edge.mode === "rail" ? 0.72 : 0.55;
    ctx.setLineDash(edge.mode === "rail" ? [6, 3] : [2, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  for (const shipment of supply.shipments) {
    const position = getSupplyShipmentMapPosition(shipment, supply, positions, partialTick, routes);
    if (!position) continue;
    const point = screenPoint(position, camera, size);
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    ctx.fillStyle = "#76502d";
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.fillStyle = "#ead7a8";
    ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.strokeStyle = shipment.factionId === "east" ? "#526a79" : "#8a4b3d";
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 4.5, y - 4.5, 9, 9);
  }

  const commodityColors = {
    food: "#536b46",
    ammunition: "#8a3e31",
    fuel: "#506c7a",
  } as const;
  for (const shipment of commodityShipments) {
    const position = getSupplyShipmentMapPosition(shipment, supply, positions, partialTick, routes);
    if (!position) continue;
    const point = screenPoint(position, camera, size);
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    ctx.fillStyle = commodityColors[shipment.commodity];
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.strokeStyle = shipment.factionId === "east" ? "#526a79" : "#8a4b3d";
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3.5, y - 3.5, 7, 7);
  }

  ctx.restore();
}
