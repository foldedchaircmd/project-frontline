import { createLivingWorld } from "@frontline/core/living/World";
import { consumeRegimentSupplies } from "@frontline/core/living/Logistics";
import { emptyStock } from "@frontline/core/living/Buildings";
import { describe, expect, it } from "vitest";

describe("regiment supply accounting", () => {
  it("deducts a requirement across depot and settlement without going negative", () => {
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
        entry.id === depot.id
          ? { ...entry, stockpile: depotStock }
          : entry,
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

  it("consumes available stock without creating negative carried supplies on shortage", () => {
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
