import type { Regiment } from "@frontline/core/FrontlineWorld";
import type { RegimentSupply } from "@frontline/core/living/Types";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";

export type RegimentPanelCommand = "move" | "hold" | "defend" | "cancel";

@customElement("frontline-regiment-panel")
export class FrontlineRegimentPanel extends LitElement {
  static styles = css`
    :host {
      position: fixed;
      top: 5.25rem;
      right: 1rem;
      z-index: 70;
      display: block;
      width: min(19rem, calc(100vw - 2rem));
      color: #e8e0cc;
      font-family: "Old Standard TT", Georgia, serif;
      pointer-events: none;
    }

    :host([hidden]) {
      display: none;
    }

    aside {
      pointer-events: auto;
      padding: 0.85rem 0.95rem;
      border: 1px solid rgba(183, 163, 111, 0.72);
      border-left: 3px solid #b7a36f;
      background: rgba(30, 35, 33, 0.96);
      box-shadow: 0 5px 18px rgba(18, 22, 20, 0.36);
    }

    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 0.45rem;
      border-bottom: 1px solid rgba(232, 224, 204, 0.18);
      color: #b7a36f;
      font:
        600 0.67rem/1.2 system-ui,
        sans-serif;
      letter-spacing: 0.15em;
      text-transform: uppercase;
    }

    h2 {
      margin: 0.65rem 0 0.12rem;
      color: #f1eadb;
      font-size: 1.18rem;
      font-weight: 600;
      line-height: 1.15;
    }

    .subline {
      color: #a9ad9f;
      font:
        0.7rem/1.4 system-ui,
        sans-serif;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    dl {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.42rem 0.8rem;
      margin: 0.8rem 0 0;
    }

    .stat {
      display: flex;
      flex-direction: column;
      gap: 0.08rem;
      min-width: 0;
    }

    dt {
      color: #a9ad9f;
      font:
        0.63rem/1.2 system-ui,
        sans-serif;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    dd {
      margin: 0;
      color: #f1eadb;
      font:
        600 0.88rem/1.25 system-ui,
        sans-serif;
      font-variant-numeric: tabular-nums;
    }

    .supply {
      display: flex;
      justify-content: space-between;
      gap: 0.5rem;
      margin-top: 0.7rem;
      padding: 0.45rem 0;
      border-top: 1px solid rgba(232, 224, 204, 0.15);
      border-bottom: 1px solid rgba(232, 224, 204, 0.15);
      font:
        0.7rem/1.25 system-ui,
        sans-serif;
    }

    .supply strong {
      color: #d3c59f;
      font-weight: 600;
    }

    .supply.shortage strong {
      color: #d58a73;
    }

    .order {
      margin-top: 0.5rem;
      color: #c5c7ba;
      font:
        0.68rem/1.35 system-ui,
        sans-serif;
    }

    .mode {
      min-height: 1.8rem;
      margin-top: 0.55rem;
      color: #d7bd82;
      font:
        600 0.66rem/1.25 system-ui,
        sans-serif;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    .commands {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 0.32rem;
      margin-top: 0.55rem;
    }

    button {
      min-width: 0;
      padding: 0.4rem 0.2rem;
      border: 1px solid rgba(232, 224, 204, 0.24);
      background: rgba(232, 224, 204, 0.06);
      color: #e8e0cc;
      cursor: pointer;
      font:
        600 0.62rem/1.2 system-ui,
        sans-serif;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }

    button:hover {
      border-color: #b7a36f;
      background: rgba(183, 163, 111, 0.16);
    }

    button.active {
      border-color: #d7bd82;
      background: rgba(183, 163, 111, 0.22);
      color: #f6e6bb;
    }

    button:focus-visible {
      outline: 2px solid #f0d99d;
      outline-offset: 2px;
    }

    .instruction {
      margin: 0.5rem 0 0;
      color: #9fa99a;
      font:
        0.64rem/1.35 system-ui,
        sans-serif;
    }
  `;

  @property({ attribute: false })
  regiment: Regiment | null = null;

  @property({ attribute: false })
  supply: RegimentSupply | null = null;

  @property({ type: Boolean, attribute: "move-mode" })
  moveMode = false;

  @property({ attribute: false })
  message = "";

  @property({ attribute: false })
  onCommand: ((command: RegimentPanelCommand) => void) | null = null;

  private command(command: RegimentPanelCommand): void {
    this.onCommand?.(command);
  }

  private stopMapInput(event: Event): void {
    event.stopPropagation();
  }

  private preventMapContextMenu(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
  }

  render() {
    const regiment = this.regiment;
    if (!regiment) return nothing;

    const orderLabel =
      regiment.order.type === "move"
        ? "Marching"
        : regiment.order.type === "defend"
          ? "Defending"
          : "Holding";
    const supplyCondition = this.supply?.condition ?? 100;
    const hasShortage = this.supply?.shortage ?? false;

    return html`
      <aside
        aria-label="Selected formation"
        @pointerdown=${this.stopMapInput}
        @pointerup=${this.stopMapInput}
        @click=${this.stopMapInput}
        @contextmenu=${this.preventMapContextMenu}
      >
        <header>
          <span>Formation record</span>
          <span>${regiment.nationId}</span>
        </header>
        <h2>${regiment.name}</h2>
        <div class="subline">
          ${regiment.branch} · ${regiment.currentProvinceId}
        </div>

        <dl>
          <div class="stat">
            <dt>Personnel</dt>
            <dd>${regiment.personnel.toLocaleString()}</dd>
          </div>
          <div class="stat">
            <dt>Organization</dt>
            <dd>${Math.round(regiment.organization)}%</dd>
          </div>
          <div class="stat">
            <dt>Readiness</dt>
            <dd>${Math.round(regiment.readiness)}%</dd>
          </div>
          <div class="stat">
            <dt>Current order</dt>
            <dd>${orderLabel}</dd>
          </div>
        </dl>

        <div class="supply ${hasShortage ? "shortage" : ""}">
          <span>Supply condition</span>
          <strong
            >${hasShortage ? "Shortage" : "Adequate"} ·
            ${Math.round(supplyCondition)}%</strong
          >
        </div>

        <div class="order">
          ${
            regiment.order.type === "move"
              ? `Route: ${regiment.order.route.join(" → ")}`
              : "No active movement order."
          }
        </div>

        <div class="commands" aria-label="Regiment orders">
          <button
            class=${this.moveMode ? "active" : ""}
            aria-pressed=${this.moveMode}
            @click=${() => this.command("move")}
          >
            Move
          </button>
          <button @click=${() => this.command("hold")}>Hold</button>
          <button @click=${() => this.command("defend")}>Defend</button>
          <button @click=${() => this.command("cancel")}>Cancel</button>
        </div>

        <p class="instruction">
          ${
            this.message ||
            (this.moveMode
              ? "Move mode · right-click or long-press a friendly province to set or replace the route."
              : "Select Move to issue a new destination order.")
          }
        </p>
      </aside>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "frontline-regiment-panel": FrontlineRegimentPanel;
  }
}
