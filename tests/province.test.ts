import { describe, expect, it } from "vitest";
import { testTheatre } from "../src/data/testTheatre";
import {
  TERRAIN_TYPES,
  validateTheatre,
  type IssueCode,
  type Province,
  type Terrain,
  type Theatre,
} from "../src/sim/province";

const province = (
  id: string,
  neighbourIds: string[],
  extra: Partial<Province> = {},
): Province => ({
  id,
  name: id,
  terrain: "plains",
  ownerId: "f",
  neighbourIds,
  ...extra,
});

const theatre = (...provinces: Province[]): Theatre => ({
  factions: [{ id: "f", name: "Faction" }],
  provinces,
});

const invalid: [IssueCode, Theatre][] = [
  ["no-provinces", theatre()],
  [
    "invalid-faction-id",
    { ...theatre(province("a", [])), factions: [{ id: "  ", name: "Invalid" }] },
  ],
  [
    "duplicate-faction-id",
    { ...theatre(province("a", [])), factions: [{ id: "f", name: "One" }, { id: "f", name: "Two" }] },
  ],
  ["invalid-province-id", theatre(province(" ", []))],
  ["duplicate-province-id", theatre(province("a", []), province("a", []))],
  ["invalid-neighbour-id", theatre(province("a", ["  "]))],
  ["unknown-owner", theatre(province("a", [], { ownerId: "missing" }))],
  ["invalid-terrain", theatre(province("a", [], { terrain: "lava" as Terrain }))],
  ["missing-neighbour", theatre(province("a", ["missing"]))],
  ["self-neighbour", theatre(province("a", ["a"]))],
  ["duplicate-neighbour", theatre(province("a", ["b", "b"]), province("b", ["a"]))],
  ["asymmetric-adjacency", theatre(province("a", ["b"]), province("b", []))],
  ["disconnected", theatre(province("a", ["b"]), province("b", ["a"]), province("c", []))],
];

describe("validateTheatre", () => {
  it("accepts a small valid theatre", () => {
    expect(validateTheatre(theatre(province("a", ["b"]), province("b", ["a"])))).toEqual([]);
  });

  it.each(invalid)("reports %s", (code, data) => {
    expect(validateTheatre(data).map((issue) => issue.code)).toContain(code);
  });

  it("names every province unreachable through reciprocal links", () => {
    const split = theatre(
      province("a", ["b"]),
      province("b", ["a"]),
      province("c", ["d"]),
      province("d", ["c"]),
    );

    expect(validateTheatre(split)).toEqual([
      { code: "disconnected", subject: "c" },
      { code: "disconnected", subject: "d" },
    ]);
  });

  it("does not treat one-way links as valid connectivity", () => {
    const oneWay = theatre(province("a", ["b"]), province("b", []));
    const codes = validateTheatre(oneWay).map((issue) => issue.code);

    expect(codes).toContain("asymmetric-adjacency");
    expect(codes).toContain("disconnected");
  });
});

describe("test theatre", () => {
  it("has 12 provinces and breaks no rules", () => {
    expect(testTheatre.provinces).toHaveLength(12);
    expect(validateTheatre(testTheatre)).toEqual([]);
  });

  it("uses all six supported terrain types", () => {
    const usedTerrain = new Set(testTheatre.provinces.map((item) => item.terrain));
    expect(usedTerrain).toEqual(new Set(TERRAIN_TYPES));
  });

  it("splits ownership evenly between the two test factions", () => {
    const countByFaction = Object.fromEntries(
      testTheatre.factions.map((faction) => [
        faction.id,
        testTheatre.provinces.filter((item) => item.ownerId === faction.id).length,
      ]),
    );

    expect(countByFaction).toEqual({ west: 6, east: 6 });
  });
});
