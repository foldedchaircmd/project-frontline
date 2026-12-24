import type { InfantryFormation } from "../../sim/formation";
import { TICKS_PER_PROVINCE_ADVANCE } from "../../sim/formation";
import { project, type Camera, type Size } from "./camera";
import type { TestMapPosition } from "../../data/testMapPositions";

export function pointAlong(path: readonly (readonly [number, number])[], progress: number): TestMapPosition {
  const lengths = path.slice(1).map((to, i) => Math.hypot(to[0] - path[i]![0], to[1] - path[i]![1]));
  let remaining = progress * lengths.reduce((sum, length) => sum + length, 0);
  let leg = 0;
  while (leg < lengths.length - 1 && remaining > lengths[leg]!) remaining -= lengths[leg++]!;
  const t = lengths[leg] ? remaining / lengths[leg]! : 0;
  const [from, to] = [path[leg]!, path[leg + 1]!];
  return { longitude: from[0] + (to[0] - from[0]) * t, latitude: from[1] + (to[1] - from[1]) * t };
}

export type MarchRoutes = Readonly<Record<string, readonly (readonly [number, number])[]>>;

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

const FACTION_COLOURS: Readonly<Record<string, string>> = {
  west: "#8a4b3d",
  east: "#526a79",
};

const SOLDIER_FRAMES = [
  [".HH.", "HHHH", ".SS.", ".BBB", "RBBB", "L..L"],
  [".HH.", "HHHH", ".SS.", ".BBB", "RBBB", ".LL."],
] as const;

type SoldierPixel = "H" | "S" | "B" | "R" | "L" | ".";

function soldierColour(pixel: SoldierPixel, factionColour: string): string | null {
  switch (pixel) {
    case "H": return "#30352d";
    case "S": return "#d2ad84";
    case "B": return factionColour;
    case "R": return "#252923";
    case "L": return "#30352d";
    default: return null;
  }
}

/**
 * Returns the geographic position used by the renderer. Partial simulation
 * time is included so a formation moves smoothly between fixed world steps.
 */
export function getFormationMapPosition(
  formation: InfantryFormation,
  positions: Readonly<Record<string, TestMapPosition>>,
  partialTick = 0,
  routes?: MarchRoutes,
): TestMapPosition | undefined {
  if (!Number.isFinite(partialTick) || partialTick < 0 || partialTick >= 1) {
    throw new RangeError("Partial tick must be in the range 0 (inclusive) to 1 (exclusive).");
  }

  const origin = positions[formation.provinceId];
  if (!origin || formation.order.type === "hold" || formation.order.type === "attack") return origin;

  const destinationProvinceId = formation.order.type === "advance"
    ? formation.order.destinationProvinceId
    : formation.order.provincePathIds[formation.order.currentPathIndex + 1];
  const destination = destinationProvinceId ? positions[destinationProvinceId] : undefined;
  if (!destination) return origin;

  const progress = Math.min(
    1,
    (formation.movementProgressTicks + partialTick) / TICKS_PER_PROVINCE_ADVANCE,
  );

  const path = routes?.[`${formation.provinceId}>${destinationProvinceId}`] ?? [
    [origin.longitude, origin.latitude] as const, [destination.longitude, destination.latitude] as const,
  ];
  return pointAlong(path, progress);
}

export function getFormationScreenPosition(
  formation: InfantryFormation,
  positions: Readonly<Record<string, TestMapPosition>>,
  camera: Camera,
  size: Size,
  partialTick = 0,
  routes?: MarchRoutes,
): ScreenPoint | undefined {
  const position = getFormationMapPosition(formation, positions, partialTick, routes);
  if (!position) return undefined;

  const [worldX, worldY] = project(position.longitude, position.latitude);
  const originX = size.width / 2 - camera.x * camera.scale;
  const originY = size.height / 2 - camera.y * camera.scale;

  return {
    x: worldX * camera.scale + originX + (formation.unitType === "artillery" ? 44 : 0),
    y: worldY * camera.scale + originY,
  };
}

function drawSoldier(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  factionColour: string,
  frame: number,
): void {
  const rows = SOLDIER_FRAMES[frame];
  const pixelSize = 2;

  rows.forEach((row, y) => {
    [...row].forEach((value, x) => {
      const colour = soldierColour(value as SoldierPixel, factionColour);
      if (!colour) return;
      ctx.fillStyle = colour;
      ctx.fillRect(
        Math.round(left + x * pixelSize),
        Math.round(top + y * pixelSize),
        pixelSize,
        pixelSize,
      );
    });
  });
}

function drawArtilleryGun(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  factionColour: string,
): void {
  // Compact native-pixel field gun silhouette, designed at the infantry marker's scale.
  ctx.fillStyle = "#30352d";
  ctx.fillRect(x - 9, y + 2, 14, 3);
  ctx.fillRect(x - 6, y - 1, 7, 4);
  ctx.fillRect(x - 1, y - 4, 12, 2);
  ctx.fillRect(x + 8, y - 5, 4, 2);
  ctx.fillStyle = factionColour;
  ctx.fillRect(x - 4, y - 2, 4, 3);
  ctx.fillStyle = "#30352d";
  ctx.fillRect(x - 7, y + 5, 3, 3);
  ctx.fillRect(x + 3, y + 5, 3, 3);
}

