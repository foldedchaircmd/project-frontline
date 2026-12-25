import type { FrontlineRenderSnapshot } from "../living/Snapshot";
import {
  BUILDINGS,
  FRONTLINE_PALETTE,
  spriteFrameAt,
  TIER_MARKERS,
  UNITS,
  VEHICLES,
  type Sprite,
} from "./FrontlineSprites";

/** Small Canvas-compatible surface; kept DOM-free so the renderer is testable. */
export interface PixelCanvasContext {
  fillStyle: string;
  fillRect(x: number, y: number, width: number, height: number): void;
}

/**
 * Draw one pixel-grid sprite centred at a map position. Every opaque grid cell
 * becomes a flat rectangle; no smoothing or browser canvas dependency is used.
 */
export function drawPixelSprite(
  context: PixelCanvasContext,
  sprite: Sprite,
  centerX: number,
  centerY: number,
  pixelSize = 1,
  timeMs = 0,
): void {
  if (!Number.isFinite(pixelSize) || pixelSize <= 0) return;
  const frame = spriteFrameAt(sprite, timeMs);
  const height = frame.grid.length;
  const width = frame.grid[0]?.length ?? 0;
  if (width === 0 || height === 0) return;

  const left = Math.round(centerX - (width * pixelSize) / 2);
  const top = Math.round(centerY - (height * pixelSize) / 2);
  const cellSize = Math.max(1, Math.round(pixelSize));

  for (let row = 0; row < height; row++) {
    const cells = frame.grid[row] ?? "";
    for (let column = 0; column < cells.length; column++) {
      const key = cells[column] ?? ".";
      if (key === ".") continue;
      const colour = FRONTLINE_PALETTE[key];
      if (!colour) continue;

      context.fillStyle = colour;
      context.fillRect(
        left + column * cellSize,
        top + row * cellSize,
        cellSize,
        cellSize,
      );
    }
  }
}

function drawSelectionFrame(
  context: PixelCanvasContext,
  centerX: number,
  centerY: number,
  pixelSize: number,
): void {
  const cell = Math.max(1, Math.round(pixelSize));
  const halfWidth = 7 * cell;
  const halfHeight = 9 * cell;
  const left = Math.round(centerX) - halfWidth;
  const top = Math.round(centerY) - halfHeight;
  const width = halfWidth * 2 + cell;
  const height = halfHeight * 2 + cell;

  context.fillStyle = FRONTLINE_PALETTE.select;
  context.fillRect(left, top, width, cell);
  context.fillRect(left, top + height - cell, width, cell);
  context.fillRect(left, top, cell, height);
  context.fillRect(left + width - cell, top, cell, height);
}

function buildingSprite(typeId: string): Sprite | undefined {
  const key = typeId.replace(/-([a-z])/g, (_match, letter: string) =>
    letter.toUpperCase(),
  );
  return BUILDINGS[key];
}

/**
 * Draw the authoritative snapshot in native Benelux tile coordinates.
 * Only buildings present in settlement state are drawn; this function never
 * invents decorative buildings. Unit and convoy positions come from the same
 * simulation snapshot.
 */
function drawOrderRoute(
  context: PixelCanvasContext,
  points: readonly { readonly x: number; readonly y: number }[],
  pixelSize: number,
): void {
  if (points.length < 2) return;
  context.fillStyle = FRONTLINE_PALETTE.select;
  const step = Math.max(2, Math.round(5 * pixelSize));
  const size = Math.max(1, Math.round(1.5 * pixelSize));

  for (let index = 0; index < points.length - 1; index++) {
    const from = points[index];
    const to = points[index + 1];
    if (!from || !to) continue;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    const samples = Math.max(1, Math.ceil(distance / step));

    for (let sample = 0; sample <= samples; sample++) {
      const progress = sample / samples;
      const x = Math.round(from.x + dx * progress - size / 2);
      const y = Math.round(from.y + dy * progress - size / 2);
      context.fillRect(x, y, size, size);
    }
  }
}

export function drawFrontlineSnapshot(
  context: PixelCanvasContext,
  snapshot: FrontlineRenderSnapshot,
  timeMs: number,
  pixelSize = 1,
): void {
  for (const settlement of snapshot.settlements) {
    const tierSprite = TIER_MARKERS[`tier${settlement.tier}`];
    if (tierSprite) {
      drawPixelSprite(
        context,
        tierSprite,
        settlement.x,
        settlement.y - 12 * pixelSize,
        pixelSize,
        timeMs,
      );
    }

    settlement.buildings.forEach((building, index) => {
      const sprite = buildingSprite(building.type);
      if (!sprite) return;
      const column = index % 3;
      const row = Math.floor(index / 3);
      const x = settlement.x + (column - 1) * 13 * pixelSize;
      const y = settlement.y + 7 * pixelSize + row * 12 * pixelSize;
      const scale =
        pixelSize * Math.min(1.5, 1 + Math.max(0, building.level - 1) * 0.1);
      drawPixelSprite(context, sprite, x, y, scale, timeMs);
    });
  }

  for (const regiment of snapshot.regiments) {
    if (regiment.selected && regiment.moving) {
      drawOrderRoute(context, regiment.route ?? [], pixelSize);
    }
    const unit = UNITS[regiment.branch] ?? UNITS.infantry;
    const pose = regiment.moving ? unit.walk : unit.stand;
    drawPixelSprite(context, pose, regiment.x, regiment.y, pixelSize, timeMs);
    if (regiment.selected) {
      drawSelectionFrame(context, regiment.x, regiment.y, pixelSize);
    }
  }

  for (const convoy of snapshot.convoys) {
    const vehicle = VEHICLES[convoy.mode];
    if (!vehicle) continue;
    drawPixelSprite(context, vehicle, convoy.x, convoy.y, pixelSize, timeMs);
  }
}
