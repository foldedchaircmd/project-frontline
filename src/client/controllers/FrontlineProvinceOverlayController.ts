import {
  projectBeneluxCoordinate,
  unprojectBeneluxCoordinate,
} from "@frontline/core/BeneluxProjection";
import {
  advanceFrontlineTick,
  cancelRegimentOrder,
  createLowCountriesWorld,
  issueDefendOrder,
  issueHoldOrder,
  issueMoveOrder,
} from "@frontline/core/FrontlineWorld";
import { provinceAt } from "@frontline/core/Geography";
import { LOW_COUNTRIES_PROVINCES } from "@frontline/core/LowCountries";
import { emptyStock } from "@frontline/core/living/Buildings";
import {
  advanceLivingWorld,
  type RegimentLike,
} from "@frontline/core/living/Integration";
import { REGIMENT_REQUIREMENTS } from "@frontline/core/living/Logistics";
import { buildRenderSnapshot } from "@frontline/core/living/Snapshot";
import type { RegimentSupply } from "@frontline/core/living/Types";
import { createLivingWorld } from "@frontline/core/living/World";
import {
  drawFrontlineSnapshot,
  type PixelCanvasContext,
} from "@frontline/core/sprites/FrontlineSpriteRenderer";
import { Cell, GameMapType } from "@openfront/engine-api/game/GameTypes";
import { EventBus } from "@openfront/shared/EventBus";
import {
  FrontlineRegimentPanel,
  type RegimentPanelCommand,
} from "../components/FrontlineRegimentPanel";
import type { Controller } from "../Controller";
import {
  MapPrimaryClickEvent,
  MapSecondaryClickEvent,
} from "../InputHandler";
import { MapRenderer } from "../render/gl";
import { TransformHandler } from "../TransformHandler";
import { GameView } from "../view";

const NATIVE_MAP_WIDTH = 1604;
const NATIVE_MAP_HEIGHT = 1444;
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
      const neighbour = LOW_COUNTRIES_PROVINCES.find((item) => item.id === id);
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

/**
 * Adapt the native canvas context to the renderer's DOM-free drawing surface.
 */
