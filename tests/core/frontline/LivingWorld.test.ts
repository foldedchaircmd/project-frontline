import { emptyStock, setResource } from "@frontline/core/living/Buildings";
import {
  advanceEconomyMonth,
  applyBilateralTrade,
  applyPopulationMigration,
  computeProsperityFactors,
  updatePopulation,
} from "@frontline/core/living/Economy";
import { advanceLivingWorld } from "@frontline/core/living/Integration";
import {
  advanceShipments,
  consumeRegimentSupplies,
  findRoute,
  planSupplyShipments,
  rerouteShipment,
} from "@frontline/core/living/Logistics";
import { buildRenderSnapshot } from "@frontline/core/living/Snapshot";
import type {
  ConstructionProject,
  LivingWorld,
  SupplyShipment,
  TransportNetwork,
} from "@frontline/core/living/Types";
import { createLivingWorld } from "@frontline/core/living/World";
import { describe, expect, it } from "vitest";

describe("regiment supply accounting", () => {
  it("deducts across depot and settlement stock without going negative", () => {
    const world = createLivingWorld();
    const depot = world.depots[0];
    if (!depot) throw new Error("Expected a starting supply depot.");
    const settlement = world.settlements.find(
      (entry) => entry.id === depot.settlementId,
    );
    if (!settlement) throw new Error("Expected the depot's settlement.");

    const depotStock = { ...emptyStock(), food: 2 };
    const settlementStock = { ...emptyStock(), food: 3 };
    const prepared = {
      ...world,
      depots: world.depots.map((entry) =>
        entry.id === depot.id ? { ...entry, stockpile: depotStock } : entry,
      ),
      settlements: world.settlements.map((entry) =>
        entry.id === settlement.id
          ? { ...entry, resources: settlementStock, foodStock: 3 }
          : entry,
      ),
    };

    const result = consumeRegimentSupplies(
      prepared,
      depot.provinceId,
      emptyStock(),
    );
    const updatedDepot = result.world.depots.find(
      (entry) => entry.id === depot.id,
    );
    const updatedSettlement = result.world.settlements.find(
      (entry) => entry.id === settlement.id,
    );

    expect(updatedDepot?.stockpile.food).toBe(0);
    expect(updatedSettlement?.resources.food).toBe(0);
    expect(updatedSettlement?.foodStock).toBe(0);
    expect(updatedDepot?.stockpile.food).toBeGreaterThanOrEqual(0);
    expect(updatedSettlement?.resources.food).toBeGreaterThanOrEqual(0);
  });

  it("consumes available stock without negative balances on shortage", () => {
    const world = createLivingWorld();
    const depot = world.depots[0];
    if (!depot) throw new Error("Expected a starting supply depot.");
    const settlement = world.settlements.find(
      (entry) => entry.id === depot.settlementId,
    );
    if (!settlement) throw new Error("Expected the depot's settlement.");

    const prepared = {
      ...world,
      depots: world.depots.map((entry) =>
        entry.id === depot.id
          ? { ...entry, stockpile: { ...emptyStock(), food: 2 } }
          : entry,
      ),
      settlements: world.settlements.map((entry) =>
        entry.id === settlement.id
          ? { ...entry, resources: emptyStock(), foodStock: 0 }
          : entry,
      ),
    };

    const result = consumeRegimentSupplies(
      prepared,
      depot.provinceId,
      emptyStock(),
    );
    const updatedDepot = result.world.depots.find(
      (entry) => entry.id === depot.id,
    );

    expect(result.shortage).toBe(true);
    expect(result.supplies.food).toBe(0);
    expect(updatedDepot?.stockpile.food).toBe(0);
    expect(result.supplies.food).toBeGreaterThanOrEqual(0);
    expect(updatedDepot?.stockpile.food).toBeGreaterThanOrEqual(0);
  });
});

