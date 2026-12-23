import type { Geography } from "../../geo/geography";
import type { ProvinceDataset } from "../../geo/provinceGeometry";
import {
  setSimulationSpeed,
  SIMULATION_TICK_MS,
  type SimulationSpeed,
} from "../../sim/clock";
import {
  issueAdvanceOrder,
  issueHoldOrder,
  stepInfantryFormations,
  type FormationState,
} from "../../sim/formation";
import {
  advanceSimulation,
  createSimulationRuntime,
  createWorldState,
} from "../../sim/runner";
import { testFormationState } from "../../data/testFormations";
import { testMapPositions } from "../../data/testMapPositions";
import { testTheatre } from "../../data/testTheatre";
import {
  drawInfantryFormations,
  hitTestInfantryFormation,
} from "./infantryLayer";
import { fitCamera, panBy, zoomAt, clampCamera, type Camera, type Size } from "./camera";
import { buildPaths, drawMap, scaleBar, FONT } from "./drawMap";

interface ExerciseWorld {
  readonly formations: FormationState;
}

export function startMapView(root: HTMLElement, geography: Geography, provinceDataset: ProvinceDataset): void {
  const canvas = root.querySelector<HTMLCanvasElement>("canvas");
  const bar = root.querySelector<HTMLElement>(".scale-rule");
  const barText = root.querySelector<HTMLElement>(".scale-text");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !bar || !barText || !ctx) throw new Error("Map elements are missing.");

  const map = buildPaths(ctx, geography, provinceDataset);
  const { bounds } = geography;
  let size: Size = { width: 1, height: 1 };
  let camera: Camera | null = null;
  let ratio = 1;
  let dirty = true;
  let lastFrameAt = 0;
  let lastDrawnTick = -1;
  let selectedFormationId = "west-infantry-1";
  let commandMessage = "Select a formation, then give it an order.";
  let runtime = createSimulationRuntime<ExerciseWorld>({
    formations: testFormationState,
  });

  const formations = () => runtime.world.data.formations.formations;
  const selectedFormation = () =>
    formations().find((formation) => formation.id === selectedFormationId);

  const stepWorld = (world: ExerciseWorld): ExerciseWorld => ({
    formations: stepInfantryFormations(world.formations, testTheatre),
  });

  const updateFormationState = (next: FormationState) => {
    runtime = {
      ...runtime,
      world: createWorldState(
        { ...runtime.world.data, formations: next },
        runtime.world.tick,
      ),
    };
    dirty = true;
    refreshCommandPanel();
  };

  const targetSelect = root.querySelector<HTMLSelectElement>("[data-advance-target]");
  const advanceButton = root.querySelector<HTMLButtonElement>("[data-advance]");
  const holdButton = root.querySelector<HTMLButtonElement>("[data-hold]");
  const commandMessageElement = root.querySelector<HTMLElement>("[data-command-message]");
  const simTickElement = root.querySelector<HTMLElement>("[data-sim-tick]");

  const refreshCommandPanel = () => {
    const formation = selectedFormation();
    const selectedName = root.querySelector<HTMLElement>("[data-selected-name]");
    const orderState = root.querySelector<HTMLElement>("[data-order-state]");
    const personnel = root.querySelector<HTMLElement>("[data-personnel]");
    const organisation = root.querySelector<HTMLElement>("[data-organisation]");

    if (formation) {
      const faction = testTheatre.factions.find((item) => item.id === formation.factionId);
      const province = testTheatre.provinces.find((item) => item.id === formation.provinceId);
      if (selectedName) selectedName.textContent = `${faction?.name ?? formation.factionId} · Infantry`;
      if (personnel) personnel.textContent = `${formation.personnel.toLocaleString("en-US")} / ${formation.maximumPersonnel.toLocaleString("en-US")}`;
      if (organisation) organisation.textContent = `${formation.organisation}%`;
      if (orderState) {
        orderState.textContent = formation.order.type === "advance"
          ? `ADVANCING · ${testTheatre.provinces.find((item) => item.id === formation.order.destinationProvinceId)?.name ?? "unknown sector"}`
          : `HOLDING · ${province?.name ?? "unknown sector"}`;
      }

      if (targetSelect) {
        const currentOrder = formation.order;
        const previousTarget = targetSelect.value;
        const adjacentFriendly = province
          ? province.neighbourIds.filter((id) =>
              testTheatre.provinces.some((item) =>
                item.id === id && item.ownerId === formation.factionId,
              ),
            )
          : [];
        targetSelect.replaceChildren();
        for (const provinceId of adjacentFriendly) {
          const item = testTheatre.provinces.find((candidate) => candidate.id === provinceId);
          if (!item) continue;
          const option = document.createElement("option");
          option.value = item.id;
          option.textContent = item.name;
          targetSelect.append(option);
        }
        if (adjacentFriendly.includes(previousTarget)) {
          targetSelect.value = previousTarget;
        } else if (currentOrder.type === "advance" &&
                   adjacentFriendly.includes(currentOrder.destinationProvinceId)) {
          targetSelect.value = currentOrder.destinationProvinceId;
        }
        targetSelect.disabled = adjacentFriendly.length === 0;
      }
      if (advanceButton) advanceButton.disabled = !targetSelect || targetSelect.disabled;
      if (holdButton) holdButton.disabled = formation.order.type === "hold" &&
        formation.movementProgressTicks === 0;
    }

    root.querySelectorAll<HTMLButtonElement>("[data-select-formation]").forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.selectFormation === selectedFormationId ? "true" : "false");
    });
    root.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((button) => {
      button.setAttribute("aria-pressed", Number(button.dataset.speed) === runtime.clock.speed ? "true" : "false");
    });
    if (simTickElement) simTickElement.textContent = `TICK ${String(runtime.clock.tick).padStart(5, "0")}`;
    if (commandMessageElement) commandMessageElement.textContent = commandMessage;
  };

  const selectFormation = (formationId: string) => {
    if (!formations().some((formation) => formation.id === formationId)) return;
    selectedFormationId = formationId;
    commandMessage = "Formation selected.";
    refreshCommandPanel();
    dirty = true;
  };

  root.querySelectorAll<HTMLButtonElement>("[data-select-formation]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.selectFormation) selectFormation(button.dataset.selectFormation);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((button) => {
    button.addEventListener("click", () => {
      const value = Number(button.dataset.speed);
      if (![0, 1, 2, 4].includes(value)) return;
      runtime = {
        ...runtime,
        clock: setSimulationSpeed(runtime.clock, value as SimulationSpeed),
      };
      commandMessage = value === 0 ? "Simulation paused." : `Simulation running at ${value}×.`;
      refreshCommandPanel();
      dirty = true;
    });
  });

  holdButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    if (!formation) return;
    updateFormationState(issueHoldOrder(runtime.world.data.formations, formation.id));
    commandMessage = "Hold position ordered.";
    refreshCommandPanel();
  });

  advanceButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    const destinationId = targetSelect?.value;
    if (!formation || !destinationId) return;
    try {
      updateFormationState(issueAdvanceOrder(
        runtime.world.data.formations,
        testTheatre,
        formation.id,
        destinationId,
      ));
      commandMessage = `Advance ordered: ${testTheatre.provinces.find((item) => item.id === destinationId)?.name ?? destinationId}.`;
      refreshCommandPanel();
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Order could not be issued.";
      refreshCommandPanel();
    }
  });

  const render = () => {
    if (!camera) return;
    drawMap(ctx, map, camera, size, ratio);
    drawInfantryFormations(
      ctx,
      formations(),
      testMapPositions,
      camera,
      size,
      ratio,
      selectedFormationId,
      runtime.clock.accumulatorMs / SIMULATION_TICK_MS,
      runtime.clock.tick + runtime.clock.accumulatorMs / SIMULATION_TICK_MS,
    );
    const { km, pixels } = scaleBar(camera);
    bar.style.width = `${pixels}px`;
    barText.textContent = `${km} km`;
  };

  const update = (next: Camera) => {
    camera = next;
    dirty = true;
  };
  const resize = () => {
    size = { width: canvas.clientWidth || 1, height: canvas.clientHeight || 1 };
    ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.width * ratio);
    canvas.height = Math.round(size.height * ratio);
    update(camera ? clampCamera(camera, bounds, size) : fitCamera(bounds, size));
  };
  const zoom = (factor: number, px = size.width / 2, py = size.height / 2) => {
    if (camera) update(zoomAt(camera, factor, px, py, bounds, size));
  };
  const pan = (dx: number, dy: number) => {
    if (camera) update(panBy(camera, dx, dy, bounds, size));
  };

  new ResizeObserver(resize).observe(canvas);
  void document.fonts?.load(`italic 16px ${FONT}`).then(resize);
  void document.fonts?.load(`16px ${FONT}`).then(resize);

  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      zoom(Math.exp(-delta * 0.0015), event.clientX - rect.left, event.clientY - rect.top);
    },
    { passive: false },
  );

  // One pointer drags the atlas; a stationary click selects a formation marker.
  const pointers = new Map<number, { x: number; y: number }>();
  const pointerStarts = new Map<number, { x: number; y: number }>();
  const draggedPointers = new Set<number>();
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    const point = { x: event.offsetX, y: event.offsetY };
    pointers.set(event.pointerId, point);
    pointerStarts.set(event.pointerId, point);
    draggedPointers.delete(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    const now = { x: event.offsetX, y: event.offsetY };
    const start = pointerStarts.get(event.pointerId);
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    pointers.set(event.pointerId, now);

    if (!other) {
      if (start && Math.hypot(now.x - start.x, now.y - start.y) > 4) {
        draggedPointers.add(event.pointerId);
        pan(now.x - before.x, now.y - before.y);
      }
      return;
    }

    draggedPointers.add(event.pointerId);
    const was = Math.hypot(before.x - other.x, before.y - other.y);
    const is = Math.hypot(now.x - other.x, now.y - other.y);
    if (was > 0) zoom(is / was, (now.x + other.x) / 2, (now.y + other.y) / 2);
  });

  canvas.addEventListener("pointerup", (event) => {
    if (!draggedPointers.has(event.pointerId) && pointers.size === 1 && camera) {
      const formationId = hitTestInfantryFormation(
        event.offsetX,
        event.offsetY,
        formations(),
        testMapPositions,
        camera,
        size,
        runtime.clock.accumulatorMs / SIMULATION_TICK_MS,
      );
      if (formationId) selectFormation(formationId);
    }
    pointers.delete(event.pointerId);
    pointerStarts.delete(event.pointerId);
    draggedPointers.delete(event.pointerId);
  });
  canvas.addEventListener("pointercancel", (event) => {
    pointers.delete(event.pointerId);
    pointerStarts.delete(event.pointerId);
    draggedPointers.delete(event.pointerId);
  });

  canvas.addEventListener("keydown", (event) => {
    const step = 80;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => pan(step, 0),
      ArrowRight: () => pan(-step, 0),
      ArrowUp: () => pan(0, step),
      ArrowDown: () => pan(0, -step),
      "+": () => zoom(1.4),
      "=": () => zoom(1.4),
      "-": () => zoom(1 / 1.4),
      "0": () => update(fitCamera(bounds, size)),
    };
    const action = actions[event.key];
    if (action && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      action();
    }
  });

  root.querySelector('[data-zoom="in"]')?.addEventListener("click", () => zoom(1.6));
  root.querySelector('[data-zoom="out"]')?.addEventListener("click", () => zoom(1 / 1.6));
  root.querySelector('[data-zoom="fit"]')?.addEventListener("click", () => update(fitCamera(bounds, size)));

  const frame = (timestamp: number) => {
    const elapsed = lastFrameAt === 0 ? 0 : timestamp - lastFrameAt;
    lastFrameAt = timestamp;
    if (elapsed > 0) {
      runtime = advanceSimulation(runtime, elapsed, stepWorld).runtime;
    }

    const hasMovingFormation = formations().some((formation) => formation.order.type === "advance");
    const tickChanged = runtime.world.tick !== lastDrawnTick;
    if (tickChanged) refreshCommandPanel();
    if (dirty || hasMovingFormation || tickChanged) {
      render();
      dirty = false;
      lastDrawnTick = runtime.world.tick;
    }
    window.requestAnimationFrame(frame);
  };

  refreshCommandPanel();
  window.requestAnimationFrame(frame);
}
