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
import {
  createOperationState,
  issueOperationPlan,
  removeFormationFromOperationPlan,
  type OperationPlanKind,
} from "../../sim/operationPlan";
import type { OperationState } from "../../sim/operationPlan";
import { testFormationState } from "../../data/testFormations";
import { testMapPositions } from "../../data/testMapPositions";
import { testTheatre } from "../../data/testTheatre";
import {
  drawInfantryFormations,
  hitTestInfantryFormation,
} from "./infantryLayer";
import {
  drawOperationPlans,
  findNearestAppendableProvince,
} from "./operationLayer";
import { fitCamera, panBy, zoomAt, clampCamera, type Camera, type Size } from "./camera";
import { buildPaths, drawMap, scaleBar, FONT } from "./drawMap";

interface ExerciseWorld {
  readonly formations: FormationState;
  readonly operations: OperationState;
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
  let planToolKind: OperationPlanKind | null = null;
  let draftProvincePath: string[] | null = null;
  let selectedPlanFormationIds: string[] = [];
  let drawingPlanPointerId: number | null = null;
  let runtime = createSimulationRuntime<ExerciseWorld>({
    formations: testFormationState,
    operations: createOperationState(),
  });

  const formations = () => runtime.world.data.formations.formations;
  const selectedFormation = () =>
    formations().find((formation) => formation.id === selectedFormationId);