describe("supply shipment lifecycle", () => {
  it("keeps cargo in transit and credits the depot only on arrival", () => {
    const initial = createLivingWorld();
    const source = initial.settlements[1];
    const destination = initial.settlements[0];
    if (!source || !destination) {
      throw new Error("Expected two starting settlements.");
    }
    const originalDepot = initial.depots.find(
      (entry) => entry.settlementId === destination.id,
    );
    if (!originalDepot) {
      throw new Error("Expected a depot at the destination settlement.");
    }

    const sourceStock = setResource(emptyStock(), "military", 120);
    const empty = emptyStock();
    const network: TransportNetwork = {
      nodes: [
        {
          provinceId: source.provinceId,
          x: 0,
          y: 0,
          hasRail: false,
          isCoastal: false,
        },
        {
          provinceId: destination.provinceId,
          x: 30,
          y: 0,
          hasRail: false,
          isCoastal: false,
        },
      ],
      edges: [
        {
          fromProvinceId: source.provinceId,
          toProvinceId: destination.provinceId,
          mode: "road",
          distance: 30,
          capacity: 500,
          used: 0,
          disrupted: false,
        },
      ],
    };
    const world: LivingWorld = {
      ...initial,
      settlements: [
        { ...source, resources: sourceStock, foodStock: 0 },
        { ...destination, resources: empty, foodStock: 0 },
      ],
      depots: [
        {
          ...originalDepot,
          stockpile: empty,
          capacity: 1000,
        },
      ],
      shipments: [],
      network,
    };

    const planned = planSupplyShipments(world);
    const shipment = planned.shipments[0];
    if (!shipment) throw new Error("Expected a supply shipment to be planned.");

    const depotAfterDispatch = planned.depots[0];
    const sourceAfterDispatch = planned.settlements.find(
      (entry) => entry.id === source.id,
    );
    expect(depotAfterDispatch?.stockpile.military).toBe(0);
    expect(sourceAfterDispatch?.resources.military).toBe(0);
    expect(shipment.delivered).toBe(false);

    let inTransit = planned;
    for (let tick = 0; tick < 13; tick++) {
      inTransit = advanceShipments(inTransit);
    }
    expect(inTransit.shipments[0]?.delivered).toBe(false);
    expect(inTransit.depots[0]?.stockpile.military).toBe(0);

    inTransit = advanceShipments(advanceShipments(inTransit));

    const deliveredShipment = inTransit.shipments.find(
      (entry) => entry.id === shipment.id,
    );
    const depotAfterArrival = inTransit.depots[0];
    const destinationAfterArrival = inTransit.settlements.find(
      (entry) => entry.id === destination.id,
    );

    expect(deliveredShipment?.delivered).toBe(true);
    expect(depotAfterArrival?.stockpile.military).toBe(120);
    expect(destinationAfterArrival?.resources.military).toBe(0);
  });
});

describe("population migration", () => {
  it("conserves population during connected-settlement migration", () => {
    const initial = createLivingWorld();
    const first = initial.settlements[0];
    const second = initial.settlements[1];
    if (!first || !second) {
      throw new Error("Expected two starting settlements.");
    }

    const prosperous = {
      ...first,
      population: 10000,
      foodStock: 100000,
      housingCapacity: 20000,
      prosperity: 100,
    };
    const struggling = {
      ...second,
      population: 5000,
      foodStock: 100000,
      housingCapacity: 10000,
      prosperity: 0,
    };
    const edge = {
      fromProvinceId: prosperous.provinceId,
      toProvinceId: struggling.provinceId,
      mode: "road" as const,
      distance: 1,
      capacity: 500,
      used: 0,
      disrupted: false,
    };
    const connectedNetwork: TransportNetwork = {
      ...initial.network,
      edges: [edge],
    };
    const connectedWorld: LivingWorld = {
      ...initial,
      settlements: [prosperous, struggling],
      network: connectedNetwork,
    };

    const afterNaturalGrowth = [
      updatePopulation(connectedWorld, prosperous),
      updatePopulation(connectedWorld, struggling),
    ];
    const afterMigration = applyPopulationMigration(
      connectedWorld,
      afterNaturalGrowth,
    );
    const naturalTotal = afterNaturalGrowth.reduce(
      (sum, settlement) => sum + settlement.population,
      0,
    );
    const migratedTotal = afterMigration.reduce(
      (sum, settlement) => sum + settlement.population,
      0,
    );

    expect(migratedTotal).toBe(naturalTotal);
    expect(afterMigration[0]?.population).toBeGreaterThan(
      afterNaturalGrowth[0]!.population,
    );
    expect(afterMigration[1]?.population).toBeLessThan(
      afterNaturalGrowth[1]!.population,
    );
  });
});

