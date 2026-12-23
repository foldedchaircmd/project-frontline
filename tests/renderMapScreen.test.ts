import { describe, expect, it } from "vitest";
import { renderMapScreen } from "../src/ui/renderMapScreen";

describe("renderMapScreen", () => {
  it("shows the title, a keyboard-reachable map and zoom controls", () => {
    const markup = renderMapScreen();

    expect(markup).toContain("<h1>Project Frontline</h1>");
    expect(markup).toContain('<canvas tabindex="0"');
    expect(markup).toContain('data-zoom="fit"');
    expect(markup).toContain('data-plan-kind="defensive-line"');
    expect(markup).toContain('data-plan-kind="offensive-axis"');
    expect(markup).toContain('data-plan-kind="fallback-line"');
    expect(markup).toContain('data-fallback-parent');
    expect(markup).toContain('data-confirm-plan');
    expect(markup).toContain('data-plan-assignments');
    expect(markup).toContain('data-select-formation="west-infantry-2"');
  });

  it("states the data source and what the map lacks", () => {
    expect(renderMapScreen()).toContain("Natural Earth 1:10m");
    expect(renderMapScreen()).toContain("No relief or land cover yet.");
  });
});
