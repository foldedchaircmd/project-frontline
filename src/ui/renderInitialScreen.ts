import type { InitialSimulationState } from "../sim/initialState";

export function renderInitialScreen(state: InitialSimulationState): string {
  const sessionNumber = String(state.seed).padStart(3, "0");

  return `
    <main class="workbench">
      <header class="masthead">
        <div class="insignia" aria-hidden="true">PF</div>
        <div class="masthead-title">
          <p class="eyebrow">STRATEGIC COMMAND · DEVELOPMENT BUILD</p>
          <h1>Project Frontline</h1>
        </div>
        <div class="build-mark">
          <span>BUILD</span>
          <strong>0.1.0</strong>
        </div>
      </header>

      <section class="theatre-stage" aria-labelledby="stage-heading">
        <div class="stage-heading">
          <p class="eyebrow">OPERATIONS ROOM / SESSION ${sessionNumber}</p>
          <h2 id="stage-heading">No theatre loaded.</h2>
          <p class="stage-note">Seed ${state.seed}. The simulation is ready for a scenario.</p>
        </div>

        <div class="map-field" role="img" aria-label="Empty theatre map; no scenario selected">
          <div class="map-crosshair map-crosshair--north" aria-hidden="true"></div>
          <div class="map-crosshair map-crosshair--south" aria-hidden="true"></div>
          <div class="map-caption">
            <span>THEATRE MAP</span>
            <span>AWAITING SCENARIO DATA</span>
          </div>
        </div>

        <footer class="status-line">
          <span><i class="status-dot" aria-hidden="true"></i> SIMULATION ENGINE INITIALIZED</span>
          <span>NO ACTIVE ORDERS</span>
        </footer>
      </section>
    </main>
  `;
}
