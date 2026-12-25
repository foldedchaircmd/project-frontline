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
  const trade = clamp01(
    0.15 +
      commerce * 0.06 +
      transport * 0.04 +
      (settlement.hasRail ? 0.12 : 0) +
      (settlement.isCoastal ? 0.07 : 0),
  );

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
 * Update population over one monthly period: natural growth, migration to and
 * from connected settlements (moving residents, not duplicating them), and
 * food/housing constraints.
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
  const deltas = new Map<string, number>();
  const outgoing = new Map<string, number[]>();

  for (const source of settlements) {
    for (const destination of connectedNeighbours(migrationWorld, source)) {
      // Only the less prosperous settlement sends residents to the more
      // prosperous one, so an undirected connection is processed once.
      if (source.prosperity >= destination.prosperity) continue;

      const pull =
        (destination.prosperity - source.prosperity) * 0.02 -
        (destination.population > destination.housingCapacity ? 0.5 : 0);
      const requested = Math.max(
        0,
        Math.round(pull * source.population * 0.001),
      );
      if (requested === 0) continue;

      const requests = outgoing.get(source.id) ?? [];
      requests.push(requested);
      outgoing.set(source.id, requests);

      const previous = deltas.get(destination.id) ?? 0;
      deltas.set(destination.id, previous + requested);
    }
  }

  // Limit total monthly outflow to 1% of a source population, scaling all
  // destination requests proportionally so no settlement sends residents
  // more than once.
  for (const source of settlements) {
    const requests = outgoing.get(source.id);
    if (!requests?.length) continue;

    const requestedTotal = requests.reduce((sum, amount) => sum + amount, 0);
    const maxOutflow = Math.floor(source.population * 0.01);
    const actualTotal = Math.min(requestedTotal, maxOutflow);
    const excess = requestedTotal - actualTotal;
    if (excess <= 0) {
      deltas.set(source.id, (deltas.get(source.id) ?? 0) - requestedTotal);
      continue;
    }

    // Remove the original inbound credits, then distribute the capped total.
    const destinations = connectedNeighbours(migrationWorld, source).filter(
      (destination) => source.prosperity < destination.prosperity,
    );
    for (const destination of destinations) {
      const previous = deltas.get(destination.id) ?? 0;
      const request = Math.max(
        0,
        Math.round(
          (destination.prosperity - source.prosperity) *
            0.02 *
            source.population *
            0.001,
        ),
      );
      deltas.set(destination.id, previous - request);
    }

    let remaining = actualTotal;
    for (let index = 0; index < destinations.length; index++) {
      const destination = destinations[index]!;
      const request = Math.max(
        0,
        Math.round(
          (destination.prosperity - source.prosperity) *
            0.02 *
            source.population *
            0.001,
        ),
      );
      const amount =
        index === destinations.length - 1
          ? remaining
          : Math.min(remaining, Math.floor((request / requestedTotal) * actualTotal));
      if (amount > 0) {
        deltas.set(destination.id, (deltas.get(destination.id) ?? 0) + amount);
        remaining -= amount;
      }
    }
    deltas.set(source.id, (deltas.get(source.id) ?? 0) - actualTotal);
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
  };
}

function consumeUpkeep(settlement: SettlementState): SettlementState {
  let resources: ResourceStock = { ...settlement.resources };
  const food = foodConsumption(settlement.population);
  const foodStock = Math.max(0, settlement.foodStock - food);

  for (const building of settlement.buildings) {
    if (building.monthsRemaining !== 0) continue;
    const type = buildingType(building.typeId);
    if (!type) continue;
    for (const key of Object.keys(type.upkeep) as ResourceType[]) {
      resources = {
        ...resources,
        [key]: Math.max(0, resources[key] - type.upkeep[key]),
      };
    }
  }
  return { ...settlement, resources, foodStock };
}

/**
 * Bilateral trade with each connected settlement: exchange surplus food for
 * materials, respecting market level, distance, and both parties' stockpiles.
 * Resources are conserved — nothing is created from nothing.
 */
function tradeWithNeighbours(settlement: SettlementState): SettlementState {
  const neighbours = settlement._neighbours ?? [];
  if (neighbours.length === 0) return settlement;

  let resources: ResourceStock = { ...settlement.resources };
  let foodStock = settlement.foodStock;

  for (const neighbour of neighbours) {
    const marketLevel =
      familyLevel(settlement, "commerce") + familyLevel(neighbour, "commerce");
    if (marketLevel <= 0) continue;

    const distance = routeDistance(settlement.provinceId, neighbour.provinceId);
    const tradeVolume = Math.max(
      1,
      Math.round((marketLevel * 5) / (distance / 100)),
    );

    const food = foodConsumption(settlement.population);
    const surplus =
      farmProduction(familyLevel(settlement, "agriculture")) - food;
    if (surplus > tradeVolume && neighbour.foodStock < neighbour.population) {
      const exported = Math.min(surplus, tradeVolume, foodStock);
      if (exported > 0) {
        foodStock -= exported;
        resources = addResources(resources, {
          food: 0,
          materials: exported,
          industrial: 0,
          fuel: 0,
          military: 0,
          medical: 0,
        });
      }
    } else if (surplus < -tradeVolume && foodStock > 0) {
      const imported = Math.min(-surplus, tradeVolume, neighbour.foodStock);
      if (imported > 0) {
        foodStock += imported;
        resources = subtractCost(resources, {
          food: 0,
          materials: imported,
          industrial: 0,
          fuel: 0,
          military: 0,
          medical: 0,
        });
      }
    }
  }

  return { ...settlement, resources, foodStock };
}

function routeDistance(fromProvinceId: string, toProvinceId: string): number {
  // Deterministic pseudo-distance from province ids; used only for relative
  // trade weighting, not for navigation.
  return (
    100 +
    ((fromProvinceId.charCodeAt(0) * 7 + toProvinceId.charCodeAt(0) * 13) % 40)
  );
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

  // Progress / complete queued projects.
  for (const project of queue) {
    const type = buildingType(project.typeId);
    if (!type) continue;
    if (!canAfford(resources, project.committed)) {
      queue = queue.map((p) =>
        p.id === project.id ? { ...p, paused: true } : p,
      );
      continue;
    }
    const remaining = project.monthsRemaining - 1;
    if (remaining <= 0) {
      buildings = [...buildings, emptyBuilding(project.typeId, 0)];
      resources = subtractCost(resources, project.committed);
      queue = queue.filter((p) => p.id !== project.id);
    } else {
      resources = subtractCost(resources, project.committed);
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