describe("construction resource accounting", () => {
  it("charges reserved construction costs only once", () => {
    const initial = createLivingWorld();
    const original = initial.settlements[0];
    if (!original) throw new Error("Expected a starting settlement.");

    const project: ConstructionProject = {
      id: "test-house-project",
      typeId: "house",
      monthsRemaining: 2,
      totalMonths: 2,
      committed: setResource(emptyStock(), "materials", 50),
      paused: false,
    };
    const settlement = {
      ...original,
      buildings: [],
      constructionQueue: [project],
      resources: emptyStock(),
      foodStock: 0,
      housingCapacity: Math.max(original.population, 2000),
    };
    const world: LivingWorld = {
      ...initial,
      settlements: [settlement],
      depots: [],
      shipments: [],
      network: { ...initial.network, edges: [] },
    };

    const firstMonth = advanceEconomyMonth(world);
    const projectAfterFirstMonth =
      firstMonth.settlements[0]?.constructionQueue[0];
    expect(projectAfterFirstMonth?.monthsRemaining).toBe(1);
    expect(projectAfterFirstMonth?.paused).toBe(false);
    expect(firstMonth.settlements[0]?.resources.materials).toBe(0);

    const secondMonth = advanceEconomyMonth(firstMonth);
    expect(
      secondMonth.settlements[0]?.buildings.some(
        (building) => building.typeId === "house",
      ),
    ).toBe(true);
    expect(secondMonth.settlements[0]?.resources.materials).toBe(0);
  });
});

describe("shipment rerouting", () => {
  it("resets progress when a disrupted shipment is rerouted", () => {
    const initial = createLivingWorld();
    const origin = initial.settlements[0];
    const relay = initial.settlements[1];
    const destination = initial.settlements[2];
    if (!origin || !relay || !destination) {
      throw new Error("Expected three starting settlements.");
    }

    const shipment: SupplyShipment = {
      id: "reroute-regression",
      mode: "truck",
      nationId: origin.nationId,
      fromSettlementId: origin.id,
      toSettlementId: destination.id,
      cargo: emptyStock(),
      route: [origin.provinceId, destination.provinceId],
      routeIndex: 1,
      progress: 0.8,
      totalProgress: 0.8,
      capacity: 120,
      disrupted: true,
      delivered: false,
    };
    const network: TransportNetwork = {
      ...initial.network,
      edges: [
        {
          fromProvinceId: origin.provinceId,
          toProvinceId: destination.provinceId,
          mode: "road",
          distance: 1,
          capacity: 500,
          used: 0,
          disrupted: true,
        },
        {
          fromProvinceId: origin.provinceId,
          toProvinceId: relay.provinceId,
          mode: "road",
          distance: 1,
          capacity: 500,
          used: 0,
          disrupted: false,
        },
        {
          fromProvinceId: relay.provinceId,
          toProvinceId: destination.provinceId,
          mode: "road",
          distance: 1,
          capacity: 500,
          used: 0,
          disrupted: false,
        },
      ],
    };
    const world: LivingWorld = {
      ...initial,
      settlements: [origin, relay, destination],
      shipments: [shipment],
      network,
    };

    const rerouted = rerouteShipment(world, shipment.id);
    const result = rerouted.shipments[0];

    expect(result?.route).toEqual([
      origin.provinceId,
      relay.provinceId,
      destination.provinceId,
    ]);
    expect(result?.disrupted).toBe(false);
    expect(result?.routeIndex).toBe(0);
    expect(result?.progress).toBe(0);
    expect(result?.totalProgress).toBe(0);
  });
});

describe("transport route selection", () => {
  it("selects the lowest-distance route rather than the fewest edges", () => {
    const initial = createLivingWorld();
    const network: TransportNetwork = {
      ...initial.network,
      nodes: [
        { provinceId: "A", x: 0, y: 0, hasRail: false, isCoastal: false },
        { provinceId: "B", x: 100, y: 0, hasRail: false, isCoastal: false },
        { provinceId: "C", x: 1, y: 0, hasRail: false, isCoastal: false },
      ],
      edges: [
        {
          fromProvinceId: "A",
          toProvinceId: "B",
          mode: "road",
          distance: 100,
          capacity: 100,
          used: 0,
          disrupted: false,
        },
        {
          fromProvinceId: "A",
          toProvinceId: "C",
          mode: "road",
          distance: 1,
          capacity: 100,
          used: 0,
          disrupted: false,
        },
        {
          fromProvinceId: "C",
          toProvinceId: "B",
          mode: "road",
          distance: 1,
          capacity: 100,
          used: 0,
          disrupted: false,
        },
      ],
    };

    expect(findRoute(network, "A", "B", "road")).toEqual(["A", "C", "B"]);
  });
});

