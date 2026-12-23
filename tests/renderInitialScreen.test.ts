import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/sim/initialState";
import { renderInitialScreen } from "../src/ui/renderInitialScreen";

describe("renderInitialScreen", () => {
  it("shows the project title and empty-theatre state", () => {
    const markup = renderInitialScreen(createInitialState());

    expect(markup).toContain("<h1>Project Frontline</h1>");
    expect(markup).toContain("<h2 id=\"stage-heading\">No theatre loaded.</h2>");
    expect(markup).toContain("Seed 1. The simulation is ready for a scenario.");
  });

  it("labels the empty map and reports no active orders", () => {
    const markup = renderInitialScreen(createInitialState());

    expect(markup).toContain('aria-label="Empty theatre map; no scenario selected"');
    expect(markup).toContain("NO ACTIVE ORDERS");
  });
});
