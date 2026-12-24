import type { Geography } from "../../geo/geography";
import type { ProvinceDataset } from "../../geo/provinceGeometry";
import {
  setSimulationSpeed,
  SIMULATION_TICK_MS,
  type SimulationSpeed,
} from "../../sim/clock";
import {
  createFormationState,
  issueAdvanceOrder,
  issueAttackOrder,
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
import { issueFallbackRetreats } from "../../sim/retreat";
import { createCombatState, stepCombat, type CombatState } from "../../sim/combat";
import {
  createProvinceControlState,
  getAvailableOccupationTarget,
  getControlledTheatre,
  issueOccupationOrder,
  stepOccupation,
  type ProvinceControlState,
} from "../../sim/occupation";
import {
  buildForwardDepot,
  FORWARD_DEPOT_BUILD_COST,
  FORWARD_DEPOT_RELOCATION_COST,
  getAdjacentSupplyNodeIds,
  getBuildableDepotProvinceIds,
  getFormationSupplyPriority,
  getSupplyEdgeRaidRisk,
  setSupplyEdgeSecurity,
  relocateForwardDepot,
  repairSupplyEdge,
  setFormationSupplyPriority,
  stepSupplyNetwork,
  SUPPLY_EDGE_REPAIR_COST,
  type SupplyState,
} from "../../sim/supply";
import {
  mergeSupplyClassMovementReports,
  stepSupplyCommodities,
  type SupplyCommodityState,
} from "../../sim/supplyClasses";
import { createLowCountries } from "../../data/lowCountries";
import { drawTheatre } from "./theatreLayer";
import { drawSupplyNetwork } from "./supplyLayer";
import {
  drawInfantryFormations,
  hitTestInfantryFormation,
} from "./infantryLayer";
import {
  drawOperationPlans,
  findNearestAppendableProvince,
} from "./operationLayer";
import { fitCamera, project, panBy, zoomAt, clampCamera, type Camera, type Size } from "./camera";
import { buildPaths, drawMap, scaleBar, FONT } from "./drawMap";

/** Contains every theatre marker, leaving room for labels and the command panel. */
function frameTheatre(markers: readonly { longitude: number; latitude: number }[], size: Size): Camera {
  const points = markers.map((m) => project(m.longitude, m.latitude));
  const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const panel = size.width > 900 ? 330 : 0;
  const scale = Math.min((size.width - panel) * 0.8 / (right - left), size.height * 0.75 / (bottom - top));
  return { x: (left + right) / 2 + panel / 2 / scale, y: (top + bottom) / 2, scale };
}

interface ExerciseWorld {
  readonly formations: FormationState;
  readonly operations: OperationState;
  readonly supply: SupplyState;
  readonly supplyClasses: SupplyCommodityState;
  readonly combat: CombatState;
  readonly occupation: ProvinceControlState;
}

export function startMapView(root: HTMLElement, geography: Geography, provinceDataset: ProvinceDataset): void {
  const canvas = root.querySelector<HTMLCanvasElement>("canvas");
  const bar = root.querySelector<HTMLElement>(".scale-rule");
  const barText = root.querySelector<HTMLElement>(".scale-text");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !bar || !barText || !ctx) throw new Error("Map elements are missing.");

  const map = buildPaths(ctx, geography, provinceDataset);
  const { bounds } = geography;
  const lowCountries = createLowCountries(provinceDataset);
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
  let fallbackParentPlanId: string | null = null;
  let drawingPlanPointerId: number | null = null;
  const exerciseFormationState = createFormationState(lowCountries.theatre, lowCountries.formations);
  let runtime = createSimulationRuntime<ExerciseWorld>({
    formations: exerciseFormationState,
    operations: createOperationState(),
    supply: lowCountries.supply,
    supplyClasses: lowCountries.supplyClasses,
    combat: createCombatState(),
    occupation: createProvinceControlState(lowCountries.theatre),
  });

  const formations = () => runtime.world.data.formations.formations;
  const selectedFormation = () =>
    formations().find((formation) => formation.id === selectedFormationId);
  const currentTheatre = () =>
    getControlledTheatre(lowCountries.theatre, runtime.world.data.occupation);

  const stepWorld = (world: ExerciseWorld, nextTick: number): ExerciseWorld => {
    const classFormationInputs = world.formations.formations.map((formation) => ({
      id: formation.id,
      factionId: formation.factionId,
      provinceId: formation.provinceId,
      personnel: formation.personnel,
      unitType: formation.unitType,
    }));
    const supply = stepSupplyNetwork(
      world.supply,
      world.formations.formations,
      nextTick,
      world.supplyClasses.shipments,
    );
    const supplyClasses = stepSupplyCommodities(
      world.supplyClasses,
      supply,
      classFormationInputs,
      nextTick,
    );
    const movementReports = mergeSupplyClassMovementReports(
      supply.reports,
      supplyClasses.reports,
    );
    const theatre = getControlledTheatre(lowCountries.theatre, world.occupation);
    const movedFormations = stepInfantryFormations(
      world.formations,
      theatre,
      movementReports,
    );
    const combatStep = stepCombat(
      movedFormations,
      theatre,
      supply,
      supplyClasses,
      world.combat,
      nextTick,
    );
    const occupationStep = stepOccupation(
      world.occupation,
      lowCountries.theatre,
      combatStep.formations,
      supply,
      combatStep.supplyClasses,
      nextTick,
    );
    return {
      ...world,
      occupation: occupationStep.control,
      supply: occupationStep.supply,
      supplyClasses: occupationStep.supplyClasses,
      formations: occupationStep.formations,
      combat: combatStep.combat,
    };
  };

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
  const attackTargetSelect = root.querySelector<HTMLSelectElement>("[data-attack-target]");
  const attackButton = root.querySelector<HTMLButtonElement>("[data-attack]");
  const combatReportElement = root.querySelector<HTMLElement>("[data-combat-report]");
  const occupationButton = root.querySelector<HTMLButtonElement>("[data-occupy-sector]");
  const occupationStatusElement = root.querySelector<HTMLElement>("[data-occupation-status]");
  const holdButton = root.querySelector<HTMLButtonElement>("[data-hold]");
  const commandMessageElement = root.querySelector<HTMLElement>("[data-command-message]");
  const simTickElement = root.querySelector<HTMLElement>("[data-sim-tick]");
  const planInstructionElement = root.querySelector<HTMLElement>("[data-plan-instruction]");
  const confirmPlanButton = root.querySelector<HTMLButtonElement>("[data-confirm-plan]");
  const operationListElement = root.querySelector<HTMLOListElement>("[data-operation-list]");
  const planAssignmentListElement = root.querySelector<HTMLElement>("[data-plan-assignments]");
  const fallbackParentSelect = root.querySelector<HTMLSelectElement>("[data-fallback-parent]");
  const fallbackParentWrap = root.querySelector<HTMLElement>("[data-fallback-parent-wrap]");
  const supplyPrioritySelect = root.querySelector<HTMLSelectElement>("[data-supply-priority]");
  const supplyCoverageElement = root.querySelector<HTMLElement>("[data-supply-coverage]");
  const supplyReadinessElement = root.querySelector<HTMLElement>("[data-supply-readiness]");
  const supplyReserveElement = root.querySelector<HTMLElement>("[data-supply-reserve]");
  const supplyTrafficElement = root.querySelector<HTMLElement>("[data-supply-traffic]");
  const foodSupplyElement = root.querySelector<HTMLElement>("[data-food-supply]");
  const ammunitionSupplyElement = root.querySelector<HTMLElement>("[data-ammunition-supply]");
  const fuelSupplyElement = root.querySelector<HTMLElement>("[data-fuel-supply]");
  const engineeringPointsElement = root.querySelector<HTMLElement>("[data-engineering-points]");
  const depotBuildTargetSelect = root.querySelector<HTMLSelectElement>("[data-depot-build-target]");
  const depotRelocateTargetSelect = root.querySelector<HTMLSelectElement>("[data-depot-relocate-target]");
  const depotSourceSelect = root.querySelector<HTMLSelectElement>("[data-depot-source]");
  const repairRouteSelect = root.querySelector<HTMLSelectElement>("[data-repair-route]");
  const convoySecurityRouteSelect = root.querySelector<HTMLSelectElement>("[data-convoy-security-route]");
  const convoySecurityLevelSelect = root.querySelector<HTMLSelectElement>("[data-convoy-security-level]");
  const assignConvoySecurityButton = root.querySelector<HTMLButtonElement>("[data-assign-convoy-security]");
  const convoyRaidReportElement = root.querySelector<HTMLElement>("[data-convoy-raid-report]");
  const buildDepotButton = root.querySelector<HTMLButtonElement>("[data-build-depot]");
  const relocateDepotButton = root.querySelector<HTMLButtonElement>("[data-relocate-depot]");
  const repairRouteButton = root.querySelector<HTMLButtonElement>("[data-repair-route-button]");

  const refreshCommandPanel = () => {
    const formation = selectedFormation();
    const theatre = currentTheatre();
    const selectedName = root.querySelector<HTMLElement>("[data-selected-name]");
    const orderState = root.querySelector<HTMLElement>("[data-order-state]");
    const personnel = root.querySelector<HTMLElement>("[data-personnel]");
    const organisation = root.querySelector<HTMLElement>("[data-organisation]");
    const entrenchment = root.querySelector<HTMLElement>("[data-entrenchment]");

    if (formation) {
      const faction = lowCountries.theatre.factions.find((item) => item.id === formation.factionId);
      const province = theatre.provinces.find((item) => item.id === formation.provinceId);
      const currentOrder = formation.order;
      const occupationOrder = runtime.world.data.occupation.orders.find((order) =>
        order.formationId === formation.id,
      );
      if (selectedName) selectedName.textContent = `${faction?.name ?? formation.factionId} · ${formation.unitType === "artillery" ? "Field artillery" : "Infantry"}`;
      if (personnel) personnel.textContent = `${formation.personnel.toLocaleString("en-US")} / ${formation.maximumPersonnel.toLocaleString("en-US")}`;
      if (organisation) organisation.textContent = `${formation.organisation}%`;
      if (entrenchment) entrenchment.textContent = `${formation.entrenchmentPercent ?? 0}%`;
      if (orderState) {
        orderState.textContent = occupationOrder
          ? "OCCUPYING · " + (theatre.provinces.find((item) => item.id === occupationOrder.targetProvinceId)?.name ?? occupationOrder.targetProvinceId) +
            " · " + occupationOrder.progressTicks + "/" + 4
          : currentOrder.type === "advance"
          ? `ADVANCING · ${theatre.provinces.find((item) => item.id === currentOrder.destinationProvinceId)?.name ?? "unknown sector"}`
          : currentOrder.type === "retreat"
            ? `WITHDRAWING · ${theatre.provinces.find((item) => item.id === currentOrder.provincePathIds[currentOrder.currentPathIndex + 1])?.name ?? "rear sector"}`
            : currentOrder.type === "attack"
              ? `PREPARING ASSAULT · ${theatre.provinces.find((item) => item.id === currentOrder.targetProvinceId)?.name ?? "enemy sector"} · ${currentOrder.preparationTicks}/4`
              : `HOLDING · ${province?.name ?? "unknown sector"}`;
      }

      if (targetSelect) {
        const previousTarget = targetSelect.value;
        const adjacentFriendly = province
          ? province.neighbourIds.filter((id) =>
              theatre.provinces.some((item) =>
                item.id === id && item.ownerId === formation.factionId,
              ),
            )
          : [];
        targetSelect.replaceChildren();
        for (const provinceId of adjacentFriendly) {
          const item = theatre.provinces.find((candidate) => candidate.id === provinceId);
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
      if (advanceButton) advanceButton.disabled = !targetSelect || targetSelect.disabled ||
        formation.order.type !== "hold" || formation.movementProgressTicks !== 0 || Boolean(occupationOrder);

      if (attackTargetSelect) {
        const previousAttackTarget = attackTargetSelect.value;
        const adjacentHostile = province
          ? province.neighbourIds.filter((id) =>
              theatre.provinces.some((item) =>
                item.id === id && item.ownerId !== formation.factionId,
              ),
            )
          : [];
        attackTargetSelect.replaceChildren();
        for (const provinceId of adjacentHostile) {
          const target = theatre.provinces.find((item) => item.id === provinceId);
          if (!target) continue;
          const option = document.createElement("option");
          option.value = target.id;
          option.textContent = target.name;
          attackTargetSelect.append(option);
        }
        if (adjacentHostile.includes(previousAttackTarget)) {
          attackTargetSelect.value = previousAttackTarget;
        } else if (currentOrder.type === "attack" && adjacentHostile.includes(currentOrder.targetProvinceId)) {
          attackTargetSelect.value = currentOrder.targetProvinceId;
        }
        attackTargetSelect.disabled = formation.unitType !== "infantry" || adjacentHostile.length === 0 ||
          formation.order.type !== "hold" || formation.movementProgressTicks !== 0 || Boolean(occupationOrder);
      }
      if (attackButton) attackButton.disabled = !attackTargetSelect || attackTargetSelect.disabled ||
        !attackTargetSelect.value;
      if (holdButton) holdButton.disabled = (formation.order.type === "hold" &&
        formation.movementProgressTicks === 0) || Boolean(occupationOrder);

      const supplyReport = runtime.world.data.supply.reports[formation.id];
      if (supplyCoverageElement) {
        supplyCoverageElement.textContent = supplyReport
          ? supplyReport.coveragePercent + "% · " + supplyReport.deliveredUnits + "/" + supplyReport.requestedUnits
          : "AWAITING FIRST TICK";
      }
      if (supplyReadinessElement) {
        supplyReadinessElement.textContent = supplyReport ? supplyReport.readinessPercent + "%" : "—";
      }
      if (supplyReserveElement) {
        supplyReserveElement.textContent = supplyReport
          ? supplyReport.reserveUnits.toLocaleString("en-US") + " general"
          : "—";
      }
      const classReport = runtime.world.data.supplyClasses.reports[formation.id];
      const formatClassCoverage = (commodity: "food" | "ammunition" | "fuel") => {
        const status = classReport?.byCommodity[commodity];
        return status
          ? status.coveragePercent + "% · " + status.delivered + "/" + status.requested
          : "—";
      };
      if (foodSupplyElement) foodSupplyElement.textContent = formatClassCoverage("food");
      if (ammunitionSupplyElement) ammunitionSupplyElement.textContent = formatClassCoverage("ammunition");
      if (fuelSupplyElement) fuelSupplyElement.textContent = formatClassCoverage("fuel");
      if (supplyPrioritySelect) {
        supplyPrioritySelect.value = String(getFormationSupplyPriority(runtime.world.data.supply, formation.id));
      }
      if (supplyTrafficElement) {
        const generalActive = runtime.world.data.supply.shipments.filter((shipment) =>
          shipment.factionId === formation.factionId,
        );
        const classActive = runtime.world.data.supplyClasses.shipments.filter((shipment) =>
          shipment.factionId === formation.factionId,
        );
        const totalActive = generalActive.length + classActive.length;
        const units = [...generalActive, ...classActive]
          .reduce((sum, shipment) => sum + shipment.amount, 0);
        supplyTrafficElement.textContent = totalActive + " convoy(s) in transit · " +
          units.toLocaleString("en-US") + " units";
      }
      if (combatReportElement) {
        const latest = [...runtime.world.data.combat.reports].reverse().find((report) =>
          report.attackerFormationIds.includes(formation.id) ||
          report.defenderFormationIds.includes(formation.id) ||
          report.attackerArtilleryFormationIds.includes(formation.id) ||
          report.defenderArtilleryFormationIds.includes(formation.id),
        );
        if (latest) {
          const target = theatre.provinces.find((item) => item.id === latest.targetProvinceId);
          const outcome = latest.outcome === "attacker-advantage" ? "ATTACKERS GAINED THE ADVANTAGE"
            : latest.outcome === "defender-holds" ? "DEFENDERS HELD THE SECTOR"
            : "NO ORGANIZED DEFENCE";
          combatReportElement.textContent = outcome + " · " + (target?.name ?? latest.targetProvinceId) +
            " · LOSSES " + latest.attackerLosses + " / " + latest.defenderLosses +
            " · AMMO SPENT " + latest.attackerAmmunitionExpended + " / " +
            latest.defenderAmmunitionExpended +
            " · LINE " + latest.attackerPersonnelEngaged + "/" + latest.defenderPersonnelEngaged +
            " OF " + latest.frontageCapacity +
            " · DEFENDER DIG-IN " + latest.defenderEntrenchmentPercent + "%" +
            " · " + latest.causes.join(" ");
        } else {
          combatReportElement.textContent = "NO ENGAGEMENT REPORTED";
        }
      }

      const availableOccupationTarget = getAvailableOccupationTarget(
        runtime.world.data.occupation,
        currentTheatre(),
        runtime.world.data.formations,
        runtime.world.data.combat,
        runtime.world.data.supply,
        runtime.world.data.supplyClasses,
        formation.id,
      );
      if (occupationButton) {
        occupationButton.disabled = Boolean(occupationOrder) || !availableOccupationTarget;
        occupationButton.textContent = occupationOrder
          ? "Occupation underway"
          : "Begin occupation";
      }
      if (occupationStatusElement) {
        if (occupationOrder) {
          occupationStatusElement.textContent =
            (theatre.provinces.find((item) => item.id === occupationOrder.targetProvinceId)?.name ?? occupationOrder.targetProvinceId) +
            " · " + occupationOrder.progressTicks + "/4 fixed ticks";
        } else {
          const latestEvent = [...runtime.world.data.occupation.events].reverse().find((event) =>
            event.formationId === formation.id,
          );
          occupationStatusElement.textContent = latestEvent
            ? latestEvent.status.toUpperCase() + " · " +
              (theatre.provinces.find((item) => item.id === latestEvent.targetProvinceId)?.name ?? latestEvent.targetProvinceId) +
              " · " + latestEvent.reason
            : availableOccupationTarget
              ? "SECTOR CLEARED · occupation may begin"
              : "No cleared adjacent sector available";
        }
      }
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
    const eligibleFallbackPlans = runtime.world.data.operations.plans.filter((plan) =>
      plan.kind === "defensive-line" &&
      !runtime.world.data.operations.plans.some((candidate) =>
        candidate.kind === "fallback-line" && candidate.fallbackForPlanId === plan.id,
      ),
    );
    if (fallbackParentSelect) {
      const previous = fallbackParentPlanId;
      fallbackParentSelect.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Choose defensive front";
      fallbackParentSelect.append(placeholder);
      for (const plan of eligibleFallbackPlans) {
        const option = document.createElement("option");
        option.value = plan.id;
        const names = plan.provincePathIds.map((id) =>
          theatre.provinces.find((province) => province.id === id)?.name ?? id,
        );
        option.textContent = `${plan.id} · ${names.join(" → ")}`;
        fallbackParentSelect.append(option);
      }
      fallbackParentSelect.value = previous && eligibleFallbackPlans.some((plan) => plan.id === previous)
        ? previous
        : "";
      fallbackParentSelect.disabled = eligibleFallbackPlans.length === 0;
      if (fallbackParentPlanId && fallbackParentSelect.value !== fallbackParentPlanId) {
        fallbackParentPlanId = null;
      }
    }
    if (fallbackParentWrap) fallbackParentWrap.hidden = planToolKind !== "fallback-line";

    const supplyState = runtime.world.data.supply;
    const factionId = formation?.factionId ?? "";
    const engineeringPoints = supplyState.engineeringPointsByFaction[factionId] ?? 0;
    if (engineeringPointsElement) {
      engineeringPointsElement.textContent = factionId
        ? "ENGINEERING · " + engineeringPoints + " pts"
        : "ENGINEERING · —";
    }
    const buildableProvinces = factionId
      ? getBuildableDepotProvinceIds(supplyState, currentTheatre(), factionId)
      : [];
    const previousBuildTarget = depotBuildTargetSelect?.value ?? "";
    if (depotBuildTargetSelect) {
      depotBuildTargetSelect.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Choose forward sector";
      depotBuildTargetSelect.append(placeholder);
      for (const provinceId of buildableProvinces) {
        const provinceName = theatre.provinces.find((item) => item.id === provinceId)?.name ?? provinceId;
        const option = document.createElement("option");
        option.value = provinceId;
        option.textContent = provinceName;
        depotBuildTargetSelect.append(option);
      }
      depotBuildTargetSelect.value = buildableProvinces.includes(previousBuildTarget)
        ? previousBuildTarget
        : "";
    }

    const factionDepots = supplyState.nodes
      .filter((node) => node.factionId === factionId && node.kind === "depot")
      .sort((left, right) => left.id.localeCompare(right.id));
    const previousDepot = depotSourceSelect?.value ?? "";
    if (depotSourceSelect) {
      depotSourceSelect.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Choose forward depot";
      depotSourceSelect.append(placeholder);
      for (const depot of factionDepots) {
        const option = document.createElement("option");
        option.value = depot.id;
        option.textContent = depot.id + " · " +
          (theatre.provinces.find((item) => item.id === depot.provinceId)?.name ?? depot.provinceId);
        depotSourceSelect.append(option);
      }
      depotSourceSelect.value = factionDepots.some((depot) => depot.id === previousDepot)
        ? previousDepot
        : "";
    }
    const selectedDepotId = depotSourceSelect?.value ?? "";
    const relocationProvinces = selectedDepotId
      ? buildableProvinces.filter((provinceId) =>
          getAdjacentSupplyNodeIds(supplyState, currentTheatre(), provinceId, factionId)
            .some((nodeId) => nodeId !== selectedDepotId),
        )
      : [];
    const previousRelocationTarget = depotRelocateTargetSelect?.value ?? "";
    if (depotRelocateTargetSelect) {
      depotRelocateTargetSelect.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Choose new depot site";
      depotRelocateTargetSelect.append(placeholder);
      for (const provinceId of relocationProvinces) {
        const provinceName = theatre.provinces.find((item) => item.id === provinceId)?.name ?? provinceId;
        const option = document.createElement("option");
        option.value = provinceId;
        option.textContent = provinceName;
        depotRelocateTargetSelect.append(option);
      }
      depotRelocateTargetSelect.value = relocationProvinces.includes(previousRelocationTarget)
        ? previousRelocationTarget
        : "";
    }

    const repairableEdges = supplyState.edges.filter((edge) => {
      if (edge.damagePercent <= 0) return false;
      const from = supplyState.nodes.find((node) => node.id === edge.fromNodeId);
      const to = supplyState.nodes.find((node) => node.id === edge.toNodeId);
      return Boolean(from && to && from.factionId === factionId && to.factionId === factionId);
    }).sort((left, right) => left.id.localeCompare(right.id));
    const previousRepair = repairRouteSelect?.value ?? "";
    if (repairRouteSelect) {
      repairRouteSelect.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Choose damaged route";
      repairRouteSelect.append(placeholder);
      for (const edge of repairableEdges) {
        const from = supplyState.nodes.find((node) => node.id === edge.fromNodeId);
        const to = supplyState.nodes.find((node) => node.id === edge.toNodeId);
        const fromName = theatre.provinces.find((item) => item.id === from?.provinceId)?.name ?? edge.fromNodeId;
        const toName = theatre.provinces.find((item) => item.id === to?.provinceId)?.name ?? edge.toNodeId;
        const option = document.createElement("option");
        option.value = edge.id;
        option.textContent = edge.mode.toUpperCase() + " · " + fromName + "–" + toName +
          " · " + edge.damagePercent + "% damaged";
        repairRouteSelect.append(option);
      }
      repairRouteSelect.value = repairableEdges.some((edge) => edge.id === previousRepair)
        ? previousRepair
        : "";
    }

    const escortableEdges = supplyState.edges
      .filter((edge) => {
        const from = supplyState.nodes.find((node) => node.id === edge.fromNodeId);
        const to = supplyState.nodes.find((node) => node.id === edge.toNodeId);
        return Boolean(from && to && from.factionId === factionId && to.factionId === factionId);
      })
      .sort((left, right) => left.id.localeCompare(right.id));
    const previousSecurityRoute = convoySecurityRouteSelect?.value ?? "";
    if (convoySecurityRouteSelect) {
      convoySecurityRouteSelect.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Choose route to escort";
      convoySecurityRouteSelect.append(placeholder);
      for (const edge of escortableEdges) {
        const from = supplyState.nodes.find((node) => node.id === edge.fromNodeId);
        const to = supplyState.nodes.find((node) => node.id === edge.toNodeId);
        const fromName = theatre.provinces.find((item) => item.id === from?.provinceId)?.name ?? edge.fromNodeId;
        const toName = theatre.provinces.find((item) => item.id === to?.provinceId)?.name ?? edge.toNodeId;
        const option = document.createElement("option");
        option.value = edge.id;
        option.textContent = edge.mode.toUpperCase() + " · " + fromName + "–" + toName +
          " · raid risk " + getSupplyEdgeRaidRisk(edge) + "%";
        convoySecurityRouteSelect.append(option);
      }
      convoySecurityRouteSelect.value = escortableEdges.some((edge) => edge.id === previousSecurityRoute)
        ? previousSecurityRoute
        : "";
    }
    if (assignConvoySecurityButton) {
      assignConvoySecurityButton.disabled = !formation || !convoySecurityRouteSelect?.value ||
        !convoySecurityLevelSelect;
    }

    if (convoyRaidReportElement) {
      const events = [
        ...supplyState.raidEvents,
        ...runtime.world.data.supplyClasses.raidEvents,
      ].filter((event) => {
        const edge = supplyState.edges.find((item) => item.id === event.edgeId);
        const source = edge ? supplyState.nodes.find((node) => node.id === edge.fromNodeId) : undefined;
        return Boolean(source && source.factionId === factionId);
      }).sort((left, right) => right.tick - left.tick || right.id.localeCompare(left.id));
      const latest = events[0];
      if (latest) {
        const edge = supplyState.edges.find((item) => item.id === latest.edgeId);
        const from = supplyState.nodes.find((node) => node.id === edge?.fromNodeId);
        const to = supplyState.nodes.find((node) => node.id === edge?.toNodeId);
        const fromName = theatre.provinces.find((item) => item.id === from?.provinceId)?.name ?? latest.edgeId;
        const toName = theatre.provinces.find((item) => item.id === to?.provinceId)?.name ?? "";
        convoyRaidReportElement.textContent = latest.cargoKind.toUpperCase() +
          " CONVOY HIT · " + latest.lostUnits + " units lost · " +
          fromName + "–" + toName + " · TICK " + latest.tick;
      } else {
        convoyRaidReportElement.textContent = "NO REPORTED CONVOY LOSSES";
      }
    }

    if (buildDepotButton) {
      buildDepotButton.disabled = !formation || !depotBuildTargetSelect?.value ||
        engineeringPoints < FORWARD_DEPOT_BUILD_COST;
    }
    if (relocateDepotButton) {
      relocateDepotButton.disabled = !formation || !selectedDepotId ||
        !depotRelocateTargetSelect?.value ||
        engineeringPoints < FORWARD_DEPOT_RELOCATION_COST;
    }
    if (repairRouteButton) {
      repairRouteButton.disabled = !formation || !repairRouteSelect?.value ||
        engineeringPoints < SUPPLY_EDGE_REPAIR_COST;
    }

    const draftEndpointId = draftProvincePath?.[draftProvincePath.length - 1];
    const draftEndpoint = draftEndpointId
      ? theatre.provinces.find((province) => province.id === draftEndpointId)
      : undefined;
    const offensiveEndpointReady = planToolKind !== "offensive-axis" ||
      Boolean(formation && draftEndpoint && draftEndpoint.ownerId !== formation.factionId);
    const anchorStillAtStart = Boolean(formation && draftProvincePath?.[0] === formation.provinceId);
    const assignedUnits = selectedPlanFormationIds.map((id) =>
      formations().find((unit) => unit.id === id),
    );
    let assignmentsValid = false;
    if (formation && planToolKind === "fallback-line") {
      const parent = runtime.world.data.operations.plans.find((plan) =>
        plan.id === fallbackParentPlanId && plan.kind === "defensive-line",
      );
      const parentAssignments = new Map(parent?.formationAssignments.map((assignment) =>
        [assignment.formationId, assignment],
      ) ?? []);
      const alreadyLinked = runtime.world.data.operations.plans.some((plan) =>
        plan.kind === "fallback-line" && plan.fallbackForPlanId === fallbackParentPlanId,
      );
      const frontSectors = new Set(parent?.formationAssignments.map((assignment) => assignment.provinceId) ?? []);
      const availableRearSectors = draftProvincePath?.slice(1).filter((provinceId) => !frontSectors.has(provinceId)).length ?? 0;
      assignmentsValid = Boolean(parent && parent.factionId === formation.factionId &&
        !alreadyLinked && selectedPlanFormationIds.includes(formation.id) &&
        assignedUnits.length > 0 &&
        assignedUnits.every((unit) => {
          if (!unit || unit.factionId !== formation.factionId) return false;
          const assignment = parentAssignments.get(unit.id);
          return Boolean(
            assignment &&
            assignment.provinceId === unit.provinceId &&
            unit.order.type === "hold" &&
            unit.movementProgressTicks === 0,
          );
        }) &&
        selectedPlanFormationIds.length <= availableRearSectors);
    } else if (formation && draftProvincePath && planToolKind) {
      const reservedFormationIds = new Set(runtime.world.data.operations.plans.flatMap((plan) =>
        plan.formationAssignments.map((assignment) => assignment.formationId),
      ));
      const assignedSectors = assignedUnits.map((unit) => unit?.provinceId);
      assignmentsValid = Boolean(
        assignedUnits.length > 0 &&
        assignedUnits.every((unit) => Boolean(
          unit && unit.factionId === formation.factionId &&
          draftProvincePath!.includes(unit.provinceId) &&
          theatre.provinces.some((province) =>
            province.id === unit.provinceId && province.ownerId === formation.factionId,
          ) &&
          !reservedFormationIds.has(unit.id),
        )) &&
        new Set(assignedSectors).size === assignedSectors.length,
      );
    }
    const planReady = Boolean(planToolKind && draftProvincePath && draftProvincePath.length >= 2 &&
      drawingPlanPointerId === null && offensiveEndpointReady && anchorStillAtStart && assignmentsValid);
    if (confirmPlanButton) confirmPlanButton.disabled = !planReady;
    if (planInstructionElement) {
      if (!planToolKind) {
        planInstructionElement.textContent = "Choose a plan type. Drag from the selected formation marker to trace adjacent provinces.";
      } else if (drawingPlanPointerId !== null) {
        const label = planToolKind === "defensive-line" ? "defensive line"
          : planToolKind === "offensive-axis" ? "offensive axis" : "fallback withdrawal line";
        planInstructionElement.textContent = `Drawing ${label} · ${draftProvincePath?.length ?? 1} sectors`;
      } else if (planReady) {
        const label = planToolKind === "fallback-line" ? "withdrawal link(s)" : "regiment(s) assigned";
        planInstructionElement.textContent = `${selectedPlanFormationIds.length} ${label} · ${draftProvincePath?.map((id) => theatre.provinces.find((item) => item.id === id)?.name ?? id).join(" → ")}`;
      } else if (planToolKind === "fallback-line") {
        planInstructionElement.textContent = "Trace a friendly fallback line behind the selected front. Each regiment will receive a distinct reachable rear sector.";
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
        const fallbackParent = planToolKind === "fallback-line"
          ? runtime.world.data.operations.plans.find((plan) =>
              plan.id === fallbackParentPlanId && plan.kind === "defensive-line",
            )
          : undefined;
        const heading = document.createElement("p");
        heading.className = "plan-assignment-heading";
        heading.textContent = planToolKind === "fallback-line"
          ? "SELECT REGIMENTS FROM THE MAIN FRONT"
          : "ASSIGN REGIMENTS TO OCCUPIED SECTORS";
        planAssignmentListElement.append(heading);

        const routeOrder = new Map(draftProvincePath.map((provinceId, index) => [provinceId, index]));
        let roster: ReturnType<typeof formations>;
        if (planToolKind === "fallback-line" && fallbackParent) {
          roster = fallbackParent.formationAssignments
            .map((assignment) => formations().find((unit) => unit.id === assignment.formationId))
            .filter((unit): unit is NonNullable<typeof unit> => unit !== undefined);
        } else {
          const friendlyRoute = new Set(draftProvincePath.filter((provinceId) =>
            theatre.provinces.some((province) => province.id === provinceId && province.ownerId === anchor.factionId),
          ));
          roster = formations()
            .filter((unit) => unit.factionId === anchor.factionId && friendlyRoute.has(unit.provinceId))
            .sort((left, right) =>
              (routeOrder.get(left.provinceId) ?? 0) - (routeOrder.get(right.provinceId) ?? 0) ||
              left.id.localeCompare(right.id),
            );
        }
        if (planToolKind !== "fallback-line") {
          roster = [
            ...roster.filter((unit) => unit.id === anchor.id),
            ...roster.filter((unit) => unit.id !== anchor.id),
          ];
        }
        const occupiedSectors = new Set<string>();
        const parentAssignments = new Map(fallbackParent?.formationAssignments.map((assignment) =>
          [assignment.formationId, assignment],
        ) ?? []);
        const reserved = new Set(runtime.world.data.operations.plans.flatMap((plan) =>
          plan.formationAssignments.map((assignment) => assignment.formationId),
        ));
        for (const unit of roster) {
          const checked = selectedPlanFormationIds.includes(unit.id);
          const sourceProvinceId = planToolKind === "fallback-line"
            ? parentAssignments.get(unit.id)?.provinceId ?? unit.provinceId
            : unit.provinceId;
          const sectorAlreadyUsed = occupiedSectors.has(sourceProvinceId);
          if (checked && !sectorAlreadyUsed) occupiedSectors.add(sourceProvinceId);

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
            checkbox.disabled = planToolKind === "fallback-line"
              ? !checked && (sourceProvinceId !== unit.provinceId || unit.order.type !== "hold" || unit.movementProgressTicks !== 0)
              : reserved.has(unit.id) || (!checked && sectorAlreadyUsed);
            label.append(checkbox);
          }
          const provinceName = theatre.provinces.find((province) => province.id === sourceProvinceId)?.name ?? sourceProvinceId;
          const name = document.createElement("span");
          name.textContent = planToolKind === "fallback-line"
            ? `${unit.id} · FROM ${provinceName}`
            : `${unit.id} · ${provinceName}`;
          label.append(name);
          planAssignmentListElement.append(label);
        }
        if (roster.length <= 1) {
          const note = document.createElement("p");
          note.className = "plan-assignment-note";
          note.textContent = planToolKind === "fallback-line"
            ? "This front has no additional assigned regiments."
            : "No other friendly formation currently occupies a sector on this route.";
          planAssignmentListElement.append(note);
        }
        if (planToolKind === "fallback-line") {
          const note = document.createElement("p");
          note.className = "plan-assignment-note";
          note.textContent = "The main-front assignment is retained. Confirming records withdrawal paths; it does not move the regiment.";
          planAssignmentListElement.append(note);
        } else {
          const unavailable = selectedPlanFormationIds.filter((id) => !roster.some((unit) => unit.id === id));
          if (unavailable.length > 0) {
            const note = document.createElement("p");
            note.className = "plan-assignment-note";
            note.textContent = `Moved off route: ${unavailable.join(", ")}. Redraw the route before confirming.`;
            planAssignmentListElement.append(note);
          }
        }
      } else {
        planAssignmentListElement.hidden = true;
      }
    }

    if (operationListElement) {
      const items = runtime.world.data.operations.plans.map((plan) => {
        const item = document.createElement("li");
        const pathNames = plan.provincePathIds.map((id) =>
          theatre.provinces.find((province) => province.id === id)?.name ?? id,
        );
        const prefix = plan.kind === "defensive-line" ? "DEFENCE"
          : plan.kind === "offensive-axis" ? "AXIS" : `FALLBACK · FOR ${plan.fallbackForPlanId ?? "FRONT"}`;
        const heading = document.createElement("span");
        heading.className = "operation-list-heading";
        heading.textContent = `${prefix} · ${pathNames.join(" → ")}`;
        item.append(heading);
        const roster = document.createElement("div");
        roster.className = "plan-roster";
        const rows = plan.kind === "fallback-line"
          ? plan.withdrawalLinks.map((link) => ({
              formationId: link.formationId,
              fromProvinceId: link.fromProvinceId,
              toProvinceId: link.toProvinceId,
              routeProvinceIds: link.provincePathIds,
            }))
          : plan.formationAssignments.map((assignment) => ({
              formationId: assignment.formationId,
              fromProvinceId: assignment.provinceId,
              toProvinceId: assignment.provinceId,
              routeProvinceIds: [] as readonly string[],
            }));
        for (const assignment of rows) {
          const row = document.createElement("div");
          row.className = "plan-roster-row";
          const unit = document.createElement("span");
          const fromName = theatre.provinces.find((province) => province.id === assignment.fromProvinceId)?.name ?? assignment.fromProvinceId;
          const toName = theatre.provinces.find((province) => province.id === assignment.toProvinceId)?.name ?? assignment.toProvinceId;
          unit.textContent = plan.kind === "fallback-line"
            ? `${assignment.formationId} · ${fromName} → ${toName}`
            : `${assignment.formationId} · ${fromName}`;
          if (plan.kind === "fallback-line") {
            unit.title = assignment.routeProvinceIds.join(" → ");
          }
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
        if (plan.kind === "fallback-line") {
          const execute = document.createElement("button");
          execute.type = "button";
          execute.dataset.executeFallbackPlan = plan.id;
          execute.textContent = "Execute withdrawal";
          execute.disabled = plan.withdrawalLinks.length === 0;
          execute.title = "Withdraw every linked regiment if its route, reserves and readiness are valid.";
          item.append(execute);
        }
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

  fallbackParentSelect?.addEventListener("change", () => {
    fallbackParentPlanId = fallbackParentSelect.value || null;
    const parent = runtime.world.data.operations.plans.find((plan) =>
      plan.id === fallbackParentPlanId && plan.kind === "defensive-line",
    );
    const eligibleAssignments = parent
      ? parent.formationAssignments.filter((assignment) =>
          formations().some((unit) =>
            unit.id === assignment.formationId &&
            unit.factionId === parent.factionId &&
            unit.provinceId === assignment.provinceId &&
            unit.order.type === "hold" &&
            unit.movementProgressTicks === 0,
          ),
        )
      : [];
    const firstAssignment = eligibleAssignments[0];
    if (!parent || !firstAssignment) {
      selectedPlanFormationIds = [];
      commandMessage = "That front has no regiments holding their assigned sectors.";
      refreshCommandPanel();
      return;
    }
    selectedFormationId = firstAssignment.formationId;
    selectedPlanFormationIds = eligibleAssignments.map((assignment) => assignment.formationId);
    draftProvincePath = null;
    refreshCommandPanel();
    dirty = true;
  });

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
    if (!(target instanceof HTMLButtonElement)) return;
    if (target.dataset.executeFallbackPlan) {
      try {
        const result = issueFallbackRetreats(
          runtime.world.data.formations,
          currentTheatre(),
          runtime.world.data.operations,
          runtime.world.data.supply,
          runtime.world.data.supplyClasses,
          target.dataset.executeFallbackPlan,
        );
        runtime = {
          ...runtime,
          world: createWorldState({
            ...runtime.world.data,
            formations: result.formations,
            operations: result.operations,
          }, runtime.world.tick),
        };
        commandMessage = "Withdrawal ordered for " + result.formationIds.length +
          " regiment(s). Main-front assignments released; movement follows the validated rear route.";
        refreshCommandPanel();
        dirty = true;
      } catch (error) {
        commandMessage = error instanceof Error ? error.message : "Withdrawal could not be executed.";
        refreshCommandPanel();
      }
      return;
    }
    if (!target.dataset.removeOperationPlan || !target.dataset.removePlanFormation) return;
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
    fallbackParentPlanId = null;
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
    fallbackParentPlanId = null;
    drawingPlanPointerId = null;
    canvas.style.cursor = "grab";
    commandMessage = "Plan cancelled.";
    refreshCommandPanel();
    dirty = true;
  };

  root.querySelectorAll<HTMLButtonElement>("[data-plan-kind]").forEach((button) => {
    button.addEventListener("click", () => {
      const kind = button.dataset.planKind;
      if (kind !== "defensive-line" && kind !== "offensive-axis" && kind !== "fallback-line") return;
      planToolKind = kind;
      fallbackParentPlanId = null;
      if (kind === "fallback-line") {
        const eligible = runtime.world.data.operations.plans.filter((plan) =>
          plan.kind === "defensive-line" &&
          !runtime.world.data.operations.plans.some((candidate) =>
            candidate.kind === "fallback-line" && candidate.fallbackForPlanId === plan.id,
          ),
        );
        const parent = eligible[0];
        const eligibleAssignments = parent
          ? parent.formationAssignments.filter((assignment) =>
              formations().some((unit) =>
                unit.id === assignment.formationId &&
                unit.factionId === parent.factionId &&
                unit.provinceId === assignment.provinceId &&
                unit.order.type === "hold" &&
                unit.movementProgressTicks === 0,
              ),
            )
          : [];
        const anchorAssignment = eligibleAssignments[0];
        if (!parent || !anchorAssignment) {
          planToolKind = null;
          commandMessage = "Create a defensive line with regiments holding their assigned sectors before planning its fallback.";
          refreshCommandPanel();
          return;
        }
        fallbackParentPlanId = parent.id;
        selectedFormationId = anchorAssignment.formationId;
        selectedPlanFormationIds = eligibleAssignments.map((assignment) => assignment.formationId);
      } else {
        selectedPlanFormationIds = selectedFormationId ? [selectedFormationId] : [];
      }
      canvas.style.cursor = "crosshair";
      draftProvincePath = null;
      drawingPlanPointerId = null;
      commandMessage = kind === "defensive-line"
        ? "Draw a defensive line through friendly sectors."
        : kind === "offensive-axis"
          ? "Draw an offensive axis to the first enemy sector."
          : "Draw a friendly withdrawal route behind the selected defensive front.";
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
        currentTheatre(),
        runtime.world.data.formations,
        {
          kind: planToolKind,
          anchorFormationId: formation.id,
          formationIds: selectedPlanFormationIds,
          provincePathIds: draftProvincePath,
          createdAtTick: runtime.world.tick,
          fallbackForPlanId: planToolKind === "fallback-line" ? fallbackParentPlanId ?? undefined : undefined,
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
        : planToolKind === "offensive-axis"
          ? `Offensive axis assigned to ${assignedCount} regiment(s). No attack has been launched.`
          : `Fallback line linked to ${assignedCount} regiment(s). Main-front assignments are retained; no movement is issued.`;
      planToolKind = null;
      draftProvincePath = null;
      selectedPlanFormationIds = [];
      fallbackParentPlanId = null;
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

  buildDepotButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    const provinceId = depotBuildTargetSelect?.value;
    if (!formation || !provinceId) return;
    try {
      const connectedNodeId = getAdjacentSupplyNodeIds(
        runtime.world.data.supply, currentTheatre(), provinceId, formation.factionId,
      )[0];
      if (!connectedNodeId) throw new Error("No friendly supply node borders that sector.");
      let sequence = 1;
      let depotId = "forward-depot-" + provinceId + "-" + sequence;
      while (runtime.world.data.supply.nodes.some((node) => node.id === depotId)) {
        sequence += 1;
        depotId = "forward-depot-" + provinceId + "-" + sequence;
      }
      const supply = buildForwardDepot(runtime.world.data.supply, currentTheatre(), {
        id: depotId,
        factionId: formation.factionId,
        provinceId,
        connectedNodeId,
      });
      runtime = {
        ...runtime,
        world: createWorldState({ ...runtime.world.data, supply }, runtime.world.tick),
      };
      commandMessage = "Forward depot established in " +
        (lowCountries.theatre.provinces.find((item) => item.id === provinceId)?.name ?? provinceId) +
        ". Road connection laid; city stocks will replenish its reserve automatically.";
      refreshCommandPanel();
      dirty = true;
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Forward depot could not be built.";
      refreshCommandPanel();
    }
  });

  relocateDepotButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    const depotNodeId = depotSourceSelect?.value;
    const destinationProvinceId = depotRelocateTargetSelect?.value;
    if (!formation || !depotNodeId || !destinationProvinceId) return;
    try {
      const connectedNodeId = getAdjacentSupplyNodeIds(
        runtime.world.data.supply, currentTheatre(), destinationProvinceId, formation.factionId,
      ).find((nodeId) => nodeId !== depotNodeId);
      if (!connectedNodeId) throw new Error("No other friendly supply node borders the new site.");
      const supply = relocateForwardDepot(runtime.world.data.supply, currentTheatre(), {
        depotNodeId,
        destinationProvinceId,
        connectedNodeId,
      });
      runtime = {
        ...runtime,
        world: createWorldState({ ...runtime.world.data, supply }, runtime.world.tick),
      };
      commandMessage = depotNodeId + " relocated to " +
        (lowCountries.theatre.provinces.find((item) => item.id === destinationProvinceId)?.name ?? destinationProvinceId) +
        ". Existing links were retained at its former site.";
      refreshCommandPanel();
      dirty = true;
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Forward depot could not be relocated.";
      refreshCommandPanel();
    }
  });

  repairRouteButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    const edgeId = repairRouteSelect?.value;
    if (!formation || !edgeId) return;
    try {
      const supply = repairSupplyEdge(runtime.world.data.supply, formation.factionId, edgeId);
      runtime = {
        ...runtime,
        world: createWorldState({ ...runtime.world.data, supply }, runtime.world.tick),
      };
      const repaired = supply.edges.find((edge) => edge.id === edgeId);
      commandMessage = "Route repaired. Structural damage reduced to " +
        (repaired?.damagePercent ?? 0) + "%. Interdiction is unchanged.";
      refreshCommandPanel();
      dirty = true;
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Route could not be repaired.";
      refreshCommandPanel();
    }
  });

  assignConvoySecurityButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    const edgeId = convoySecurityRouteSelect?.value;
    const securityPercent = Number(convoySecurityLevelSelect?.value);
    if (!formation || !edgeId || !Number.isInteger(securityPercent) ||
        securityPercent < 0 || securityPercent > 100) return;
    try {
      const before = runtime.world.data.supply.edges.find((edge) => edge.id === edgeId);
      if (!before) throw new Error("Unknown supply route.");
      const previousRisk = getSupplyEdgeRaidRisk(before);
      const supply = setSupplyEdgeSecurity(runtime.world.data.supply, edgeId, securityPercent);
      const updatedEdge = supply.edges.find((edge) => edge.id === edgeId);
      const nextRisk = updatedEdge ? getSupplyEdgeRaidRisk(updatedEdge) : previousRisk;
      runtime = {
        ...runtime,
        world: createWorldState({ ...runtime.world.data, supply }, runtime.world.tick),
      };
      commandMessage = "Route escort assigned. Raid risk " + previousRisk + "% → " +
        nextRisk + "%. Interdiction still limits throughput.";
      refreshCommandPanel();
      dirty = true;
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Route escort could not be assigned.";
      refreshCommandPanel();
    }
  });

  supplyPrioritySelect?.addEventListener("change", () => {
    const formation = selectedFormation();
    const priority = Number(supplyPrioritySelect.value);
    if (!formation || ![1, 2, 3].includes(priority)) return;
    const supply = setFormationSupplyPriority(
      runtime.world.data.supply,
      formation.id,
      priority as 1 | 2 | 3,
    );
    runtime = {
      ...runtime,
      world: createWorldState({ ...runtime.world.data, supply }, runtime.world.tick),
    };
    const label = priority === 3 ? "High" : priority === 1 ? "Low" : "Normal";
    commandMessage = label + " supply priority set for " + formation.id + ".";
    refreshCommandPanel();
    dirty = true;
  });

  holdButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    if (!formation) return;
    updateFormationState(issueHoldOrder(runtime.world.data.formations, formation.id));
    commandMessage = "Hold position ordered.";
    refreshCommandPanel();
  });

  occupationButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    if (!formation) return;
    try {
      const occupation = issueOccupationOrder(
        runtime.world.data.occupation,
        currentTheatre(),
        runtime.world.data.formations,
        runtime.world.data.combat,
        runtime.world.data.supply,
        runtime.world.data.supplyClasses,
        formation.id,
        runtime.world.tick,
      );
      runtime = {
        ...runtime,
        world: createWorldState(
          { ...runtime.world.data, occupation },
          runtime.world.tick,
        ),
      };
      const order = occupation.orders.find((item) => item.formationId === formation.id);
      commandMessage = order
        ? "Occupation ordered for " +
          (currentTheatre().provinces.find((item) => item.id === order.targetProvinceId)?.name ?? order.targetProvinceId) +
          ". Secure the sector for four fixed ticks; control will transfer only when the action completes."
        : "Occupation order could not be started.";
      refreshCommandPanel();
      dirty = true;
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Occupation could not be started.";
      refreshCommandPanel();
    }
  });

  attackButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    const targetProvinceId = attackTargetSelect?.value;
    if (!formation || !targetProvinceId) return;
    try {
      updateFormationState(issueAttackOrder(
        runtime.world.data.formations,
        currentTheatre(),
        formation.id,
        targetProvinceId,
      ));
      commandMessage = "Assault ordered against " +
        (lowCountries.theatre.provinces.find((item) => item.id === targetProvinceId)?.name ?? targetProvinceId) +
        ". Preparation takes four fixed ticks; ammunition, organisation, readiness and terrain shape the result.";
      refreshCommandPanel();
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Attack order could not be issued.";
      refreshCommandPanel();
    }
  });

  advanceButton?.addEventListener("click", () => {
    const formation = selectedFormation();
    const destinationId = targetSelect?.value;
    if (!formation || !destinationId) return;
    try {
      updateFormationState(issueAdvanceOrder(
        runtime.world.data.formations,
        currentTheatre(),
        formation.id,
        destinationId,
      ));
      commandMessage = `Advance ordered: ${lowCountries.theatre.provinces.find((item) => item.id === destinationId)?.name ?? destinationId}.`;
      refreshCommandPanel();
    } catch (error) {
      commandMessage = error instanceof Error ? error.message : "Order could not be issued.";
      refreshCommandPanel();
    }
  });

  const render = () => {
    if (!camera) return;
    drawMap(ctx, map, camera, size, ratio);
    drawTheatre(
      ctx, lowCountries.provinces, lowCountries.borders, currentTheatre(), runtime.world.data.supply,
      lowCountries.positions, camera, size, ratio,
    );
    drawSupplyNetwork(
      ctx,
      runtime.world.data.supply,
      lowCountries.positions,
      camera,
      size,
      ratio,
      runtime.clock.accumulatorMs / SIMULATION_TICK_MS,
      runtime.world.data.supplyClasses.shipments,
      lowCountries.routes,
    );
    drawOperationPlans(
      ctx,
      runtime.world.data.operations.plans,
      lowCountries.positions,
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
      lowCountries.positions,
      camera,
      size,
      ratio,
      selectedFormationId,
      runtime.clock.accumulatorMs / SIMULATION_TICK_MS,
      runtime.clock.tick + runtime.clock.accumulatorMs / SIMULATION_TICK_MS,
      lowCountries.routes,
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
    // Open on the theatre; the whole-map limits still apply to later pan and zoom.
    update(clampCamera(camera ?? frameTheatre(Object.values(lowCountries.positions), size), bounds, size));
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
            event.offsetX, event.offsetY, [formation], lowCountries.positions,
            camera, size, runtime.clock.accumulatorMs / SIMULATION_TICK_MS, 28, lowCountries.routes,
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
      if (planToolKind !== "fallback-line") selectedPlanFormationIds = [formation.id];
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
        currentTheatre(),
        lowCountries.positions,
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
        lowCountries.positions,
        camera,
        size,
        runtime.clock.accumulatorMs / SIMULATION_TICK_MS,
        20,
        lowCountries.routes,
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

    const hasMovingFormation = formations().some((formation) => formation.order.type !== "hold");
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