function pixelContext(context: CanvasRenderingContext2D): PixelCanvasContext {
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
  private regimentPanel: FrontlineRegimentPanel | null = null;
  private moveMode = false;
  private disposed = false;
  private image: ImageBitmap | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private context: CanvasRenderingContext2D | null = null;
  private frontlineWorld: ReturnType<typeof createLowCountriesWorld> | null =
    null;
  private livingWorld: ReturnType<typeof createLivingWorld> | null = null;
  private regimentSupplies = new Map<string, RegimentSupply>();
  private selectedRegimentId: string | null = null;
  private unsubscribeMapClicks: (() => void)[] = [];
  private renderRevision = 0;
  private lastRenderAtMs = Number.NEGATIVE_INFINITY;
  private readonly renderIntervalMs = 200;

  constructor(
    private readonly game: GameView,
    private readonly view: MapRenderer,
    private readonly eventBus: EventBus,
    private readonly transformHandler: TransformHandler,
  ) {}

  init(): () => void {
    if (this.game.config().gameConfig().gameMap !== GameMapType.Benelux) {
      return () => undefined;
    }

    this.disposed = false;
    this.moveMode = false;
    this.frontlineWorld = createLowCountriesWorld();
    this.livingWorld = createLivingWorld();
    this.regimentSupplies = new Map(
      this.frontlineWorld.regiments.map((regiment) => [
        regiment.id,
        initialRegimentSupply(),
      ]),
    );
    this.selectedRegimentId = null;

    const canvas = document.createElement("canvas");
    canvas.width = this.game.width();
    canvas.height = this.game.height();
    const context = canvas.getContext("2d");
    if (!context) {
      this.frontlineWorld = null;
      this.livingWorld = null;
      this.regimentSupplies.clear();
      return () => undefined;
    }

    this.mountRegimentPanel();

    this.unsubscribeMapClicks = [
      this.eventBus.on(MapPrimaryClickEvent, (event) =>
        this.onMapPrimaryClick(event),
      ),
      this.eventBus.on(MapSecondaryClickEvent, (event) =>
        this.onMapSecondaryClick(event),
      ),
    ];

    context.imageSmoothingEnabled = false;
    this.canvas = canvas;
    this.context = context;
    this.renderCurrentState();

    return () => {
      this.disposed = true;
      this.regimentPanel?.remove();
      this.regimentPanel = null;
      this.moveMode = false;
      this.renderRevision++;
      this.view.setFrontlineOverlay(null);
      this.image?.close();
      this.image = null;
      this.canvas = null;
      this.context = null;
      this.frontlineWorld = null;
      this.livingWorld = null;
      this.regimentSupplies.clear();
      this.selectedRegimentId = null;
      for (const unsubscribe of this.unsubscribeMapClicks) unsubscribe();
      this.unsubscribeMapClicks = [];
      this.lastRenderAtMs = Number.NEGATIVE_INFINITY;
    };
  }

  tick(): void {
    if (
      this.disposed ||
      this.game.inSpawnPhase() ||
      !this.frontlineWorld ||
      !this.livingWorld ||
      !this.context
    ) {
      return;
    }

    this.frontlineWorld = advanceFrontlineTick(this.frontlineWorld);
    const regiments = this.frontlineWorld.regiments.map((regiment) => ({
      ...regiment,
      supply: this.regimentSupplies.get(regiment.id) ?? initialRegimentSupply(),
    }));
    const advanced = advanceLivingWorld(this.livingWorld, regiments);
    this.livingWorld = advanced.world;
    for (const regiment of advanced.regiments) {
      this.regimentSupplies.set(regiment.id, regiment.supply);
    }
    this.refreshRegimentPanel();

    // Simulation remains at 10 Hz; full-map canvas/texture refreshes at 5 Hz.
    const now = performance.now();
    if (now - this.lastRenderAtMs >= this.renderIntervalMs) {
      this.renderCurrentState(advanced.regiments);
    }
  }

  private onMapPrimaryClick(event: MapPrimaryClickEvent): void {
    const world = this.frontlineWorld;
    const livingWorld = this.livingWorld;
    if (!world || !livingWorld || this.disposed || this.game.inSpawnPhase()) {
      return;
    }

    const hitRadius = Math.max(12, this.transformHandler.scale * 8);
    let nearest:
      | { readonly regimentId: string; readonly distance: number }
      | undefined;

    for (const regiment of world.regiments) {
      const node = livingWorld.network.nodes.find(
        (item) => item.provinceId === regiment.currentProvinceId,
      );
      if (!node) continue;
      const mapX = (node.x * this.game.width()) / NATIVE_MAP_WIDTH;
      const mapY = (node.y * this.game.height()) / NATIVE_MAP_HEIGHT;
      const screen = this.transformHandler.worldToScreenCoordinates(
        new Cell(Math.floor(mapX), Math.floor(mapY)),
      );
      const distance = Math.hypot(event.x - screen.x, event.y - screen.y);
      if (distance <= hitRadius && (!nearest || distance < nearest.distance)) {
        nearest = { regimentId: regiment.id, distance };
      }
    }

    if (!nearest) return;
    this.selectedRegimentId = nearest.regimentId;
    this.moveMode = false;
    if (this.regimentPanel) this.regimentPanel.message = "";
    event.handled = true;
    this.refreshRegimentPanel();
    this.renderCurrentState();
  }

  private onMapSecondaryClick(event: MapSecondaryClickEvent): void {
    const world = this.frontlineWorld;
    const regimentId = this.selectedRegimentId;
    if (
      !this.moveMode ||
      !world ||
      !regimentId ||
      this.disposed ||
      this.game.inSpawnPhase()
    ) {
      return;
    }

    // In Move mode this click is a command attempt, including invalid
    // destinations; do not open the unrelated radial menu over its feedback.
    event.handled = true;
    const point = this.transformHandler.screenToWorldCoordinatesFloat(
      event.x,
      event.y,
    );
    const geographic = unprojectBeneluxCoordinate(
      point.x,
      point.y,
      this.game.width(),
      this.game.height(),
    );
    const province = provinceAt(
      LOW_COUNTRIES_PROVINCES,
      geographic.longitude,
      geographic.latitude,
    );
    if (!province) {
      this.setRegimentPanelMessage("No province at that map position.");
      return;
    }

    const result = issueMoveOrder(world, regimentId, province.id);
    if (!result.ok) {
      const messages: Record<typeof result.error, string> = {
        "regiment-not-found": "Formation no longer exists.",
        "province-not-found": "Unknown destination province.",
        "destination-not-friendly": "Orders require a friendly province.",
        "no-friendly-route": "No friendly route reaches that province.",
      };
      this.setRegimentPanelMessage(messages[result.error]);
      return;
    }

    this.frontlineWorld = result.world;
    this.moveMode = false;
    this.refreshRegimentPanel();
    this.renderCurrentState();
  }

  private mountRegimentPanel(): void {
    const panel = document.createElement(
      "frontline-regiment-panel",
    ) as FrontlineRegimentPanel;
    panel.onCommand = (command) => this.handleRegimentPanelCommand(command);
    this.regimentPanel = panel;
    document.body.append(panel);
    this.refreshRegimentPanel();
  }

  private refreshRegimentPanel(): void {
    const panel = this.regimentPanel;
    if (!panel) return;

    const regiment = this.frontlineWorld?.regiments.find(
      (item) => item.id === this.selectedRegimentId,
    );
    panel.regiment = regiment ?? null;
    panel.supply = regiment
      ? this.regimentSupplies.get(regiment.id) ?? initialRegimentSupply()
      : null;
    panel.moveMode = this.moveMode;
    panel.hidden = regiment === undefined;
  }

  private setRegimentPanelMessage(message: string): void {
    if (!this.regimentPanel) return;
    this.regimentPanel.message = message;
    this.regimentPanel.requestUpdate();
  }

  private handleRegimentPanelCommand(
    command: RegimentPanelCommand,
  ): void {
    const world = this.frontlineWorld;
    const regimentId = this.selectedRegimentId;
    if (
      !world ||
      !regimentId ||
      this.disposed ||
      this.game.inSpawnPhase()
    ) {
      return;
    }

    switch (command) {
      case "move":
        this.moveMode = !this.moveMode;
        this.regimentPanel!.message = "";
        break;
      case "hold":
        this.frontlineWorld = issueHoldOrder(world, regimentId);
        this.moveMode = false;
        this.regimentPanel!.message = "";
        break;
      case "defend":
        this.frontlineWorld = issueDefendOrder(world, regimentId);
        this.moveMode = false;
        this.regimentPanel!.message = "";
        break;
      case "cancel":
        this.frontlineWorld = cancelRegimentOrder(world, regimentId);
        this.moveMode = false;
        this.regimentPanel!.message = "";
        break;
    }

    this.refreshRegimentPanel();
    this.renderCurrentState();
  }

  private renderCurrentState(
    regiments: readonly RegimentLike[] = this.frontlineWorld?.regiments.map(
      (regiment) => ({
        ...regiment,
        supply:
          this.regimentSupplies.get(regiment.id) ?? initialRegimentSupply(),
      }),
    ) ?? [],
  ): void {
    const context = this.context;
    const canvas = this.canvas;
    const world = this.livingWorld;
    if (!context || !canvas || !world || this.disposed) return;
    this.lastRenderAtMs = performance.now();

    context.clearRect(0, 0, canvas.width, canvas.height);
    drawProvinceBorders(context, canvas.width, canvas.height);

    const snapshot = buildRenderSnapshot(
      world,
      regiments,
      this.selectedRegimentId,
    );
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