describe("national supply source restrictions", () => {
  it("does not requisition a neighbouring country's stock for a depot", () => {
    const initial = createLivingWorld();
    const destination = initial.settlements[0];
    if (!destination) throw new Error("Expected a destination settlement.");
    const foreign = initial.settlements.find(
      (settlement) => settlement.nationId !== destination.nationId,
    );
    if (!foreign) {
      throw new Error("Expected a neighbouring nation's settlement.");
    }
    const depot = initial.depots.find(
      (entry) => entry.settlementId === destination.id,
    );
    if (!depot) throw new Error("Expected a depot at the destination.");

    const foreignStock = setResource(emptyStock(), "military", 120);
    const network: TransportNetwork = {
      ...initial.network,
      nodes: [
        {
          provinceId: foreign.provinceId,
          x: 0,
          y: 0,
          hasRail: false,
          isCoastal: false,
        },
        {
          provinceId: destination.provinceId,
          x: 1,
          y: 0,
          hasRail: false,
          isCoastal: false,
        },
      ],
      edges: [
        {
          fromProvinceId: foreign.provinceId,
          toProvinceId: destination.provinceId,
          mode: "road",
          distance: 1,
          capacity: 500,
          used: 0,
          disrupted: false,
        },
      ],
    };
    const world: LivingWorld = {
      ...initial,
      settlements: [
        { ...foreign, resources: foreignStock, foodStock: 0 },
        { ...destination, resources: emptyStock(), foodStock: 0 },
      ],
      depots: [{ ...depot, stockpile: emptyStock() }],
      shipments: [],
      network,
    };

    const planned = planSupplyShipments(world);
    expect(planned.shipments).toHaveLength(0);
    expect(
      planned.settlements.find((entry) => entry.id === foreign.id)?.resources
        .military,
    ).toBe(120);
  });
});

describe("population migration across disrupted routes", () => {
  it("does not migrate over a disrupted transport connection", () => {
    const initial = createLivingWorld();
    const first = initial.settlements[0];
    const second = initial.settlements[1];
    if (!first || !second) {
      throw new Error("Expected two starting settlements.");
    }

    const prosperous = {
      ...first,
      population: 10000,
      foodStock: 100000,
      housingCapacity: 20000,
      prosperity: 100,
    };
    const struggling = {
      ...second,
      population: 5000,
      foodStock: 100000,
      housingCapacity: 10000,
      prosperity: 0,
    };
    const world: LivingWorld = {
      ...initial,
      settlements: [prosperous, struggling],
      network: {
        ...initial.network,
        edges: [
          {
            fromProvinceId: prosperous.provinceId,
            toProvinceId: struggling.provinceId,
            mode: "road",
            distance: 1,
            capacity: 500,
            used: 0,
            disrupted: true,
          },
        ],
      },
    };

    const natural = [
      updatePopulation(world, prosperous),
      updatePopulation(world, struggling),
    ];
    const afterMigration = applyPopulationMigration(world, natural);

    expect(afterMigration[0]?.population).toBe(natural[0]?.population);
    expect(afterMigration[1]?.population).toBe(natural[1]?.population);
  });
});

describe("bilateral civilian trade", () => {
  it("trades food for materials without creating resources", () => {
    const initial = createLivingWorld();
    const first = initial.settlements[0];
    const second = initial.settlements[1];
    if (!first || !second) {
      throw new Error("Expected two starting settlements.");
    }
    const market = {
      typeId: "market",
      level: 2,
      monthsRemaining: 0,
      paused: false,
    };
    const exporter = {
      ...first,
      nationId: "belgium",
      population: 1000,
      foodStock: 2000,
      resources: {
        ...emptyStock(),
        food: 2000,
        materials: 0,
      },
      buildings: [market],
      tradeVolume: 0,
    };
    const importer = {
      ...second,
      nationId: "belgium",
      population: 1000,
      foodStock: 0,
      resources: {
        ...emptyStock(),
        food: 0,
        materials: 2000,
      },
      buildings: [market],
      tradeVolume: 0,
    };
    const world: LivingWorld = {
      ...initial,
      network: {
        ...initial.network,
        edges: [
          {
            fromProvinceId: exporter.provinceId,
            toProvinceId: importer.provinceId,
            mode: "road",
            distance: 100,
            capacity: 100,
            used: 0,
            disrupted: false,
          },
        ],
      },
    };

    const result = applyBilateralTrade(world, [exporter, importer]);
    const updatedExporter = result.find(
      (settlement) => settlement.id === exporter.id,
    );
    const updatedImporter = result.find(
      (settlement) => settlement.id === importer.id,
    );

    expect(updatedExporter?.foodStock).toBeLessThan(exporter.foodStock);
    expect(updatedImporter?.foodStock).toBeGreaterThan(importer.foodStock);
    expect(updatedExporter?.resources.materials).toBeGreaterThan(0);
    expect(updatedImporter?.resources.materials).toBeLessThan(
      importer.resources.materials,
    );
    expect(
      (updatedExporter?.foodStock ?? 0) + (updatedImporter?.foodStock ?? 0),
    ).toBe(exporter.foodStock + importer.foodStock);
    expect(
      (updatedExporter?.resources.materials ?? 0) +
        (updatedImporter?.resources.materials ?? 0),
    ).toBe(exporter.resources.materials + importer.resources.materials);
    expect(updatedExporter?.tradeVolume).toBeGreaterThan(0);
    expect(updatedImporter?.tradeVolume).toBeGreaterThan(0);
  });
});