  const stepWorld = (world: ExerciseWorld): ExerciseWorld => ({
    ...world,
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
  const planInstructionElement = root.querySelector<HTMLElement>("[data-plan-instruction]");
  const confirmPlanButton = root.querySelector<HTMLButtonElement>("[data-confirm-plan]");
  const operationListElement = root.querySelector<HTMLOListElement>("[data-operation-list]");
  const planAssignmentListElement = root.querySelector<HTMLElement>("[data-plan-assignments]");

  const refreshCommandPanel = () => {
    const formation = selectedFormation();
    const selectedName = root.querySelector<HTMLElement>("[data-selected-name]");
    const orderState = root.querySelector<HTMLElement>("[data-order-state]");
    const personnel = root.querySelector<HTMLElement>("[data-personnel]");
    const organisation = root.querySelector<HTMLElement>("[data-organisation]");

    if (formation) {
      const faction = testTheatre.factions.find((item) => item.id === formation.factionId);
      const province = testTheatre.provinces.find((item) => item.id === formation.provinceId);
      const currentOrder = formation.order;
      if (selectedName) selectedName.textContent = `${faction?.name ?? formation.factionId} · Infantry`;
      if (personnel) personnel.textContent = `${formation.personnel.toLocaleString("en-US")} / ${formation.maximumPersonnel.toLocaleString("en-US")}`;
      if (organisation) organisation.textContent = `${formation.organisation}%`;
      if (orderState) {
        orderState.textContent = currentOrder.type === "advance"
          ? `ADVANCING · ${testTheatre.provinces.find((item) => item.id === currentOrder.destinationProvinceId)?.name ?? "unknown sector"}`
          : `HOLDING · ${province?.name ?? "unknown sector"}`;
      }

      if (targetSelect) {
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
    root.querySelectorAll<HTMLButtonElement>("[data-plan-kind]").forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.planKind === planToolKind ? "true" : "false");
    });

    const draftEndpointId = draftProvincePath?.[draftProvincePath.length - 1];
    const draftEndpoint = draftEndpointId
      ? testTheatre.provinces.find((province) => province.id === draftEndpointId)
      : undefined;
    const offensiveEndpointReady = planToolKind !== "offensive-axis" ||
      Boolean(formation && draftEndpoint && draftEndpoint.ownerId !== formation.factionId);
    const anchorStillAtStart = Boolean(formation && draftProvincePath?.[0] === formation.provinceId);
    const reservedFormationIds = new Set(runtime.world.data.operations.plans.flatMap((plan) =>
      plan.formationAssignments.map((assignment) => assignment.formationId),
    ));
    const assignedUnits = selectedPlanFormationIds.map((id) =>
      formations().find((unit) => unit.id === id),
    );
    const assignedSectors = assignedUnits.map((unit) => unit?.provinceId);
    const assignmentsValid = Boolean(formation && draftProvincePath &&
      assignedUnits.length > 0 &&
      assignedUnits.every((unit) => Boolean(
        unit && unit.factionId === formation.factionId &&
        draftProvincePath!.includes(unit.provinceId) &&
        testTheatre.provinces.some((province) =>
          province.id === unit.provinceId && province.ownerId === formation.factionId,
        ) &&
        !reservedFormationIds.has(unit.id),
      )) &&
      new Set(assignedSectors).size === assignedSectors.length);
    const planReady = Boolean(planToolKind && draftProvincePath && draftProvincePath.length >= 2 &&
      drawingPlanPointerId === null && offensiveEndpointReady && anchorStillAtStart && assignmentsValid);
    if (confirmPlanButton) confirmPlanButton.disabled = !planReady;
    if (planInstructionElement) {
      if (!planToolKind) {
        planInstructionElement.textContent = "Choose a plan type. Drag from the selected formation marker to trace adjacent provinces.";
      } else if (drawingPlanPointerId !== null) {
        planInstructionElement.textContent = `Drawing ${planToolKind === "defensive-line" ? "defensive line" : "offensive axis"} · ${draftProvincePath?.length ?? 1} sectors`;
      } else if (planReady) {
        planInstructionElement.textContent = `${selectedPlanFormationIds.length} regiment(s) assigned · ${draftProvincePath?.map((id) => testTheatre.provinces.find((item) => item.id === id)?.name ?? id).join(" → ")}`;
      } else if (planToolKind === "offensive-axis" && draftProvincePath && draftProvincePath.length >= 2) {
        planInstructionElement.textContent = "Continue to the first hostile province; an offensive axis cannot end in friendly territory.";
      } else {
        planInstructionElement.textContent = "Start the drag on the selected formation marker, then follow adjacent province anchors.";
      }
    }

    if (planAssignmentListElement) {
      planAssignmentListElement.replaceChildren();
      const anchor = selectedFormation();
      if (planToolKind && draftProvincePath && anchor) {
        planAssignmentListElement.hidden = false;
        const heading = document.createElement("p");
        heading.className = "plan-assignment-heading";
        heading.textContent = "ASSIGN REGIMENTS TO OCCUPIED SECTORS";
        planAssignmentListElement.append(heading);

        const routeOrder = new Map(draftProvincePath.map((provinceId, index) => [provinceId, index]));
        const friendlyRoute = new Set(draftProvincePath.filter((provinceId) =>
          testTheatre.provinces.some((province) => province.id === provinceId && province.ownerId === anchor.factionId),
        ));
        const reserved = new Set(runtime.world.data.operations.plans.flatMap((plan) =>
          plan.formationAssignments.map((assignment) => assignment.formationId),
        ));
        const candidates = formations()
          .filter((unit) => unit.factionId === anchor.factionId && friendlyRoute.has(unit.provinceId))
          .sort((left, right) =>
            (routeOrder.get(left.provinceId) ?? 0) - (routeOrder.get(right.provinceId) ?? 0) ||
            left.id.localeCompare(right.id),
          );
        const roster = [
          ...candidates.filter((unit) => unit.id === anchor.id),
          ...candidates.filter((unit) => unit.id !== anchor.id),
        ];
        const occupiedSectors = new Set<string>();
        for (const unit of roster) {
          const checked = selectedPlanFormationIds.includes(unit.id);
          const sectorAlreadyUsed = occupiedSectors.has(unit.provinceId);
          if (checked && !sectorAlreadyUsed) occupiedSectors.add(unit.provinceId);

          const label = document.createElement("label");
          label.className = "plan-assignment";
          if (unit.id === anchor.id) {
            const marker = document.createElement("strong");
            marker.textContent = "ANCHOR";
            label.append(marker);
          } else {
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.dataset.planFormationId = unit.id;
            checkbox.checked = checked;
            checkbox.disabled = reserved.has(unit.id) || (!checked && sectorAlreadyUsed);
            label.append(checkbox);
          }
          const provinceName = testTheatre.provinces.find((province) => province.id === unit.provinceId)?.name ?? unit.provinceId;
          const name = document.createElement("span");
          name.textContent = `${unit.id} · ${provinceName}`;
          label.append(name);
          planAssignmentListElement.append(label);
        }
        if (roster.length <= 1) {
          const note = document.createElement("p");
          note.className = "plan-assignment-note";
          note.textContent = "No other friendly formation currently occupies a sector on this route.";
          planAssignmentListElement.append(note);
        }
        const unavailable = selectedPlanFormationIds.filter((id) => !roster.some((unit) => unit.id === id));
        if (unavailable.length > 0) {
          const note = document.createElement("p");
          note.className = "plan-assignment-note";
          note.textContent = `Moved off route: ${unavailable.join(", ")}. Redraw the route before confirming.`;
          planAssignmentListElement.append(note);
        }
      } else {
        planAssignmentListElement.hidden = true;
      }
    }

    if (operationListElement) {
      const items = runtime.world.data.operations.plans.map((plan) => {
        const item = document.createElement("li");
        const pathNames = plan.provincePathIds.map((id) =>
          testTheatre.provinces.find((province) => province.id === id)?.name ?? id,
        );
        const prefix = plan.kind === "defensive-line" ? "DEFENCE" : "AXIS";
        const heading = document.createElement("span");
        heading.className = "operation-list-heading";
        heading.textContent = `${prefix} · ${pathNames.join(" → ")}`;
        item.append(heading);
        const roster = document.createElement("div");
        roster.className = "plan-roster";
        for (const assignment of plan.formationAssignments) {
          const row = document.createElement("div");
          row.className = "plan-roster-row";
          const unit = document.createElement("span");
          const provinceName = testTheatre.provinces.find((province) => province.id === assignment.provinceId)?.name ?? assignment.provinceId;
          unit.textContent = `${assignment.formationId} · ${provinceName}`;
          const remove = document.createElement("button");
          remove.type = "button";
          remove.dataset.removeOperationPlan = plan.id;
          remove.dataset.removePlanFormation = assignment.formationId;
          remove.setAttribute("aria-label", `Remove ${assignment.formationId} from ${plan.id}`);
          remove.textContent = "−";
          row.append(unit, remove);
          roster.append(row);
        }
        item.append(roster);
        return item;
      });
      if (items.length === 0) {
        const empty = document.createElement("li");
        empty.textContent = "No confirmed plans.";
        empty.className = "empty-plan";
        items.push(empty);
      }
      operationListElement.replaceChildren(...items);
    }

    if (simTickElement) simTickElement.textContent = `TICK ${String(runtime.clock.tick).padStart(5, "0")}`;
    if (commandMessageElement) commandMessageElement.textContent = commandMessage;
  };

  planAssignmentListElement?.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.dataset.planFormationId) return;
    const formationId = target.dataset.planFormationId;
    if (target.checked) {
      if (!selectedPlanFormationIds.includes(formationId)) {
        selectedPlanFormationIds = [...selectedPlanFormationIds, formationId];
      }
    } else {
      selectedPlanFormationIds = selectedPlanFormationIds.filter((id) => id !== formationId);
    }
    refreshCommandPanel();
    dirty = true;
  });

  operationListElement?.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement) ||
        !target.dataset.removeOperationPlan || !target.dataset.removePlanFormation) return;
    try {
      const operations = removeFormationFromOperationPlan(
        runtime.world.data.operations,
        target.dataset.removeOperationPlan,
        target.dataset.removePlanFormation,
      );
      runtime = {
        ...runtime,
        world: createWorldState({ ...runtime.world.data, operations }, runtime.world.tick),
      };
      commandMessage = `Detached ${target.dataset.removePlanFormation} from ${target.dataset.removeOperationPlan}.`;
      refreshCommandPanel();
      dirty = true;
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Formation could not be detached.";
      refreshCommandPanel();
    }
  });

  const selectFormation = (formationId: string) => {
    if (!formations().some((formation) => formation.id === formationId)) return;
    selectedFormationId = formationId;
    planToolKind = null;
    draftProvincePath = null;
    selectedPlanFormationIds = [];
    drawingPlanPointerId = null;
    canvas.style.cursor = "grab";
    commandMessage = "Formation selected.";
    refreshCommandPanel();
    dirty = true;
  };

  const cancelPlanDraft = () => {
    planToolKind = null;
    draftProvincePath = null;
    selectedPlanFormationIds = [];
    drawingPlanPointerId = null;
    canvas.style.cursor = "grab";
    commandMessage = "Plan cancelled.";
    refreshCommandPanel();
    dirty = true;
  };

  root.querySelectorAll<HTMLButtonElement>("[data-plan-kind]").forEach((button) => {
    button.addEventListener("click", () => {
      const kind = button.dataset.planKind;
      if (kind !== "defensive-line" && kind !== "offensive-axis") return;
      planToolKind = kind;
      selectedPlanFormationIds = selectedFormationId ? [selectedFormationId] : [];
      canvas.style.cursor = "crosshair";
      draftProvincePath = null;
      drawingPlanPointerId = null;
      commandMessage = kind === "defensive-line"
        ? "Draw a defensive line through friendly sectors."
        : "Draw an offensive axis to the first enemy sector.";
      refreshCommandPanel();
      dirty = true;
    });
  });

  root.querySelector<HTMLButtonElement>("[data-cancel-plan]")?.addEventListener("click", cancelPlanDraft);

  confirmPlanButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    if (!formation || !planToolKind || !draftProvincePath || draftProvincePath.length < 2 ||
        drawingPlanPointerId !== null) return;

    try {
      const operations = issueOperationPlan(
        runtime.world.data.operations,
        testTheatre,
        runtime.world.data.formations,
        {
          kind: planToolKind,
          anchorFormationId: formation.id,
          formationIds: selectedPlanFormationIds,
          provincePathIds: draftProvincePath,
          createdAtTick: runtime.world.tick,
        },
      );
      runtime = {
        ...runtime,
        world: createWorldState(
          { ...runtime.world.data, operations },
          runtime.world.tick,
        ),
      };
      const assignedCount = selectedPlanFormationIds.length;
      commandMessage = planToolKind === "defensive-line"
        ? `Defensive line assigned to ${assignedCount} regiment(s). They remain under direct command.`
        : `Offensive axis assigned to ${assignedCount} regiment(s). No attack has been launched.`;
      planToolKind = null;
      draftProvincePath = null;
      selectedPlanFormationIds = [];
      drawingPlanPointerId = null;
      canvas.style.cursor = "grab";
      refreshCommandPanel();
      dirty = true;
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Plan could not be confirmed.";
      refreshCommandPanel();
    }
  });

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
    drawOperationPlans(
      ctx,
      runtime.world.data.operations.plans,
      testMapPositions,
      camera,
      size,
      ratio,
      draftProvincePath,
      planToolKind,
      selectedFormation()?.factionId ?? null,
    );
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
    if (planToolKind) {
      const formation = selectedFormation();
      const hit = formation && camera
        ? hitTestInfantryFormation(
            event.offsetX, event.offsetY, [formation], testMapPositions,
            camera, size, runtime.clock.accumulatorMs / SIMULATION_TICK_MS, 28,
          )
        : undefined;
      if (!formation || hit !== selectedFormationId) {
        commandMessage = "Begin the drag on the selected formation marker.";
        refreshCommandPanel();
        return;
      }
      canvas.setPointerCapture(event.pointerId);
      const point = { x: event.offsetX, y: event.offsetY };
      pointers.set(event.pointerId, point);
      pointerStarts.set(event.pointerId, point);
      draggedPointers.add(event.pointerId);
      drawingPlanPointerId = event.pointerId;
      draftProvincePath = [formation.provinceId];
      selectedPlanFormationIds = [formation.id];
      commandMessage = "Trace adjacent province anchors, then release to review.";
      refreshCommandPanel();
      dirty = true;
      return;
    }

    canvas.setPointerCapture(event.pointerId);
    const point = { x: event.offsetX, y: event.offsetY };
    pointers.set(event.pointerId, point);
    pointerStarts.set(event.pointerId, point);
    draggedPointers.delete(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drawingPlanPointerId === event.pointerId && planToolKind && draftProvincePath) {
      const formation = selectedFormation();
      if (!formation) return;
      const nextProvinceId = findNearestAppendableProvince(
        event.offsetX,
        event.offsetY,
        testTheatre,
        testMapPositions,
        camera!,
        size,
        formation.factionId,
        planToolKind,
        draftProvincePath,
      );
      if (nextProvinceId && nextProvinceId !== draftProvincePath[draftProvincePath.length - 1]) {
        draftProvincePath = [...draftProvincePath, nextProvinceId];
        commandMessage = `Route includes ${draftProvincePath.length} sectors.`;
        refreshCommandPanel();
        dirty = true;
      }
      return;
    }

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
    if (drawingPlanPointerId === event.pointerId) {
      drawingPlanPointerId = null;
      pointers.delete(event.pointerId);
      pointerStarts.delete(event.pointerId);
      draggedPointers.delete(event.pointerId);
      commandMessage = (draftProvincePath?.length ?? 0) >= 2
        ? "Route preview ready. Confirm to save this plan, or cancel."
        : "No adjacent province was added. Try again or cancel.";
      refreshCommandPanel();
      dirty = true;
      return;
    }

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
    if (drawingPlanPointerId === event.pointerId) {
      cancelPlanDraft();
    }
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
    if (event.key === "Escape" && planToolKind) {
      event.preventDefault();
      cancelPlanDraft();
      return;
    }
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
