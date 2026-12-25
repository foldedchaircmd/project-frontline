import type { FrontlineRenderSnapshot } from "@frontline/core/living/Snapshot";
import {
  drawFrontlineSnapshot,
  drawPixelSprite,
  type PixelCanvasContext,
} from "@frontline/core/sprites/FrontlineSpriteRenderer";
import {
  BUILDINGS,
  FRONTLINE_PALETTE,
  UNITS,
  VEHICLES,
} from "@frontline/core/sprites/FrontlineSprites";
import { describe, expect, it } from "vitest";

class RecordingContext implements PixelCanvasContext {
  fillStyle = "";
  readonly pixels: {
    readonly colour: string;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }[] = [];

  fillRect(x: number, y: number, width: number, height: number): void {
    this.pixels.push({
      colour: this.fillStyle,
      x,
      y,
      width,
      height,
    });
  }
}

describe("Frontline pixel renderer", () => {
  it("draws opaque sprite cells as crisp pixel rectangles", () => {
    const context = new RecordingContext();
    drawPixelSprite(context, BUILDINGS.house!, 10, 20, 2, 0);

    expect(context.pixels.length).toBeGreaterThan(0);
    expect(context.pixels.every((pixel) => pixel.width === 2)).toBe(true);
    expect(context.pixels.every((pixel) => pixel.height === 2)).toBe(true);
    expect(
      context.pixels.every((pixel) =>
        Object.values(FRONTLINE_PALETTE).includes(pixel.colour),
      ),
    ).toBe(true);
  });

  it("selects animation frames for moving units and vehicles", () => {
    const context = new RecordingContext();
    const timeMs = 1000 / UNITS.infantry.walk.fps + 1;
    drawPixelSprite(context, UNITS.infantry.walk, 20, 20, 1, timeMs);
    const firstFrame = context.pixels.length;
    context.pixels.length = 0;
    drawPixelSprite(context, VEHICLES.truck, 40, 40, 1, timeMs);

    expect(firstFrame).toBeGreaterThan(0);
    expect(context.pixels.length).toBeGreaterThan(0);
  });

  it("draws only the settlement inventory, units and convoys in the snapshot", () => {
    const snapshot: FrontlineRenderSnapshot = {
      mapWidth: 1604,
      mapHeight: 1444,
      settlements: [
        {
          id: "settlement-a",
          nationId: "belgium",
          tier: 2,
          specialization: "commercial",
          x: 100,
          y: 200,
          buildings: [
            { type: "house", level: 1 },
            { type: "farm", level: 2 },
          ],
          population: 12000,
          prosperity: 65,
          selected: false,
        },
      ],
      regiments: [
        {
          id: "regiment-a",
          nationId: "belgium",
          branch: "infantry",
          x: 300,
          y: 400,
          moving: true,
          selected: true,
          route: [
            { x: 300, y: 400 },
            { x: 390, y: 400 },
            { x: 450, y: 430 },
          ],
        },
      ],
      convoys: [
        {
          id: "convoy-a",
          mode: "truck",
          nationId: "belgium",
          x: 500,
          y: 600,
          progress: 0.25,
          moving: true,
        },
      ],
    };
    const context = new RecordingContext();

    drawFrontlineSnapshot(context, snapshot, 1000, 1);

    expect(context.pixels.length).toBeGreaterThan(30);
    expect(
      context.pixels.some((pixel) => pixel.x >= 90 && pixel.x <= 110),
    ).toBe(true);
    expect(
      context.pixels.some((pixel) => pixel.x >= 280 && pixel.x <= 320),
    ).toBe(true);
    expect(
      context.pixels.some((pixel) => pixel.x >= 490 && pixel.x <= 510),
    ).toBe(true);
    expect(
      context.pixels.some(
        (pixel) =>
          pixel.colour === FRONTLINE_PALETTE.select &&
          pixel.x >= 320 &&
          pixel.x <= 450,
      ),
    ).toBe(true);
  });
});

describe("regiment selection rendering", () => {
  it("draws the selected unit frame in the palette selection colour", () => {
    const context = new RecordingContext();
    const snapshot: FrontlineRenderSnapshot = {
      mapWidth: 1604,
      mapHeight: 1444,
      settlements: [],
      regiments: [
        {
          id: "selected-regiment",
          nationId: "belgium",
          branch: "infantry",
          x: 80,
          y: 90,
          moving: false,
          selected: true,
        },
      ],
      convoys: [],
    };

    drawFrontlineSnapshot(context, snapshot, 0, 1);

    expect(
      context.pixels.some((pixel) => pixel.colour === FRONTLINE_PALETTE.select),
    ).toBe(true);
  });
});