describe("trade-driven prosperity", () => {
  it("raises trade prosperity when realized trade increases", () => {
    const world = createLivingWorld();
    const settlement = world.settlements[0];
    if (!settlement) throw new Error("Expected a starting settlement.");

    const noTrade = computeProsperityFactors(world, {
      ...settlement,
      tradeVolume: 0,
    });
    const activeTrade = computeProsperityFactors(world, {
      ...settlement,
      tradeVolume: 10000,
    });

    expect(activeTrade.trade).toBeGreaterThan(noTrade.trade);
  });

  it("does not trade across national borders or over disrupted links", () => {
    const initial = createLivingWorld();
    const first = initial.settlements[0];
    const second = initial.settlements[1];
    const foreign = initial.settlements.find(
      (settlement) => settlement.nationId !== first?.nationId,
    );
    if (!first || !second || !foreign) {
      throw new Error("Expected domestic and foreign settlements.");
    }

    const market = {
      typeId: "market",
      level: 2,
      monthsRemaining: 0,
      paused: false,
    };
    const exporter = {
      ...first,
      nationId: "belgium",
      foodStock: 2000,
      resources: {
        ...emptyStock(),
        food: 2000,
      },
      buildings: [market],
      tradeVolume: 0,
    };
    const domesticImporter = {
      ...second,
      nationId: "belgium",
      foodStock: 0,
      resources: {
        ...emptyStock(),
        materials: 2000,
      },
      buildings: [market],
      tradeVolume: 0,
    };
    const foreignImporter = {
      ...foreign,
      foodStock: 0,
      resources: {
        ...emptyStock(),
        materials: 2000,
      },
      buildings: [market],
      tradeVolume: 0,
    };
    const world: LivingWorld = {
      ...initial,
      network: {
        ...initial.network,
        edges: [
          {
            fromProvinceId: exporter.provinceId,
            toProvinceId: domesticImporter.provinceId,
            mode: "road",
            distance: 100,
            capacity: 100,
            used: 0,
            disrupted: true,
          },
          {
            fromProvinceId: exporter.provinceId,
            toProvinceId: foreignImporter.provinceId,
            mode: "road",
            distance: 100,
            capacity: 100,
            used: 0,
            disrupted: false,
          },
        ],
      },
    };

    const result = applyBilateralTrade(world, [
      exporter,
      domesticImporter,
      foreignImporter,
    ]);

    expect(result.every((settlement) => settlement.tradeVolume === 0)).toBe(
      true,
    );
    expect(
      result.find((settlement) => settlement.id === exporter.id)?.foodStock,
    ).toBe(exporter.foodStock);
    expect(
      result.find((settlement) => settlement.id === domesticImporter.id)
        ?.foodStock,
    ).toBe(domesticImporter.foodStock);
    expect(
      result.find((settlement) => settlement.id === foreignImporter.id)
        ?.resources.materials,
    ).toBe(foreignImporter.resources.materials);
  });
});

describe("national population movement", () => {
  it("does not move residents across a national border", () => {
    const initial = createLivingWorld();
    const first = initial.settlements[0];
    const foreign = initial.settlements.find(
      (settlement) => settlement.nationId !== first?.nationId,
    );
    if (!first || !foreign) {
      throw new Error("Expected two settlements from different nations.");
    }

    const source = {
      ...first,
      population: 10000,
      foodStock: 100000,
      housingCapacity: 20000,
      prosperity: 0,
    };
    const destination = {
      ...foreign,
      population: 5000,
      foodStock: 100000,
      housingCapacity: 10000,
      prosperity: 100,
    };
    const world: LivingWorld = {
      ...initial,
      settlements: [source, destination],
      network: {
        ...initial.network,
        edges: [
          {
            fromProvinceId: source.provinceId,
            toProvinceId: destination.provinceId,
            mode: "road",
            distance: 1,
            capacity: 500,
            used: 0,
            disrupted: false,
          },
        ],
      },
    };
    const natural = [
      updatePopulation(world, source),
      updatePopulation(world, destination),
    ];
    const after = applyPopulationMigration(world, natural);

    expect(after[0]?.population).toBe(natural[0]?.population);
    expect(after[1]?.population).toBe(natural[1]?.population);
  });
});

