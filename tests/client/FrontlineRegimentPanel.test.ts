// @vitest-environment jsdom
import { emptyStock } from "@frontline/core/living/Buildings";
import { createLowCountriesWorld } from "@frontline/core/FrontlineWorld";
import {
  FrontlineRegimentPanel,
  type RegimentPanelCommand,
} from "../../src/client/components/FrontlineRegimentPanel";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("Frontline regiment command panel", () => {
  let panel: FrontlineRegimentPanel | null = null;

  afterEach(() => {
    panel?.remove();
    panel = null;
  });

  function mountPanel(): FrontlineRegimentPanel {
    const regiment = createLowCountriesWorld().regiments[0];
    if (!regiment) throw new Error("Expected a starting regiment.");

    const element = document.createElement(
      "frontline-regiment-panel",
    ) as FrontlineRegimentPanel;
    element.regiment = regiment;
    element.supply = {
      condition: 68,
      supplies: emptyStock(),
      required: emptyStock(),
      sourceDepotId: null,
      incoming: [],
      shortage: true,
      supplyDays: 4,
    };
    document.body.append(element);
    panel = element;
    return element;
  }

  it("renders the selected formation and its supply condition", async () => {
    const element = mountPanel();
    await element.updateComplete;

    expect(element.shadowRoot?.textContent).toContain(
      "1st Belgian Infantry Regiment",
    );
    expect(element.shadowRoot?.textContent).toContain("BEL-3480");
    expect(element.shadowRoot?.textContent).toContain("Personnel");
    expect(element.shadowRoot?.textContent).toContain("3,200");
    expect(element.shadowRoot?.textContent).toContain("Shortage");
    expect(element.shadowRoot?.textContent).toContain("68%");
  });

  it("emits the four explicit regiment commands from their buttons", async () => {
    const element = mountPanel();
    const onCommand = vi.fn<(command: RegimentPanelCommand) => void>();
    element.onCommand = onCommand;
    await element.updateComplete;

    const buttons = [
      ...((element.shadowRoot?.querySelectorAll("button") ?? []) as NodeListOf<HTMLButtonElement>),
    ];
    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      "Move",
      "Hold",
      "Defend",
      "Cancel",
    ]);

    for (const button of buttons) button.click();

    expect(onCommand.mock.calls.map(([command]) => command)).toEqual([
      "move",
      "hold",
      "defend",
      "cancel",
    ]);
  });

  it("marks Move mode as pressed and displays its instruction", async () => {
    const element = mountPanel();
    element.moveMode = true;
    await element.updateComplete;

    const moveButton = element.shadowRoot?.querySelector(
      'button[aria-pressed="true"]',
    );
    expect(moveButton?.textContent?.trim()).toBe("Move");
    expect(element.shadowRoot?.textContent).toContain(
      "right-click or long-press a friendly province",
    );
  });

  it("hides the panel when no regiment is selected", async () => {
    const element = mountPanel();
    element.regiment = null;
    await element.updateComplete;

    expect(element.shadowRoot?.querySelector("aside")).toBeNull();
  });
});
