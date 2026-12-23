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
    expect(markup).toContain('data-select-formation="west-artillery-1"');
  });

  it("exposes adjacent assault orders and after-action feedback", () => {
    const markup = renderMapScreen();
    expect(markup).toContain("data-entrenchment");
    expect(markup).toContain("data-attack-target");
    expect(markup).toContain("data-attack");
    expect(markup).toContain("data-combat-report");
    expect(markup).toContain("Prepare assault");
    expect(markup).toContain("data-occupy-sector");
    expect(markup).toContain("Begin occupation");
    expect(markup).toContain("data-occupation-status");
  });

  it("exposes city-funded depot works and route repair controls", () => {
    const markup = renderMapScreen();
    expect(markup).toContain("data-engineering-points");
    expect(markup).toContain("data-depot-build-target");
    expect(markup).toContain("data-build-depot");
    expect(markup).toContain("data-depot-source");
    expect(markup).toContain("data-depot-relocate-target");
    expect(markup).toContain("data-relocate-depot");
    expect(markup).toContain("data-repair-route");
    expect(markup).toContain("data-repair-route-button");
  });

  it("shows separate food, ammunition and fuel reports", () => {
    const markup = renderMapScreen();
    expect(markup).toContain("data-food-supply");
    expect(markup).toContain("data-ammunition-supply");
    expect(markup).toContain("data-fuel-supply");
  });

  it("exposes route escort controls and convoy raid feedback", () => {
    const markup = renderMapScreen();
    expect(markup).toContain("data-convoy-security-route");
    expect(markup).toContain("data-convoy-security-level");
    expect(markup).toContain("data-assign-convoy-security");
    expect(markup).toContain("data-convoy-raid-report");
    expect(markup).toContain("Full escort · 100%");
  });

  it("states the data source and what the map lacks", () => {
    expect(renderMapScreen()).toContain("Natural Earth 1:10m");
    expect(renderMapScreen()).toContain("No relief or land cover yet.");
  });
});