describe("transport mode separation", () => {
  it("keeps road and rail paths on their matching edge types", () => {
    const initial = createLivingWorld();
    const network: TransportNetwork = {
      ...initial.network,
      edges: [
        {
          fromProvinceId: "A",
          toProvinceId: "B",
          mode: "rail",
          distance: 1,
          capacity: 400,
          used: 0,
          disrupted: false,
        },
        {
          fromProvinceId: "A",
          toProvinceId: "C",
          mode: "road",
          distance: 2,
          capacity: 100,
          used: 0,
          disrupted: false,
        },
        {
          fromProvinceId: "C",
          toProvinceId: "B",
          mode: "road",
          distance: 2,
          capacity: 100,
          used: 0,
          disrupted: false,
        },
      ],
    };

    expect(findRoute(network, "A", "B", "road")).toEqual(["A", "C", "B"]);
    expect(findRoute(network, "A", "B", "rail")).toEqual(["A", "B"]);
  });
});

describe("route-based convoy movement", () => {
  it("moves by route distance and renders along intermediate provinces", () => {
    const initial = createLivingWorld();
    const origin = initial.settlements[0];
    const destination = initial.settlements[1];
    if (!origin || !destination) {
      throw new Error("Expected two starting settlements.");
    }

    const middleProvince = "TEST-TRANSIT-MID";
    const route = [origin.provinceId, middleProvince, destination.provinceId];
    const shipment: SupplyShipment = {
      id: "route-distance-regression",
      mode: "truck",
      nationId: origin.nationId,
      fromSettlementId: origin.id,
      toSettlementId: destination.id,
      cargo: emptyStock(),
      route,
      routeIndex: 0,
      progress: 0,
      totalProgress: 0,
      capacity: 120,
      disrupted: false,
      delivered: false,
    };
    const world: LivingWorld = {
      ...initial,
      shipments: [shipment],
      network: {
        nodes: [
          {
            provinceId: origin.provinceId,
            x: 0,
            y: 0,
            hasRail: false,
            isCoastal: false,
          },
          {
            provinceId: middleProvince,
            x: 10,
            y: 0,
            hasRail: false,
            isCoastal: false,
          },
          {
            provinceId: destination.provinceId,
            x: 10,
            y: 20,
            hasRail: false,
            isCoastal: false,
          },
        ],
        edges: [
          {
            fromProvinceId: origin.provinceId,
            toProvinceId: middleProvince,
            mode: "road",
            distance: 10,
            capacity: 100,
            used: 0,
            disrupted: false,
          },
          {
            fromProvinceId: middleProvince,
            toProvinceId: destination.provinceId,
            mode: "road",
            distance: 20,
            capacity: 100,
            used: 0,
            disrupted: false,
          },
        ],
      },
    };

    const afterOneTick = advanceShipments(world);
    const firstShipment = afterOneTick.shipments[0];
    expect(firstShipment?.routeIndex).toBe(0);
    expect(firstShipment?.progress).toBeCloseTo(0.2);
    expect(firstShipment?.totalProgress).toBeCloseTo(2 / 30);

    const firstSnapshot = buildRenderSnapshot(afterOneTick, []);
    expect(firstSnapshot.convoys[0]?.x).toBeCloseTo(2);
    expect(firstSnapshot.convoys[0]?.y).toBe(0);

    let afterFiveTicks = afterOneTick;
    for (let tick = 0; tick < 4; tick++) {
      afterFiveTicks = advanceShipments(afterFiveTicks);
    }
    const nextLegShipment = afterFiveTicks.shipments[0];
    expect(nextLegShipment?.routeIndex).toBe(1);
    expect(nextLegShipment?.progress).toBe(0);
    expect(nextLegShipment?.totalProgress).toBeCloseTo(1 / 3);

    const middleSnapshot = buildRenderSnapshot(afterFiveTicks, []);
    expect(middleSnapshot.convoys[0]?.x).toBe(10);
    expect(middleSnapshot.convoys[0]?.y).toBe(0);
  });
});