function drawSandbags(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  // Three small, chunky bags: a readable defensive cue, not an entrenchment stat.
  ctx.fillStyle = "#bca77b";
  ctx.fillRect(x - 9, y + 2, 5, 3);
  ctx.fillRect(x - 2, y + 3, 5, 3);
  ctx.fillRect(x + 5, y + 2, 5, 3);
  ctx.fillStyle = "#806f50";
  ctx.fillRect(x - 9, y + 2, 5, 1);
  ctx.fillRect(x - 2, y + 3, 5, 1);
  ctx.fillRect(x + 5, y + 2, 5, 1);
}

function drawFormation(
  ctx: CanvasRenderingContext2D,
  formation: InfantryFormation,
  point: ScreenPoint,
  selected: boolean,
  animationFrame: number,
): void {
  const x = Math.round(point.x);
  const y = Math.round(point.y);
  const factionColour = FACTION_COLOURS[formation.factionId] ?? "#59605a";

  if (selected) {
    ctx.strokeStyle = factionColour;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 18, y - 13, 36, 27);
  }

  if (formation.unitType === "artillery") {
    drawArtilleryGun(ctx, x, y, factionColour);
  } else {
    if (formation.order.type === "hold") drawSandbags(ctx, x, y + 5);
    const frame = formation.order.type === "hold" ? 0 : animationFrame;
    drawSoldier(ctx, x - 10, y - 7, factionColour, frame);
    drawSoldier(ctx, x - 2, y - 8, factionColour, frame);
    drawSoldier(ctx, x + 6, y - 7, factionColour, frame);
  }

  const label = `${formation.unitType === "artillery" ? "ART" : "INF"} ${formation.personnel.toLocaleString("en-US")}`;
  ctx.font = '10px "Old Standard TT", Georgia, serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const width = Math.ceil(ctx.measureText(label).width) + 6;
  ctx.fillStyle = "rgba(228,214,176,0.94)";
  ctx.fillRect(x - width / 2, y + 13, width, 12);
  ctx.fillStyle = "#30291f";
  ctx.fillText(label, x, y + 14);
}

/** Draws small pixel formations in screen space over the geographical map. */
export function drawInfantryFormations(
  ctx: CanvasRenderingContext2D,
  formations: readonly InfantryFormation[],
  positions: Readonly<Record<string, TestMapPosition>>,
  camera: Camera,
  size: Size,
  ratio: number,
  selectedFormationId: string | null,
  partialTick: number,
  simulationTimeTicks: number,
  routes?: MarchRoutes,
): void {
  ctx.save();
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.imageSmoothingEnabled = false;

  const animationFrame = Math.floor(simulationTimeTicks * 2) % 2;
  for (const formation of formations) {
    const point = getFormationScreenPosition(
      formation, positions, camera, size, partialTick, routes,
    );
    if (!point) continue;

    if (formation.order.type !== "hold") {
      const origin = positions[formation.provinceId];
      const destinationProvinceId = formation.order.type === "advance"
        ? formation.order.destinationProvinceId
        : formation.order.type === "retreat"
          ? formation.order.provincePathIds[formation.order.currentPathIndex + 1]
          : formation.order.targetProvinceId;
      const destination = destinationProvinceId ? positions[destinationProvinceId] : undefined;
      if (origin && destination) {
        const [fromX, fromY] = project(origin.longitude, origin.latitude);
        const [toX, toY] = project(destination.longitude, destination.latitude);
        const originX = size.width / 2 - camera.x * camera.scale;
        const originY = size.height / 2 - camera.y * camera.scale;
        ctx.beginPath();
        ctx.moveTo(fromX * camera.scale + originX, fromY * camera.scale + originY);
        for (const [lon, lat] of routes?.[`${formation.provinceId}>${destinationProvinceId}`]?.slice(1, -1) ?? []) {
          const [x, y] = project(lon, lat);
          ctx.lineTo(x * camera.scale + originX, y * camera.scale + originY);
        }
        ctx.lineTo(toX * camera.scale + originX, toY * camera.scale + originY);
        ctx.strokeStyle = formation.order.type === "retreat"
          ? "#806c50"
          : formation.order.type === "attack"
            ? "#9b392c"
            : FACTION_COLOURS[formation.factionId] ?? "#59605a";
        ctx.globalAlpha = formation.order.type === "retreat" || formation.order.type === "attack" ? 0.68 : 0.38;
        ctx.lineWidth = 1;
        ctx.setLineDash(formation.order.type === "retreat"
          ? [2, 3]
          : formation.order.type === "attack" ? [5, 2, 1, 2] : [3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }

    drawFormation(
      ctx,
      formation,
      point,
      formation.id === selectedFormationId,
      animationFrame,
    );
  }

  ctx.restore();
}

/** Returns the closest formation marker within the mouse/touch hit radius. */
export function hitTestInfantryFormation(
  x: number,
  y: number,
  formations: readonly InfantryFormation[],
  positions: Readonly<Record<string, TestMapPosition>>,
  camera: Camera,
  size: Size,
  partialTick = 0,
  radius = 20,
  routes?: MarchRoutes,
): string | undefined {
  let closestId: string | undefined;
  let closestDistance = radius;

  for (const formation of formations) {
    const point = getFormationScreenPosition(
      formation, positions, camera, size, partialTick, routes,
    );
    if (!point) continue;
    const distance = Math.hypot(point.x - x, point.y - y);
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance <= closestDistance) {
      closestDistance = distance;
      closestId = formation.id;
    }
  }

  return closestId;
}
