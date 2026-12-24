import { projectBeneluxCoordinate } from "@frontline/core/BeneluxProjection";
import { LOW_COUNTRIES_PROVINCES } from "@frontline/core/LowCountries";
import { GameMapType } from "@openfront/engine-api/game/GameTypes";
import type { Controller } from "../Controller";
import { MapRenderer } from "../render/gl";
import { GameView } from "../view";

const NATIVE_MAP_WIDTH = 1604;
// Ownership is shown as an edge band so the terrain inside stays unshaded.
const COUNTRY_EDGE: Readonly<Record<string, string>> = {
  BEL: "rgba(171, 104, 85, 0.85)",
  NLD: "rgba(88, 132, 158, 0.85)",
  LUX: "rgba(183, 163, 111, 0.9)",
};

function polygonsOf(
  geometry: (typeof LOW_COUNTRIES_PROVINCES)[number]["geometry"],
) {
  return geometry.type === "Polygon"
    ? [geometry.coordinates]
    : geometry.coordinates;
}

function traceProvince(
  context: CanvasRenderingContext2D,
  province: (typeof LOW_COUNTRIES_PROVINCES)[number],
  mapWidth: number,
  mapHeight: number,
): void {
  context.beginPath();
  for (const polygon of polygonsOf(province.geometry)) {
    for (const ring of polygon) {
      ring.forEach(([longitude, latitude], index) => {
        const point = projectBeneluxCoordinate(
          longitude,
          latitude,
          mapWidth,
          mapHeight,
        );
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.closePath();
    }
  }
}

function drawRegimentMarker(
  context: CanvasRenderingContext2D,
  longitude: number,
  latitude: number,
  mapWidth: number,
  mapHeight: number,
  uniform: string,
): void {
  const point = projectBeneluxCoordinate(
    longitude,
    latitude,
    mapWidth,
    mapHeight,
  );
  const pixel = mapWidth / NATIVE_MAP_WIDTH;
  const x = Math.round(point.x);
  const y = Math.round(point.y);

  // Tiny chunky silhouettes, deliberately kept simple at strategic scale.
  context.save();
  context.fillStyle = "rgba(16, 20, 20, 0.94)";
  context.fillRect(x - 5 * pixel, y - 5 * pixel, 11 * pixel, 13 * pixel);
  context.fillStyle = uniform;
  context.fillRect(x - 3 * pixel, y - pixel, 7 * pixel, 7 * pixel);
  context.fillStyle = "#d8c9a4";
  context.fillRect(x - 3 * pixel, y - 4 * pixel, 7 * pixel, 3 * pixel);
  context.fillStyle = "#202624";
  context.fillRect(x + 3 * pixel, y, 5 * pixel, pixel);
  context.fillRect(x + 7 * pixel, y - pixel, pixel, 3 * pixel);
  context.restore();
}

export class FrontlineProvinceOverlayController implements Controller {
  private disposed = false;
  private image: ImageBitmap | null = null;

  constructor(
    private readonly game: GameView,
    private readonly view: MapRenderer,
  ) {}

  init(): () => void {
    if (this.game.config().gameConfig().gameMap !== GameMapType.Benelux) {
      return () => undefined;
    }

    const canvas = document.createElement("canvas");
    canvas.width = this.game.width();
    canvas.height = this.game.height();
    const context = canvas.getContext("2d");
    if (!context) return () => undefined;

    context.imageSmoothingEnabled = false;
    const scale = canvas.width / NATIVE_MAP_WIDTH;

    for (const province of LOW_COUNTRIES_PROVINCES) {
      traceProvince(context, province, canvas.width, canvas.height);
      context.save();
      context.clip("evenodd");
      context.strokeStyle =
        COUNTRY_EDGE[province.countryCode] ?? "rgba(170, 170, 160, 0.8)";
      context.lineWidth = 9 * scale;
      context.stroke();
      context.restore();
      context.strokeStyle = "rgba(231, 232, 220, 0.82)";
      context.lineWidth = 1.5 * scale;
      context.stroke();

      const hasInternationalBorder = province.neighbourIds.some((id) => {
        const neighbour = LOW_COUNTRIES_PROVINCES.find(
          (item) => item.id === id,
        );
        return (
          neighbour !== undefined &&
          neighbour.countryCode !== province.countryCode
        );
      });
      if (hasInternationalBorder) {
        context.strokeStyle = "rgba(247, 222, 180, 0.98)";
        context.lineWidth = 3.2 * scale;
        context.stroke();
      }
    }

    drawRegimentMarker(
      context,
      4.4025,
      51.2194,
      canvas.width,
      canvas.height,
      "#a45d4f",
    );
    drawRegimentMarker(
      context,
      4.477,
      51.571,
      canvas.width,
      canvas.height,
      "#6288a0",
    );
    drawRegimentMarker(
      context,
      6.1296,
      49.6116,
      canvas.width,
      canvas.height,
      "#b6a16b",
    );

    void createImageBitmap(canvas)
      .then((image) => {
        if (this.disposed) {
          image.close();
          return;
        }
        this.image = image;
        this.view.setFrontlineOverlay(image);
      })
      .catch((error: unknown) => {
        console.warn(
          "[Frontline] Province overlay could not be created:",
          error,
        );
      });

    return () => {
      this.disposed = true;
      this.view.setFrontlineOverlay(null);
      this.image?.close();
      this.image = null;
    };
  }
}
