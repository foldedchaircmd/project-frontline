import {
  addResources,
  buildingType,
  canAfford,
  chooseConstruction,
  completedCount,
  emptyBuilding,
  factoryProduction,
  familyLevel,
  farmProduction,
  foodConsumption,
  prosperityFromFactors,
  setResource,
  subtractCost,
  tierForProsperity,
} from "./Buildings";
import type {
  LivingWorld,
  ProsperityFactors,
  ResourceStock,
  ResourceType,
  SettlementState,
  Specialization,
} from "./Types";

/**
 * Compute a settlement's prosperity factors, each a raw 0-1 value. The
 * weighted total (via {@link prosperityFromFactors}) is the prosperity score.
 * Trade is the largest single contributor, but a starvation, unemployment,
 * overcrowding or insecurity "wellbeing" cap prevents trade from propping up
 * an unhealthy settlement.
 */
export function computeProsperityFactors(
  world: LivingWorld,
  settlement: SettlementState,
): ProsperityFactors {
  // --- Trade (25%): market/commerce buildings, transport, connectivity. ---
  const commerce = familyLevel(settlement, "commerce");
  const transport = familyLevel(settlement, "transport");
  const marketPotential = clamp01(
    0.15 +
      commerce * 0.06 +
      transport * 0.04 +
      (settlement.hasRail ? 0.12 : 0) +
      (settlement.isCoastal ? 0.07 : 0),
  );
  const realizedTrade = clamp01(
    settlement.tradeVolume /
      Math.max(10, foodConsumption(settlement.population) * 0.05),
  );
  const trade = clamp01(marketPotential * 0.35 + realizedTrade * 0.65);

  // --- Food security (15%): farm + granary output vs consumption. ---
  const farms = familyLevel(settlement, "agriculture");
  const granaries = completedCount(settlement, "granary");
  const production = farmProduction(farms) + granaries * 15;
  const consumption = foodConsumption(settlement.population);
  const foodRatio = consumption === 0 ? 1 : production / consumption;
  const foodSecurity = clamp01(
    0.25 + foodRatio * 0.55 + (settlement.foodStock > 0 ? 0.2 : 0),
  );

  // --- Transport (15%): road/rail/coastal connectivity of the province. ---
  const node = world.network.nodes.find(
    (n) => n.provinceId === settlement.provinceId,
  );
  const connectedEdges = world.network.edges.filter(
    (edge) =>
      edge.fromProvinceId === settlement.provinceId ||
      edge.toProvinceId === settlement.provinceId,
  );
  const hasRoad = connectedEdges.some((edge) => edge.mode === "road");
  const transportFactor = clamp01(
    (hasRoad ? 0.3 : 0) +
      (settlement.hasRail ? 0.3 : 0) +
      (node?.isCoastal ? 0.15 : 0) +
      transport * 0.05,
  );

  // --- Industry / employment (15%): jobs relative to population. ---
  const industry = familyLevel(settlement, "industry");
  const community = familyLevel(settlement, "community");
  const jobs = industry * 80 + community * 40 + farms * 25;
  const employmentRatio =
    settlement.population === 0 ? 1 : jobs / settlement.population;
  const industryFactor = clamp01(0.25 + employmentRatio * 6);

  // --- Education (10%): schools/academies relative to population. ---
  const education = familyLevel(settlement, "education");
  const educationFactor = clamp01(
    0.15 + (education * 120) / Math.max(1000, settlement.population),
  );

  // --- Security (10%): stability, fortifications, small-community baseline. ---
  const fortifications = familyLevel(settlement, "military");
  const securityFactor = clamp01(
    settlement.stability * 0.7 +
      fortifications * 0.05 +
      (settlement.tier === 0 ? 0.12 : 0),
  );

  // --- Housing (10%): capacity vs population. ---
  const housingRatio =
    settlement.housingCapacity === 0
      ? 0.5
      : settlement.population / settlement.housingCapacity;
  const housingFactor = clamp01(2 - housingRatio);

  // A starvation/unemployment/overcrowding/insecurity cap: trade alone cannot
  // make a settlement prosperous if it is starving, jobless, packed or unsafe.
  const wellbeingCap = clamp01(
    foodSecurity * 0.35 +
      industryFactor * 0.25 +
      housingFactor * 0.2 +
      securityFactor * 0.2,
  );

  return {
    trade: trade * wellbeingCap,
    foodSecurity,
    transport: transportFactor,
    industry: industryFactor,
    education: educationFactor,
    security: securityFactor,
    housing: housingFactor,
  };
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Compute a settlement's specialization from its actual circumstances. This
 * is re-evaluated each period and can change (a trading town may become
 * industrial; a city may decline when it loses transport links).
 */
export function computeSpecialization(
  world: LivingWorld,
  settlement: SettlementState,
): Specialization | null {
  const industry = familyLevel(settlement, "industry");
  const agriculture = familyLevel(settlement, "agriculture");
  const commerce = familyLevel(settlement, "commerce");
  const military = familyLevel(settlement, "military");
  const education = familyLevel(settlement, "education");
  const transport = familyLevel(settlement, "transport");
  const advanced = familyLevel(settlement, "advanced");

  const scores: Record<Specialization, number> = {
    agricultural: agriculture * 3 + (settlement.isCoastal ? 0 : 1),
    commercial: commerce * 3 + (settlement.hasRail ? 1 : 0),
    industrial: industry * 4 + (settlement.hasRail ? 1 : 0),
    administrative:
      (settlement.tier >= 3 ? 2 : 0) +
      familyLevel(settlement, "community") +
      (settlement.tier >= 2 ? 1 : 0),
    military: military * 4,
    academic: education * 3,
    logistics: transport * 3 + (settlement.hasRail ? 1 : 0),
    aviation: advanced * 4,
  };

  let best: Specialization = "agricultural";
  let bestScore = 0;
  for (const key of Object.keys(scores) as Specialization[]) {
    if (scores[key] > bestScore) {
      best = key;
      bestScore = scores[key];
    }
  }
  return bestScore > 0 ? best : null;
}

/**
 * Apply natural population growth/decline for one monthly period, constrained
 * by local food availability and housing capacity. Migration is a separate,
 * balanced transfer pass over connected settlements.
 */
export function updatePopulation(
  _world: LivingWorld,
  settlement: SettlementState,
): SettlementState {
  const foodAvailable =
    settlement.foodStock >= foodConsumption(settlement.population);
  const housingSpace = Math.max(
    0,
    settlement.housingCapacity - settlement.population,
  );
  const growthRate = foodAvailable ? 0.004 : -0.003;
  let population = settlement.population * (1 + growthRate);
  population += Math.min(housingSpace * 0.001, settlement.population * 0.002);
  population = Math.max(0, Math.round(population));

  const manpower = Math.round(population * 0.12 * (foodAvailable ? 1 : 0.5));
  const jobs =
    familyLevel(settlement, "industry") * 80 +
    familyLevel(settlement, "community") * 40 +
    familyLevel(settlement, "agriculture") * 25;
  const employment = Math.min(manpower, jobs);

  return {
    ...settlement,
    population,
    manpower,
    employment,
  };
}

/**
 * Apply migration as balanced transfers over connected transport edges.
 * Each resident leaving one settlement is added to exactly one destination.
 */
export function applyPopulationMigration(
  world: LivingWorld,
  settlements: readonly SettlementState[],
): SettlementState[] {
  const migrationWorld: LivingWorld = { ...world, settlements };
  const flows: {
    readonly sourceId: string;
    readonly destinationId: string;
    readonly requested: number;
  }[] = [];

  for (const source of settlements) {
    for (const destination of connectedNeighbours(migrationWorld, source)) {
      // Only the less prosperous settlement sends residents to the more
      // prosperous one, so each undirected connection is processed once.
      if (source.prosperity >= destination.prosperity) continue;

      const pull =
        (destination.prosperity - source.prosperity) * 0.02 -
        (destination.population > destination.housingCapacity ? 0.5 : 0);
      const requested = Math.max(
        0,
        Math.round(pull * source.population * 0.001),
      );
      if (requested === 0) continue;

      flows.push({
        sourceId: source.id,
        destinationId: destination.id,
        requested,
      });
    }
  }

  const requestedBySource = new Map<string, number>();
  for (const flow of flows) {
    requestedBySource.set(
      flow.sourceId,
      (requestedBySource.get(flow.sourceId) ?? 0) + flow.requested,
    );
  }

  const deltas = new Map<string, number>();
  for (const flow of flows) {
    const source = settlements.find(
      (settlement) => settlement.id === flow.sourceId,
    );
    if (!source) continue;

    const requestedTotal = requestedBySource.get(flow.sourceId) ?? 0;
    const monthlyLimit = Math.floor(source.population * 0.01);
    const scale =
      requestedTotal > 0
        ? Math.min(1, monthlyLimit / requestedTotal)
        : 0;
    const amount = Math.floor(flow.requested * scale);
    if (amount === 0) continue;

    deltas.set(flow.sourceId, (deltas.get(flow.sourceId) ?? 0) - amount);
    deltas.set(
      flow.destinationId,
      (deltas.get(flow.destinationId) ?? 0) + amount,
    );
  }

  return settlements.map((settlement) => {
    const population = Math.max(
      0,
      settlement.population + (deltas.get(settlement.id) ?? 0),
    );
    const foodAvailable =
      settlement.foodStock >= foodConsumption(population);
    const manpower = Math.round(population * 0.12 * (foodAvailable ? 1 : 0.5));
    const jobs =
      familyLevel(settlement, "industry") * 80 +
      familyLevel(settlement, "community") * 40 +
      familyLevel(settlement, "agriculture") * 25;
    return {
      ...settlement,
      population,
      manpower,
      employment: Math.min(manpower, jobs),
    };
  });
}

function connectedNeighbours(
  world: LivingWorld,
  settlement: SettlementState,
): SettlementState[] {
  const neighbourProvinceIds = new Set<string>();
  for (const edge of world.network.edges) {
    if (edge.disrupted) continue;
    if (edge.fromProvinceId === settlement.provinceId) {
      neighbourProvinceIds.add(edge.toProvinceId);
    } else if (edge.toProvinceId === settlement.provinceId) {
      neighbourProvinceIds.add(edge.fromProvinceId);
    }
  }
  return world.settlements.filter((other) =>
    neighbourProvinceIds.has(other.provinceId),
  );
}

/**
 * Advance one monthly economic period for every settlement: production,
 * upkeep, trade, population, prosperity, tier, specialization, housing and
 * autonomous construction.
 */
export function advanceEconomyMonth(world: LivingWorld): LivingWorld {
  let settlements = world.settlements.map((settlement) => {
    let next = produceResources(settlement);
    next = consumeUpkeep(next);
    next = tradeWithNeighbours(next);
    next = updatePopulation(world, next);
    next = updateProsperityAndTier(world, next);
    const specialization = computeSpecialization(world, next);
    next = { ...next, specialization };
    next = updateHousing(next);
    next = advanceConstruction(world, next);
    return next;
  });

  settlements = applyPopulationMigration(world, settlements);

  return {
    ...world,
    month: world.month + 1,
    settlements,
  };
}

function produceResources(settlement: SettlementState): SettlementState {
  const farms = familyLevel(settlement, "agriculture");
  const factories = familyLevel(settlement, "industry");
  const workshops = completedCount(settlement, "workshop");
  const granaries = completedCount(settlement, "granary");

  const food = farmProduction(farms) + granaries * 15;
  const materials = workshops * 8 + farms * 2;
  const industrial = factoryProduction(factories) + workshops * 4;
  const fuel = completedCount(settlement, "rail-station") * 3 + factories * 2;
  const military = factories * 2 + workshops;
  const medical = completedCount(settlement, "academy") * 2;

  return {
    ...settlement,
    resources: addResources(settlement.resources, {
      food,
      materials,
      industrial,
      fuel,
      military,
      medical,
    }),
    foodStock: settlement.foodStock + food,
    tradeVolume: 0,
  };
}

function consumeUpkeep(settlement: SettlementState): SettlementState {
  let resources: ResourceStock = { ...settlement.resources };
  let foodStock = Math.max(
    0,
    settlement.foodStock - foodConsumption(settlement.population),
  );
  resources = setResource(
    resources,
    "food",
    Math.max(
      0,
      resources.food - foodConsumption(settlement.population),
    ),
  );

  for (const building of settlement.buildings) {
    if (building.monthsRemaining !== 0) continue;
    const type = buildingType(building.typeId);
    if (!type) continue;
    for (const key of Object.keys(type.upkeep) as ResourceType[]) {
      resources = setResource(
        resources,
        key,
        Math.max(0, resources[key] - type.upkeep[key]),
      );
      if (key === "food") {
        foodStock = Math.max(0, foodStock - type.upkeep[key]);
      }
    }
  }
  return { ...settlement, resources, foodStock };
}

/**
 * Exchange surplus food for materials between connected settlements in the
 * same nation. Both inventories are updated in one transaction, so the
 * transfer conserves food and materials rather than creating either.
 */
export function applyBilateralTrade(
  world: LivingWorld,
  settlements: readonly SettlementState[],
): SettlementState[] {
  const byProvince = new Map(
    settlements.map((settlement) => [settlement.provinceId, settlement]),
  );
  const updated = new Map(
    settlements.map((settlement) => [settlement.id, settlement]),
  );
  const processed = new Set<string>();
  const edges = world.network.edges
    .filter((edge) => !edge.disrupted)
    .slice()
    .sort((left, right) => {
      const leftKey = [left.fromProvinceId, left.toProvinceId].sort().join("|");
      const rightKey = [right.fromProvinceId, right.toProvinceId].sort().join("|");
      return leftKey.localeCompare(rightKey);
    });

  for (const edge of edges) {
    const key = [edge.fromProvinceId, edge.toProvinceId].sort().join("|");
    if (processed.has(key)) continue;
    processed.add(key);

    const left = updated.get(byProvince.get(edge.fromProvinceId)?.id ?? "");
    const right = updated.get(byProvince.get(edge.toProvinceId)?.id ?? "");
    if (!left || !right || left.nationId !== right.nationId) continue;

    const marketLevel =
      familyLevel(left, "commerce") + familyLevel(right, "commerce");
    if (marketLevel <= 0) continue;

    const availableCapacity = Math.max(0, edge.capacity - edge.used);
    const distanceFactor = Math.max(1, edge.distance / 100);
    const tradeCapacity = Math.min(
      availableCapacity,
      Math.floor((marketLevel * 5) / distanceFactor),
    );
    if (tradeCapacity <= 0) continue;

    const leftFood = Math.min(left.foodStock, left.resources.food);
    const rightFood = Math.min(right.foodStock, right.resources.food);
    const leftReserve = foodConsumption(left.population) * 2;
    const rightReserve = foodConsumption(right.population) * 2;

    let source: SettlementState;
    let destination: SettlementState;
    let sourceFood: number;
    let destinationFood: number;
    let sourceReserve: number;
    let destinationReserve: number;

    if (leftFood > leftReserve && rightFood < rightReserve) {
      source = left;
      destination = right;
      sourceFood = leftFood;
      destinationFood = rightFood;
      sourceReserve = leftReserve;
      destinationReserve = rightReserve;
    } else if (rightFood > rightReserve && leftFood < leftReserve) {
      source = right;
      destination = left;
      sourceFood = rightFood;
      destinationFood = leftFood;
      sourceReserve = rightReserve;
      destinationReserve = leftReserve;
    } else {
      continue;
    }

    const surplus = Math.max(0, Math.floor(sourceFood - sourceReserve));
    const deficit = Math.max(
      0,
      Math.ceil(destinationReserve - destinationFood),
    );
    const payment = Math.max(0, Math.floor(destination.resources.materials));
    const amount = Math.min(
      surplus,
      deficit,
      tradeCapacity,
      payment,
    );
    if (amount <= 0) continue;

    const sourceResources = setResource(
      setResource(
        source.resources,
        "food",
        source.resources.food - amount,
      ),
      "materials",
      source.resources.materials + amount,
    );
    const destinationResources = setResource(
      setResource(
        destination.resources,
        "food",
        destination.resources.food + amount,
      ),
      "materials",
      destination.resources.materials - amount,
    );

    updated.set(source.id, {
      ...source,
      foodStock: source.foodStock - amount,
      resources: sourceResources,
      tradeVolume: source.tradeVolume + amount,
    });
    updated.set(destination.id, {
      ...destination,
      foodStock: destination.foodStock + amount,
      resources: destinationResources,
      tradeVolume: destination.tradeVolume + amount,
    });
  }

  return settlements.map((settlement) => updated.get(settlement.id) ?? settlement);
}

/**
 * Advance one monthly economic period: production and upkeep first, then
 * bilateral trade, prosperity and autonomous construction.
 */
export function advanceEconomyMonth(world: LivingWorld): LivingWorld {
  const produced = world.settlements.map((settlement) => {
    let next = produceResources(settlement);
    next = consumeUpkeep(next);
    next = updatePopulation(world, next);
    return updateHousing(next);
  });

  const traded = applyBilateralTrade(world, produced);
  const tradeWorld: LivingWorld = { ...world, settlements: traded };
  let settlements = traded.map((settlement) => {
    let next = updateProsperityAndTier(tradeWorld, settlement);
    next = {
      ...next,
      specialization: computeSpecialization(tradeWorld, next),
    };
    return advanceConstruction(tradeWorld, next);
  });

  settlements = applyPopulationMigration(tradeWorld, settlements);

  return {
    ...world,
    month: world.month + 1,
    settlements,
  };
}

function updateProsperityAndTier(
  world: LivingWorld,
  settlement: SettlementState,
): SettlementState {
  const factors = computeProsperityFactors(world, settlement);
  const prosperity = prosperityFromFactors(factors);
  const targetTier = tierForProsperity(prosperity);

  // Require sustained conditions before upgrading (6+ months above the
  // threshold). Downgrade only after prolonged decline (12+ months below).
  let tier = settlement.tier;
  let monthsAtTier = settlement.monthsAtTier;
  if (targetTier > tier) {
    monthsAtTier += 1;
    if (monthsAtTier >= 6) {
      tier = Math.min(4, tier + 1) as typeof tier;
      monthsAtTier = 0;
    }
  } else if (targetTier < tier) {
    monthsAtTier -= 1;
    if (monthsAtTier <= -12) {
      tier = Math.max(0, tier - 1) as typeof tier;
      monthsAtTier = 0;
    }
  }

  const stability = computeStability(settlement, factors);
  return {
    ...settlement,
    prosperity,
    prosperityFactors: factors,
    tier,
    monthsAtTier,
    stability,
  };
}

function computeStability(
  settlement: SettlementState,
  factors: ProsperityFactors,
): number {
  const base =
    factors.foodSecurity * 0.4 +
    factors.industry * 0.3 +
    (settlement.prosperity / 100) * 0.3;
  return Math.max(0, Math.min(1, base));
}

function updateHousing(settlement: SettlementState): SettlementState {
  const houses = familyLevel(settlement, "community") * 200;
  const expansions = completedCount(settlement, "housing-expansion") * 500;
  const housingCapacity = 2000 + houses + expansions;
  return { ...settlement, housingCapacity };
}

function advanceConstruction(
  world: LivingWorld,
  settlement: SettlementState,
): SettlementState {
  let buildings = settlement.buildings;
  let queue = settlement.constructionQueue;
  let resources: ResourceStock = { ...settlement.resources };

  // Project costs were reserved when the queue entry was created.
  // Do not charge the escrowed commitment again on every construction month.
  for (const project of queue) {
    const type = buildingType(project.typeId);
    if (!type) continue;
    const remaining = project.monthsRemaining - 1;
    if (remaining <= 0) {
      buildings = [...buildings, emptyBuilding(project.typeId, 0)];
      queue = queue.filter((p) => p.id !== project.id);
    } else {
      queue = queue.map((p) =>
        p.id === project.id
          ? { ...p, monthsRemaining: remaining, paused: false }
          : p,
      );
    }
  }

  // Autonomous planner: start a new project if the queue is short.
  if (queue.length < 2) {
    const chosen = chooseConstruction(settlement, settlement.policy);
    if (chosen) {
      const type = buildingType(chosen);
      if (type && canAfford(resources, type.cost)) {
        const project = {
          id: `build-${settlement.id}-${chosen}-${world.month}`,
          typeId: chosen,
          monthsRemaining: type.buildMonths,
          totalMonths: type.buildMonths,
          committed: type.cost,
          paused: false,
        };
        queue = [...queue, project];
        resources = subtractCost(resources, type.cost);
      }
    }
  }

  return {
    ...settlement,
    buildings,
    constructionQueue: queue,
    resources,
  };
}
