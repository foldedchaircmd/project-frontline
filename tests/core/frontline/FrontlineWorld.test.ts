import { projectBeneluxCoordinate } from "@frontline/core/BeneluxProjection";
import {
  advanceFrontlineTick,
  cancelRegimentOrder,
  createLowCountriesWorld,
  issueDefendOrder,
  issueHoldOrder,
  frontLineContacts,
  issueMoveOrder,
  provinceAt,
  setProvinceController,
} from "@frontline/core/index";
import { describe, expect, it } from "vitest";

describe("Project Frontline Low Countries geography", () => {
  it("loads all twenty-six present-day Benelux Admin-1 regions", () => {
    const world = createLowCountriesWorld();
    expect(world.provinces).toHaveLength(26);
    expect(world.provinces.every((province) => province.geometry)).toBe(true);
    expect(world.provinces.map((province) => province.id)).toContain(
      "BEL-3480",
    );
    expect(world.provinces.map((province) => province.id)).toContain(
      "NLD-3483",
    );
    expect(world.provinces.map((province) => province.id)).toContain("LUX-908");
    expect(world.nations.map((nation) => nation.id)).toEqual([
      "belgium",
      "netherlands",
      "luxembourg",
    ]);
  });

  it("locates Antwerp, Breda and Luxembourg City in their respective regions", () => {
    const world = createLowCountriesWorld();
    expect(provinceAt(world.provinces, 4.4025, 51.2194)?.id).toBe("BEL-3480");
    expect(provinceAt(world.provinces, 4.477, 51.571)?.id).toBe("NLD-3483");
    expect(provinceAt(world.provinces, 6.1296, 49.6116)?.id).toBe("LUX-908");
  });

  it("derives the Belgian-Dutch border from shared polygon segments", () => {
    const world = createLowCountriesWorld();
    expect(
      frontLineContacts(world).some(
        (contact) =>
          contact.provinceId === "BEL-3480" &&
          contact.neighbourProvinceId === "NLD-3483",
      ),
    ).toBe(true);
  });

  it("projects the regional anchors into the OpenFront Benelux map", () => {
    const anchors = [
      { lon: 5.7972, lat: 53.0886, x: 1046, y: 265 },
      { lon: 6.6177, lat: 52.8614, x: 1308, y: 380 },
      { lon: 5.9373, lat: 52.0635, x: 1044, y: 555 },
      { lon: 5.1896, lat: 51.5594, x: 812, y: 772 },
      { lon: 4.2184, lat: 51.0333, x: 615, y: 930 },
      { lon: 4.9847, lat: 50.3137, x: 762, y: 1038 },
      { lon: 6.0718, lat: 49.7667, x: 1052, y: 1173 },
    ];
    for (const anchor of anchors) {
      const projected = projectBeneluxCoordinate(
        anchor.lon,
        anchor.lat,
        1604,
        1444,
      );
      expect(
        Math.hypot(projected.x - anchor.x, projected.y - anchor.y),
      ).toBeLessThan(60);
    }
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

  it("moves an independent regiment through a friendly province route", () => {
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

  it("rejects movement into enemy-held territory", () => {
    const result = issueMoveOrder(
      createLowCountriesWorld(),
      "nld-1-infantry",
      "BEL-3480",
    );
    expect(result).toEqual({ ok: false, error: "destination-not-friendly" });
  });

  it("stops a march when the next province is captured", () => {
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

  it("is deterministic for the same world and tick", () => {
    const world = createLowCountriesWorld();
    const result = issueMoveOrder(world, "nld-1-infantry", "NLD-898");
    if (!result.ok) throw new Error(result.error);
    expect(advanceFrontlineTick(result.world)).toEqual(
      advanceFrontlineTick(result.world),
    );
  });
});


describe("regiment stance and order controls", () => {
  it("sets a regiment to hold and keeps that order across simulation ticks", () => {
    const world = createLowCountriesWorld();
    const held = issueHoldOrder(world, "nld-1-infantry");
    const regiment = held.regiments.find(
      (item) => item.id === "nld-1-infantry",
    );

    expect(regiment?.order).toEqual({ type: "hold" });
    expect(
      advanceFrontlineTick(advanceFrontlineTick(held)).regiments.find(
        (item) => item.id === "nld-1-infantry",
      )?.order,
    ).toEqual({ type: "hold" });
  });

  it("sets a distinct defend order and keeps the regiment in its province", () => {
    const world = createLowCountriesWorld();
    const defended = issueDefendOrder(world, "nld-1-infantry");
    const firstTick = advanceFrontlineTick(defended);
    const regiment = firstTick.regiments.find(
      (item) => item.id === "nld-1-infantry",
    );

    expect(regiment?.currentProvinceId).toBe("NLD-3483");
    expect(regiment?.order).toEqual({ type: "defend" });
  });

  it("cancels a march at the regiment's current province", () => {
    const world = createLowCountriesWorld();
    const marching = issueMoveOrder(world, "nld-1-infantry", "NLD-898");
    if (!marching.ok) throw new Error(marching.error);

    const cancelled = cancelRegimentOrder(
      marching.world,
      "nld-1-infantry",
    );
    const regiment = cancelled.regiments.find(
      (item) => item.id === "nld-1-infantry",
    );

    expect(regiment?.currentProvinceId).toBe("NLD-3483");
    expect(regiment?.order).toEqual({ type: "hold" });
  });
});
