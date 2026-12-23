import { createInitialState } from "./sim/initialState";
import "./styles.css";

export function App() {
  const state = createInitialState(1);

  return (
    <main className="workbench">
      <header className="masthead">
        <div className="insignia" aria-hidden="true">PF</div>
        <div className="masthead-title">
          <p className="eyebrow">STRATEGIC COMMAND · DEVELOPMENT BUILD</p>
          <h1>Project Frontline</h1>
        </div>
        <div className="build-mark">
          <span>BUILD</span>
          <strong>0.1.0</strong>
        </div>
      </header>

      <section className="theatre-stage" aria-labelledby="stage-heading">
        <div className="stage-heading">
          <p className="eyebrow">OPERATIONS ROOM / SESSION {String(state.seed).padStart(3, "0")}</p>
          <h2 id="stage-heading">No theatre loaded.</h2>
          <p className="stage-note">Seed {state.seed}. The simulation is ready for a scenario.</p>
        </div>

        <div className="map-field" role="img" aria-label="Empty theatre map; no scenario selected">
          <div className="map-crosshair map-crosshair--north" aria-hidden="true" />
          <div className="map-crosshair map-crosshair--south" aria-hidden="true" />
          <div className="map-caption">
            <span>THEATRE MAP</span>
            <span>AWAITING SCENARIO DATA</span>
          </div>
        </div>

        <footer className="status-line">
          <span><i className="status-dot" aria-hidden="true" /> SIMULATION ENGINE INITIALIZED</span>
          <span>NO ACTIVE ORDERS</span>
        </footer>
      </section>
    </main>
  );
}
