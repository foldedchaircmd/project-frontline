import { describe, expect, it } from "vitest";
import {
  validateScenario,
  type FactionDefinition,
  type ScenarioContext,
  type ScenarioDefinition,
} from "../src/sim/scenario";

const factions: readonly FactionDefinition[] = [
  { id: "north", name: "Northern Test Faction", colour: "#405a70" },
  { id: "south", name: "Southern Test Faction", colour: "#875c48" },
  { id: "observer", name: "Observer Test Faction", colour: "#777777" },
];

const context: ScenarioContext = {
  factions,
  theatreId: "test-theatre",
  provinceIds: new Set(["north-capital", "south-capital", "frontier", "observer-port"]),
};

// Synthetic fixture only. It carries no historical claims.
const validScenario: ScenarioDefinition = {
  id: "synthetic-test",
  title: "Synthetic Test Scenario",
  startDate: "1939-09-01",
  theatreId: "test-theatre",
  participants: [
    { factionId: "north", capitalProvinceId: "north-capital" },
    { factionId: "south", capitalProvinceId: "south-capital" },
  ],
  ownership: {
    "north-capital": "north",
    "south-capital": "south",
    frontier: "north",
  },
};

function withScenario(overrides: Partial<ScenarioDefinition>): ScenarioDefinition {
  return { ...validScenario, ...overrides };
}

describe("validateScenario", () => {
  it("accepts a valid dated scenario with unowned neutral provinces", () => {
    expect(validateScenario(validScenario, context)).toEqual([]);
    expect(Object.hasOwn(validScenario.ownership, "observer-port")).toBe(false);
  });

  it("accepts a real leap-day date", () => {
    expect(validateScenario(withScenario({ startDate: "2020-02-29" }), context)).toEqual([]);
  });

  it.each(["", "1939-2-01", "1939-02-29", "2021-04-31", "not-a-date"])(
    "rejects invalid calendar date %s",
    (startDate) => {
      const issues = validateScenario(withScenario({ startDate }), context);
      expect(issues.map((issue) => issue.code)).toContain("invalid-start-date");
    },
  );

  it("reports empty scenario identifiers and titles", () => {
    const issues = validateScenario(withScenario({ id: "  ", title: "" }), context);
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["invalid-scenario-id", "invalid-scenario-title"]),
    );
  });

  it("reports a theatre mismatch", () => {
    const issues = validateScenario(withScenario({ theatreId: "other-theatre" }), context);
    expect(issues.map((issue) => issue.code)).toContain("theatre-mismatch");
  });

  it("reports empty and duplicate faction catalogue IDs", () => {
    const invalidContext: ScenarioContext = {
      ...context,
      factions: [
        { id: " ", name: "Empty ID", colour: "#000000" },
        { id: "north", name: "One", colour: "#111111" },
        { id: "north", name: "Two", colour: "#222222" },
      ],
    };
    const issues = validateScenario(validScenario, invalidContext);
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["invalid-faction-id", "duplicate-faction-id"]),
    );
  });

  it("reports unknown and duplicate scenario participants", () => {
    const issues = validateScenario(
      withScenario({
        participants: [
          { factionId: "north", capitalProvinceId: "north-capital" },
          { factionId: "north", capitalProvinceId: "north-capital" },
          { factionId: "unknown", capitalProvinceId: "frontier" },
        ],
      }),
      context,
    );
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["duplicate-participant", "unknown-faction"]),
    );
  });

  it("reports missing and nonexistent capitals", () => {
    const issues = validateScenario(
      withScenario({
        participants: [
          { factionId: "north", capitalProvinceId: "" },
          { factionId: "south", capitalProvinceId: "lost-city" },
        ],
      }),
      context,
    );
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["missing-capital", "unknown-province"]),
    );
  });

  it("requires each participating faction to own its capital", () => {
    const issues = validateScenario(
      withScenario({
        ownership: {
          ...validScenario.ownership,
          "north-capital": "south",
        },
      }),
      context,
    );
    expect(issues.map((issue) => issue.code)).toContain("capital-not-owned");
  });

  it("rejects ownership entries for unknown provinces and factions", () => {
    const issues = validateScenario(
      withScenario({
        ownership: {
          ...validScenario.ownership,
          "unknown-province": "north",
          frontier: "unlisted-faction",
        },
      }),
      context,
    );
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["unknown-province", "unknown-faction"]),
    );
  });

  it("rejects ownership assigned to a faction that is not participating", () => {
    const issues = validateScenario(
      withScenario({
        ownership: {
          ...validScenario.ownership,
          "observer-port": "observer",
        },
      }),
      context,
    );
    expect(issues).toContainEqual({
      code: "owner-not-participating",
      subject: "observer-port",
    });
  });

  it("does not mutate scenario or context data", () => {
    const before = JSON.stringify(validScenario);
    validateScenario(validScenario, context);
    expect(JSON.stringify(validScenario)).toBe(before);
  });
});
