import {
  advanceFrontlineTick,
  createLowCountriesWorld,
  frontLineContacts,
  issueMoveOrder,
  provinceAt,
  setProvinceController,
} from "@frontline/core/index";
import { describe, expect, it } from "vitest";

describe("Project Frontline Low Countries geography", () => {
  it("loads twelve real Admin-1 provinces with Natural Earth provenance", () => {
    const world = createLowCountriesWorld();
    expect(world.provinces).toHaveLength(12);
    expect(world.provinces.every((province) => province.geometry)).toBe(true);
    expect(world.provinces.map((province) => province.id)).toContain(
      "BEL-3480",
    );
    expect(world.provinces.map((province) => province.id)).toContain(
      "NLD-3483",
    );
  });

  it("locates Antwerp and Breda in their respective province polygons", () => {
    const world = createLowCountriesWorld();
    expect(provinceAt(world.provinces, 4.4025, 51.2194)?.id).toBe("BEL-3480");
    expect(provinceAt(world.provinces, 4.477, 51.571)?.id).toBe("NLD-3483");
  });

  it("derives a real Belgian-Dutch frontier from shared polygon edges", () => {
    const world = createLowCountriesWorld();
    expect(
      frontLineContacts(world).some(
        (contact) =>
          contact.provinceId === "BEL-3480" &&
          contact.neighbourProvinceId === "NLD-3483",
      ),
    ).toBe(true);
  });
});

describe("Frontline control and regimental movement", () => {
  it("keeps sovereignty separate from current control", () => {
    const world = createLowCountriesWorld();
    const occupied = setProvinceController(world, "BEL-3480", "netherlands");

    expect(occupied.sovereigntyByProvince["BEL-3480"]).toBe("belgium");
    expect(occupied.controllerByProvince["BEL-3480"]).toBe("netherlands");
    expect(world.controllerByProvince["BEL-3480"]).toBe("belgium");
  });

  it("moves an independent regiment along a friendly provincial route over fixed ticks", () => {
    const world = createLowCountriesWorld();
    const result = issueMoveOrder(world, "nld-1-infantry", "NLD-898");
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.route).toEqual(["NLD-3483", "NLD-898"]);

    const firstTick = advanceFrontlineTick(result.world);
    expect(firstTick.tick).toBe(1);
    expect(
      firstTick.regiments.find((item) => item.id === "nld-1-infantry")
        ?.currentProvinceId,
    ).toBe("NLD-3483");

    const secondTick = advanceFrontlineTick(firstTick);
    const regiment = secondTick.regiments.find(
      (item) => item.id === "nld-1-infantry",
    );
    expect(secondTick.tick).toBe(2);
    expect(regiment?.currentProvinceId).toBe("NLD-898");
    expect(regiment?.order).toEqual({ type: "hold" });
  });

  it("rejects an order into enemy-controlled territory", () => {
    const result = issueMoveOrder(
      createLowCountriesWorld(),
      "nld-1-infantry",
      "BEL-3480",
    );
    expect(result).toEqual({ ok: false, error: "destination-not-friendly" });
  });

  it("cancels the next movement step if control changes before arrival", () => {
    const world = createLowCountriesWorld();
    const result = issueMoveOrder(world, "nld-1-infantry", "NLD-898");
    if (!result.ok) throw new Error(result.error);
    const waiting = advanceFrontlineTick(result.world);
    const occupied = setProvinceController(waiting, "NLD-898", "belgium");
    const stopped = advanceFrontlineTick(occupied);
    const regiment = stopped.regiments.find(
      (item) => item.id === "nld-1-infantry",
    );

    expect(regiment?.currentProvinceId).toBe("NLD-3483");
    expect(regiment?.order).toEqual({ type: "hold" });
  });

  it("produces identical results for the same world and tick", () => {
    const world = createLowCountriesWorld();
    const result = issueMoveOrder(world, "nld-1-infantry", "NLD-898");
    if (!result.ok) throw new Error(result.error);
    expect(advanceFrontlineTick(result.world)).toEqual(
      advanceFrontlineTick(result.world),
    );
  });
});
