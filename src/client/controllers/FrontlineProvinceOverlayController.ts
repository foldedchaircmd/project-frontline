import {
  advanceFrontlineTick,
  createLowCountriesWorld,
} from "@frontline/core/FrontlineWorld";
import { projectBeneluxCoordinate } from "@frontline/core/BeneluxProjection";
import { LOW_COUNTRIES_PROVINCES } from "@frontline/core/LowCountries";
import {
  advanceLivingWorld,
  type RegimentLike,
} from "@frontline/core/living/Integration";
import { REGIMENT_REQUIREMENTS } from "@frontline/core/living/Logistics";
import { buildRenderSnapshot } from "@frontline/core/living/Snapshot";
import { createLivingWorld } from "@frontline/core/living/World";
import type { RegimentSupply } from "@frontline/core/living/Types";
import { emptyStock } from "@frontline/core/living/Buildings";
import { drawFrontlineSnapshot } from "@frontline/core/sprites/FrontlineSpriteRenderer";
import type { PixelCanvasContext } from "@frontline/core/sprites/FrontlineSpriteRenderer";
import { GameMapType } from "@openfront/engine-api/game/GameTypes";
import type { Controller } from "../Controller";
import { MapRenderer } from "../render/gl";
import { GameView } from "../view";

const NATIVE_MAP_WIDTH = 1604;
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

function drawProvinceBorders(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const scale = width / NATIVE_MAP_WIDTH;
  for (const province of LOW_COUNTRIES_PROVINCES) {
    traceProvince(context, province, width, height);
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
}

function initialRegimentSupply(): RegimentSupply {
  return {
    condition: 100,
    supplies: emptyStock(),
    required: REGIMENT_REQUIREMENTS,
    sourceDepotId: null,
    incoming: [],
    shortage: false,
    supplyDays: 30,
  };
}

/** Adapt the native canvas context to the renderer's DOM-free drawing surface. */
function pixelContext(
  context: CanvasRenderingContext2D,
): PixelCanvasContext {
  return {
    get fillStyle() {
      return context.fillStyle as string;
    },
    set fillStyle(value: string) {
      context.fillStyle = value;
    },
    fillRect(x, y, width, height) {
      context.fillRect(x, y, width, height);
    },
  };
}

export class FrontlineProvinceOverlayController implements Controller {
  private disposed = false;
  private image: ImageBitmap | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private context: CanvasRenderingContext2D | null = null;
  private frontlineWorld: ReturnType<typeof createLowCountriesWorld> | null =
    null;
  private livingWorld: ReturnType<typeof createLivingWorld> | null = null;
  private regimentSupplies = new Map<string, RegimentSupply>();
  private renderRevision = 0;
  private lastRenderAtMs = Number.NEGATIVE_INFINITY;
  private readonly renderIntervalMs = 200;

  constructor(
    private readonly game: GameView,
    private readonly view: MapRenderer,
  ) {}

  init(): () => void {
    if (this.game.config().gameConfig().gameMap !== GameMapType.Benelux) {
      return () => undefined;
    }

    this.disposed = false;
    this.frontlineWorld = createLowCountriesWorld();
    this.livingWorld = createLivingWorld();
    this.regimentSupplies = new Map(
      this.frontlineWorld.regiments.map((regiment) => [
        regiment.id,
        initialRegimentSupply(),
      ]),
    );

    const canvas = document.createElement("canvas");
    canvas.width = this.game.width();
    canvas.height = this.game.height();
    const context = canvas.getContext("2d");
    if (!context) return () => undefined;

    context.imageSmoothingEnabled = false;
    this.canvas = canvas;
    this.context = context;
    this.renderCurrentState();

    return () => {
      this.disposed = true;
      this.renderRevision++;
      this.view.setFrontlineOverlay(null);
      this.image?.close();
      this.image = null;
      this.canvas = null;
      this.context = null;
      this.frontlineWorld = null;
      this.livingWorld = null;
      this.regimentSupplies.clear();
      this.lastRenderAtMs = Number.NEGATIVE_INFINITY;
    };
  }

  tick(): void {
    if (
      this.disposed ||
      !this.frontlineWorld ||
      !this.livingWorld ||
      !this.context
    ) {
      return;
    }

    this.frontlineWorld = advanceFrontlineTick(this.frontlineWorld);
    const regiments = this.frontlineWorld.regiments.map((regiment) => ({
      ...regiment,
      supply:
        this.regimentSupplies.get(regiment.id) ?? initialRegimentSupply(),
    }));
    const advanced = advanceLivingWorld(this.livingWorld, regiments);
    this.livingWorld = advanced.world;
    for (const regiment of advanced.regiments) {
      this.regimentSupplies.set(regiment.id, regiment.supply);
    }

    // Simulation remains at 10 Hz; full-map canvas/texture refreshes at 5 Hz.
    const now = performance.now();
    if (now - this.lastRenderAtMs >= this.renderIntervalMs) {
      this.renderCurrentState(advanced.regiments);
    }
  }

  private renderCurrentState(
    regiments: readonly RegimentLike[] =
      this.frontlineWorld?.regiments.map((regiment) => ({
      ...regiment,
      supply:
        this.regimentSupplies.get(regiment.id) ?? initialRegimentSupply(),
    })) ?? [],
  ): void {
    const context = this.context;
    const canvas = this.canvas;
    const world = this.livingWorld;
    if (!context || !canvas || !world || this.disposed) return;
    this.lastRenderAtMs = performance.now();

    context.clearRect(0, 0, canvas.width, canvas.height);
    drawProvinceBorders(context, canvas.width, canvas.height);

    const snapshot = buildRenderSnapshot(world, regiments);
    const scaleX = canvas.width / snapshot.mapWidth;
    const scaleY = canvas.height / snapshot.mapHeight;
    const scaledSnapshot = {
      ...snapshot,
      mapWidth: canvas.width,
      mapHeight: canvas.height,
      settlements: snapshot.settlements.map((settlement) => ({
        ...settlement,
        x: settlement.x * scaleX,
        y: settlement.y * scaleY,
      })),
      regiments: snapshot.regiments.map((regiment) => ({
        ...regiment,
        x: regiment.x * scaleX,
        y: regiment.y * scaleY,
      })),
      convoys: snapshot.convoys.map((convoy) => ({
        ...convoy,
        x: convoy.x * scaleX,
        y: convoy.y * scaleY,
      })),
    };
    drawFrontlineSnapshot(
      pixelContext(context),
      scaledSnapshot,
      performance.now(),
      Math.max(1, scaleX),
    );

    const revision = ++this.renderRevision;
    void createImageBitmap(canvas)
      .then((image) => {
        if (this.disposed || revision !== this.renderRevision) {
          image.close();
          return;
        }
        const previous = this.image;
        this.image = image;
        this.view.setFrontlineOverlay(image);
        previous?.close();
      })
      .catch((error: unknown) => {
        console.warn("[Frontline] Dynamic overlay render failed:", error);
      });
  }
}