describe("autonomous shipment rerouting", () => {
  it("reroutes a disrupted convoy on the next living-world tick", () => {
    const initial = createLivingWorld();
    const origin = initial.settlements[0];
    const relay = initial.settlements[1];
    const destination = initial.settlements[2];
    if (!origin || !relay || !destination) {
      throw new Error("Expected three starting settlements.");
    }

    const shipment: SupplyShipment = {
      id: "autonomous-reroute-regression",
      mode: "truck",
      nationId: origin.nationId,
      fromSettlementId: origin.id,
      toSettlementId: destination.id,
      cargo: emptyStock(),
      route: [origin.provinceId, destination.provinceId],
      routeIndex: 0,
      progress: 0.6,
      totalProgress: 0.6,
      capacity: 120,
      disrupted: true,
      delivered: false,
    };
    const world: LivingWorld = {
      ...initial,
      shipments: [shipment],
      network: {
        ...initial.network,
        edges: [
          {
            fromProvinceId: origin.provinceId,
            toProvinceId: destination.provinceId,
            mode: "road",
            distance: 20,
            capacity: 100,
            used: 0,
            disrupted: true,
          },
          {
            fromProvinceId: origin.provinceId,
            toProvinceId: relay.provinceId,
            mode: "road",
            distance: 10,
            capacity: 100,
            used: 0,
            disrupted: false,
          },
          {
            fromProvinceId: relay.provinceId,
            toProvinceId: destination.provinceId,
            mode: "road",
            distance: 10,
            capacity: 100,
            used: 0,
            disrupted: false,
          },
        ],
      },
    };

    const result = advanceLivingWorld(world, []);
    const rerouted = result.world.shipments.find(
      (entry) => entry.id === shipment.id,
    );
    expect(rerouted?.route).toEqual([
      origin.provinceId,
      relay.provinceId,
      destination.provinceId,
    ]);
    expect(rerouted?.disrupted).toBe(false);
    expect(rerouted?.routeIndex).toBe(0);
    expect(rerouted?.progress).toBe(0);
    expect(rerouted?.totalProgress).toBe(0);
  });
});

describe("local depot replenishment", () => {
  it("transfers co-located settlement stock directly into its depot", () => {
    const initial = createLivingWorld();
    const originalDepot = initial.depots[0];
    if (!originalDepot) throw new Error("Expected a starting supply depot.");
    const originalSettlement = initial.settlements.find(
      (settlement) => settlement.id === originalDepot.settlementId,
    );
    if (!originalSettlement) {
      throw new Error("Expected the depot's local settlement.");
    }

    const settlement = {
      ...originalSettlement,
      resources: setResource(emptyStock(), "military", 120),
      foodStock: 0,
    };
    const depot = {
      ...originalDepot,
      stockpile: emptyStock(),
    };
    const world: LivingWorld = {
      ...initial,
      settlements: [settlement],
      depots: [depot],
      shipments: [],
    };

    const result = planSupplyShipments(world);

    expect(result.shipments).toHaveLength(0);
    expect(result.depots[0]?.stockpile.military).toBe(120);
    expect(result.settlements[0]?.resources.military).toBe(0);
  });
});

describe("paused construction projects", () => {
  it("preserves remaining time and reserved resources until resumed", () => {
    const initial = createLivingWorld();
    const original = initial.settlements[0];
    if (!original) throw new Error("Expected a starting settlement.");

    const committed = setResource(emptyStock(), "materials", 50);
    const project: ConstructionProject = {
      id: "paused-house-project",
      typeId: "house",
      monthsRemaining: 2,
      totalMonths: 2,
      committed,
      paused: true,
    };
    const settlement = {
      ...original,
      buildings: [],
      constructionQueue: [project],
      resources: emptyStock(),
      foodStock: 0,
    };
    const world: LivingWorld = {
      ...initial,
      settlements: [settlement],
      depots: [],
      shipments: [],
      network: { ...initial.network, edges: [] },
    };

    const advanced = advanceEconomyMonth(world);
    const stillPaused = advanced.settlements[0]?.constructionQueue.find(
      (item) => item.id === project.id,
    );

    expect(stillPaused?.monthsRemaining).toBe(2);
    expect(stillPaused?.paused).toBe(true);
    expect(stillPaused?.committed).toEqual(committed);
    expect(
      advanced.settlements[0]?.buildings.some(
        (building) => building.typeId === project.typeId,
      ),
    ).toBe(false);
  });
});

