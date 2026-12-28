import type { OperationPlan, OperationPlanKind } from "../../sim/operationPlan";
import { canAppendOperationProvince } from "../../sim/operationPlan";
import type { Theatre } from "../../sim/province";
import type { TestMapPosition } from "../../data/testMapPositions";
import { project, type Camera, type Size } from "./camera";

const FACTION_COLOURS: Readonly<Record<string, string>> = {
  west: "#8a4b3d",
  east: "#526a79",
};

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export function provinceScreenPoint(
  provinceId: string,
  positions: Readonly<Record<string, TestMapPosition>>,
  camera: Camera,
  size: Size,
): ScreenPoint | undefined {
  const position = positions[provinceId];
  if (!position) return undefined;
  const [worldX, worldY] = project(position.longitude, position.latitude);
  const originX = size.width / 2 - camera.x * camera.scale;
  const originY = size.height / 2 - camera.y * camera.scale;
  return {
    x: worldX * camera.scale + originX,
    y: worldY * camera.scale + originY,
  };
}

/** Snaps a drag to the closest legal adjacent province anchor. */
export function findNearestAppendableProvince(
  x: number,
  y: number,
  theatre: Theatre,
  positions: Readonly<Record<string, TestMapPosition>>,
  camera: Camera,
  size: Size,
  factionId: string,
  kind: OperationPlanKind,
  path: readonly string[],
  radius = 26,
): string | undefined {
  if (path.length === 0) return undefined;
  let closestId: string | undefined;
  let closestDistance = radius;

  for (const province of theatre.provinces) {
    if (!canAppendOperationProvince(theatre, factionId, kind, path, province.id)) continue;
    const point = provinceScreenPoint(province.id, positions, camera, size);
    if (!point) continue;
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance <= closestDistance) {
      closestDistance = distance;
      closestId = province.id;
    }
  }

  return closestId;
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: ScreenPoint,
  to: ScreenPoint,
  colour: string,
): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const length = 10;
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - Math.cos(angle - Math.PI / 6) * length,
    to.y - Math.sin(angle - Math.PI / 6) * length,
  );
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - Math.cos(angle + Math.PI / 6) * length,
    to.y - Math.sin(angle + Math.PI / 6) * length,
  );
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawProvincePath(
  ctx: CanvasRenderingContext2D,
  pathIds: readonly string[],
  kind: OperationPlanKind,
  factionId: string,
  positions: Readonly<Record<string, TestMapPosition>>,
  camera: Camera,
  size: Size,
  ratio: number,
  preview: boolean,
): void {
  const points = pathIds
    .map((id) => provinceScreenPoint(id, positions, camera, size))
    .filter((point): point is ScreenPoint => point !== undefined);
  if (points.length < 2) return;

  const colour = FACTION_COLOURS[factionId] ?? "#4c514b";
  ctx.save();
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = colour;
  ctx.globalAlpha = preview ? 0.78 : 0.92;
  ctx.lineWidth = preview ? 2 : 2.6;
  ctx.setLineDash(kind === "offensive-axis" ? [7, 5] : kind === "fallback-line" ? [3, 4] : []);
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  for (let index = 0; index < points.length; index += 1) {
    const point = points[index]!;
    ctx.fillStyle = preview ? "#e4d6b0" : colour;
    ctx.fillRect(Math.round(point.x - 3), Math.round(point.y - 3), 6, 6);
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(Math.round(point.x - 3), Math.round(point.y - 3), 6, 6);
  }

  if (kind === "offensive-axis") {
    drawArrowHead(ctx, points[points.length - 2]!, points[points.length - 1]!, colour);
  } else {
    const end = points[points.length - 1]!;
    ctx.fillStyle = colour;
    if (kind === "fallback-line") {
      ctx.fillRect(Math.round(end.x - 5), Math.round(end.y - 5), 10, 10);
      ctx.fillStyle = "#e4d6b0";
      ctx.fillRect(Math.round(end.x - 2), Math.round(end.y - 2), 4, 4);
    } else {
      ctx.fillRect(Math.round(end.x - 5), Math.round(end.y - 5), 10, 10);
    }
  }
  ctx.restore();
}

export function drawOperationPlans(
  ctx: CanvasRenderingContext2D,
  plans: readonly OperationPlan[],
  positions: Readonly<Record<string, TestMapPosition>>,
  camera: Camera,
  size: Size,
  ratio: number,
  previewPath: readonly string[] | null,
  previewKind: OperationPlanKind | null,
  previewFactionId: string | null,
): void {
  for (const plan of plans) {
    if (plan.kind === "fallback-line") {
      for (const link of plan.withdrawalLinks) {
        drawProvincePath(
          ctx, link.provincePathIds, "fallback-line", plan.factionId,
          positions, camera, size, ratio, false,
        );
      }
    }
    drawProvincePath(
      ctx, plan.provincePathIds, plan.kind, plan.factionId,
      positions, camera, size, ratio, false,
    );
  }

  if (previewPath && previewKind && previewFactionId) {
    drawProvincePath(
      ctx, previewPath, previewKind, previewFactionId,
      positions, camera, size, ratio, true,
    );
  }
}
