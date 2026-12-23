import { describe, expect, it } from "vitest";
import { renderMapScreen } from "../src/ui/renderMapScreen";

describe("renderMapScreen", () => {
  it("shows the title, a keyboard-reachable map and zoom controls", () => {
    const markup = renderMapScreen();
    expect(markup).toContain("<h1>Project Frontline</h1>");
    expect(markup).toContain('<canvas tabindex="0"');
    expect(markup).toContain('data-zoom="fit"');
  });

  it("identifies the available relief coverage and product type", () => {
    const markup = renderMapScreen();
    expect(markup).toContain("Natural Earth 1:10m");
    expect(markup).toContain("Alps sample");
    expect(markup).toContain("Digital Surface Model");
  });

  it("includes the required Copernicus source notice and licence reference", () => {
    const markup = renderMapScreen();
    expect(markup).toContain("produced using Copernicus WorldDEM-90");
    expect(markup).toContain("all rights reserved");
    expect(markup).toContain("dataspace.copernicus.eu");
  });
});