describe("integrated military supply path", () => {
  it("moves remote stock to a depot before the regiment consumes it", () => {
    const initial = createLivingWorld();
    const source = initial.settlements.find(
      (settlement) => settlement.id === "bel-antwerp",
    );
    const destination = initial.settlements.find(
      (settlement) => settlement.id === "bel-brussels",
    );
    if (!source || !destination) {
      throw new Error("Expected Antwerp and Brussels starting settlements.");
    }
    const originalDepot = initial.depots.find(
      (depot) => depot.settlementId === destination.id,
    );
    if (!originalDepot) {
      throw new Error("Expected Brussels to have a supply depot.");
    }

    const sourceStock = setResource(emptyStock(), "military", 120);
    const empty = emptyStock();
    const world: LivingWorld = {
      ...initial,
      settlements: [
        { ...source, resources: sourceStock, foodStock: 0 },
        { ...destination, resources: empty, foodStock: 0 },
      ],
      depots: [{ ...originalDepot, stockpile: empty }],
      shipments: [],
      network: {
        nodes: [
          {
            provinceId: source.provinceId,
            x: 0,
            y: 0,
            hasRail: false,
            isCoastal: false,
          },
          {
            provinceId: destination.provinceId,
            x: 30,
            y: 0,
            hasRail: false,
            isCoastal: false,
          },
        ],
        edges: [
          {
            fromProvinceId: source.provinceId,
            toProvinceId: destination.provinceId,
            mode: "road",
            distance: 30,
            capacity: 500,
            used: 0,
            disrupted: false,
          },
        ],
      },
    };
    const regiment = {
      id: "brussels-supply-test",
      name: "Brussels Garrison",
      nationId: destination.nationId,
      branch: "infantry",
      personnel: 1000,
      organization: 100,
      readiness: 100,
      currentProvinceId: destination.provinceId,
      order: { type: "hold" },
      supply: {
        condition: 100,
        supplies: emptyStock(),
        required: emptyStock(),
        sourceDepotId: null,
        incoming: [],
        shortage: false,
        supplyDays: 30,
      },
    };

    let state = advanceLivingWorld(world, [regiment]);
    expect(state.world.shipments).toHaveLength(1);
    expect(state.world.shipments[0]?.delivered).toBe(false);
    expect(state.world.depots[0]?.stockpile.military).toBe(0);
    expect(state.regiments[0]?.supply.shortage).toBe(true);

    for (let tick = 0; tick < 15; tick++) {
      state = advanceLivingWorld(state.world, state.regiments);
    }

    expect(state.world.shipments[0]?.delivered).toBe(true);
    expect(state.world.depots[0]?.stockpile.military).toBe(114);
    expect(state.regiments[0]?.supply.sourceDepotId).toBe(originalDepot.id);
  });
});


describe("multi-hop supply source selection", () => {
  it("draws stock from a same-nation settlement across multiple provinces", () => {
    const initial = createLivingWorld();
    const depot = initial.depots[0];
    if (!depot) throw new Error("Expected a starting depot.");
    const destination = initial.settlements.find(
      (settlement) => settlement.id === depot.settlementId,
    );
    const source = initial.settlements.find(
      (settlement) => settlement.id !== depot.settlementId,
    );
    if (!destination || !source) {
      throw new Error("Expected two starting settlements.");
    }

    const remoteSource = {
      ...source,
      nationId: destination.nationId,
      resources: setResource(emptyStock(), "military", 120),
      foodStock: 0,
    };
    const localDestination = {
      ...destination,
      resources: emptyStock(),
      foodStock: 0,
    };
    const relayProvinceId = "TEST-SUPPLY-RELAY";
    const world: LivingWorld = {
      ...initial,
      settlements: [remoteSource, localDestination],
      depots: [
        {
          ...depot,
          stockpile: emptyStock(),
          capacity: 1000,
        },
      ],
      shipments: [],
      network: {
        nodes: [
          {
            provinceId: remoteSource.provinceId,
            x: 0,
            y: 0,
            hasRail: false,
            isCoastal: false,
          },
          {
            provinceId: relayProvinceId,
            x: 10,
            y: 0,
            hasRail: false,
            isCoastal: false,
          },
          {
            provinceId: localDestination.provinceId,
            x: 20,
            y: 0,
            hasRail: false,
            isCoastal: false,
          },
        ],
        edges: [
          {
            fromProvinceId: remoteSource.provinceId,
            toProvinceId: relayProvinceId,
            mode: "road",
            distance: 10,
            capacity: 100,
            used: 0,
            disrupted: false,
          },
          {
            fromProvinceId: relayProvinceId,
            toProvinceId: localDestination.provinceId,
            mode: "road",
            distance: 10,
            capacity: 100,
            used: 0,
            disrupted: false,
          },
        ],
      },
    };

    const planned = planSupplyShipments(world);
    const shipment = planned.shipments[0];

    expect(shipment?.route).toEqual([
      remoteSource.provinceId,
      relayProvinceId,
      localDestination.provinceId,
    ]);
    expect(
      planned.settlements.find(
        (settlement) => settlement.id === remoteSource.id,
      )?.resources.military,
    ).toBe(0);
    expect(
      planned.depots[0]?.stockpile.military,
    ).toBe(0);
  });
});
