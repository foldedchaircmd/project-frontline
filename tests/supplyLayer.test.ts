import { describe, expect, it } from "vitest";
import { testFormationState } from "../src/data/testFormations";
import { testMapPositions } from "../src/data/testMapPositions";
import { testSupplyState } from "../src/data/testSupplyNetwork";
import { getSupplyShipmentMapPosition } from "../src/ui/map/supplyLayer";
import { stepSupplyNetwork } from "../src/sim/supply";

describe("supply convoy map positions", () => {
  it("interpolates a convoy along its road or rail route", () => {
    const formation = testFormationState.formations.find((item) => item.id === "west-infantry-1");
    expect(formation).toBeDefined();
    if (!formation) return;
    const supply = stepSupplyNetwork(testSupplyState, [formation], 1);
    const shipment = supply.shipments.find((item) => item.destinationNodeId === "west-meadow");
    expect(shipment).toBeDefined();
    if (!shipment) return;
    const position = getSupplyShipmentMapPosition(shipment, supply, testMapPositions, 0.5);
    const from = testMapPositions.p05;
    const to = testMapPositions.p06;
    expect(position).toEqual({
      longitude: from.longitude + (to.longitude - from.longitude) * 0.25,
      latitude: from.latitude + (to.latitude - from.latitude) * 0.25,
    });
  });

  it("rejects invalid fractional simulation time", () => {
    const formation = testFormationState.formations[0];
    expect(formation).toBeDefined();
    if (!formation) return;
    const supply = stepSupplyNetwork(testSupplyState, [formation], 1);
    const shipment = supply.shipments[0];
    expect(shipment).toBeDefined();
    if (!shipment) return;
    expect(() => getSupplyShipmentMapPosition(shipment, supply, testMapPositions, 1))
      .toThrow("Partial tick");
  });
});
