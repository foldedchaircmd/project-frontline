export function renderMapScreen(): string {
  return `
    <main class="atlas">
      <canvas tabindex="0" role="application"
        aria-label="Strategic map of western and central Europe. Click an infantry marker to select it, drag to pan, and scroll to zoom."></canvas>
      <div class="neatline" aria-hidden="true"></div>
      <header class="cartouche">
        <h1>Project Frontline</h1>
        <p>Western and central Europe · field exercise</p>
        <p class="map-status" role="status">Loading the map…</p>
      </header>

      <aside class="field-command" aria-label="Synthetic field exercise controls">
        <div class="command-heading">
          <span>FIELD EXERCISE</span>
          <strong>SYNTHETIC DATA</strong>
        </div>
        <div class="clock-readout">
          <span>SIMULATION</span>
          <strong data-sim-tick>TICK 00000</strong>
        </div>
        <div class="speed-controls" aria-label="Simulation speed">
          <button type="button" data-speed="0" aria-pressed="false">Pause</button>
          <button type="button" data-speed="1" aria-pressed="true">1×</button>
          <button type="button" data-speed="2" aria-pressed="false">2×</button>
          <button type="button" data-speed="4" aria-pressed="false">4×</button>
        </div>

        <p class="section-kicker">FORMATIONS</p>
        <div class="formation-pick">
          <button type="button" data-select-formation="west-infantry-1" aria-pressed="true">WEST · INF 01</button>
          <button type="button" data-select-formation="west-infantry-2" aria-pressed="false">WEST · INF 02</button>
          <button type="button" data-select-formation="west-artillery-1" aria-pressed="false">WEST · ART 01</button>
          <button type="button" data-select-formation="east-infantry-1" aria-pressed="false">EAST · INF 01</button>
        </div>

        <div class="unit-readout" aria-live="polite">
          <strong data-selected-name>Western test faction · Infantry</strong>
          <span data-order-state>HOLDING · Long Meadow</span>
          <dl>
            <div><dt>Strength</dt><dd data-personnel>900 / 900</dd></div>
            <div><dt>Organisation</dt><dd data-organisation>80%</dd></div>
            <div><dt>Entrenchment</dt><dd data-entrenchment>0%</dd></div>
            <div><dt>General stores</dt><dd data-supply-coverage>AWAITING FIRST TICK</dd></div>
            <div><dt>Supply readiness</dt><dd data-supply-readiness>—</dd></div>
            <div><dt>General reserve</dt><dd data-supply-reserve>—</dd></div>
            <div><dt>Food</dt><dd data-food-supply>—</dd></div>
            <div><dt>Ammunition</dt><dd data-ammunition-supply>—</dd></div>
            <div><dt>Fuel</dt><dd data-fuel-supply>—</dd></div>
          </dl>
        </div>

        <div class="formation-orders">
          <button type="button" data-hold>Hold position</button>
          <label for="advance-target">Advance within friendly territory</label>
          <select id="advance-target" data-advance-target></select>
          <button type="button" data-advance>Order advance</button>
          <label for="attack-target">Assault adjacent enemy sector</label>
          <select id="attack-target" data-attack-target></select>
          <button type="button" data-attack>Prepare assault</button>
        </div>
        <section class="combat-readout" aria-label="Latest engagement">
          <p class="section-kicker">AFTER-ACTION REPORT</p>
          <p data-combat-report>NO ENGAGEMENT REPORTED</p>
          <button type="button" data-occupy-sector disabled>Begin occupation</button>
          <p data-occupation-status>NO CLEARED SECTOR AVAILABLE</p>
        </section>

        <section class="supply-command" aria-label="Supply priority">
          <p class="section-kicker">LOGISTICS</p>
          <label for="supply-priority">FORMATION SUPPLY PRIORITY</label>
          <select id="supply-priority" data-supply-priority>
            <option value="1">Low</option>
            <option value="2" selected>Normal</option>
            <option value="3">High</option>
          </select>
          <p data-supply-traffic>0 convoys in transit</p>
          <div class="engineering-works">
            <p data-engineering-points>ENGINEERING · 0 pts</p>
            <label for="depot-build-target">BUILD FORWARD DEPOT</label>
            <select id="depot-build-target" data-depot-build-target>
              <option value="">Choose forward sector</option>
            </select>
            <button type="button" data-build-depot>Build depot · 5 pts</button>
            <label for="depot-source">RELOCATE EXISTING DEPOT</label>
            <select id="depot-source" data-depot-source>
              <option value="">Choose forward depot</option>
            </select>
            <select id="depot-relocate-target" data-depot-relocate-target aria-label="New depot site">
              <option value="">Choose new depot site</option>
            </select>
            <button type="button" data-relocate-depot>Relocate depot · 3 pts</button>
            <label for="repair-route">REPAIR DAMAGED ROUTE</label>
            <select id="repair-route" data-repair-route>
              <option value="">Choose damaged route</option>
            </select>
            <button type="button" data-repair-route-button>Repair route · 2 pts</button>
            <p class="works-note">Each repair restores up to 25% structural condition. Enemy interdiction remains.</p>
            <label for="convoy-security-route">ASSIGN CONVOY ESCORT</label>
            <select id="convoy-security-route" data-convoy-security-route>
              <option value="">Choose route to escort</option>
            </select>
            <select id="convoy-security-level" data-convoy-security-level aria-label="Route escort strength">
              <option value="0">No escort</option>
              <option value="25">Light escort · 25%</option>
              <option value="50">Standard escort · 50%</option>
              <option value="75">Strong escort · 75%</option>
              <option value="100">Full escort · 100%</option>
            </select>
            <button type="button" data-assign-convoy-security>Assign route escort</button>
            <p class="works-note">Escorts reduce raid risk; they do not restore interdicted route capacity.</p>
            <p class="raid-report" data-convoy-raid-report aria-live="polite">NO REPORTED CONVOY LOSSES</p>
          </div>
        </section>

        <section class="operation-planning" aria-label="Operation planning">
          <p class="section-kicker">OPERATION PLANNING</p>
          <div class="plan-kind-controls">
            <button type="button" data-plan-kind="defensive-line" aria-pressed="false">Defensive line</button>
            <button type="button" data-plan-kind="offensive-axis" aria-pressed="false">Offensive axis</button>
            <button type="button" data-plan-kind="fallback-line" aria-pressed="false">Fallback line</button>
          </div>
          <label class="fallback-parent" data-fallback-parent-wrap hidden for="fallback-parent">
            FALLBACK FOR
            <select id="fallback-parent" data-fallback-parent></select>
          </label>
          <p class="plan-instruction" data-plan-instruction>
            Choose a plan type. Drag from the selected formation marker to trace adjacent provinces.
          </p>
          <div class="plan-assignments" data-plan-assignments hidden aria-label="Formation sector assignments"></div>
          <div class="plan-actions">
            <button type="button" data-confirm-plan disabled>Confirm plan</button>
            <button type="button" data-cancel-plan>Cancel</button>
          </div>
          <ol class="operation-list" data-operation-list aria-label="Confirmed operation plans">
            <li class="empty-plan">No confirmed plans.</li>
          </ol>
        </section>

        <p class="command-message" data-command-message role="status">Select a formation, then give it an order.</p>
        <p class="exercise-caveat">Fictional test forces and map anchors. No historical deployment or ownership is represented.</p>
      </aside>

      <nav class="zoom" aria-label="Map zoom">
        <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
        <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
        <button type="button" data-zoom="fit">Whole map</button>
      </nav>
      <footer class="margin-note">
        <div class="scale"><span class="scale-rule"></span><span class="scale-text"></span></div>
        <p>Natural Earth 1:10m. Modern administrative provinces; not a 1914–1945 political map. No relief or land cover yet.</p>
      </footer>
    </main>
  `;
}
