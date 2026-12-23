export function renderMapScreen(): string {
  return `
    <main class="atlas">
      <canvas tabindex="0" role="application"
        aria-label="Physical map of western and central Europe. Drag or use arrow keys to pan; scroll or use plus and minus to zoom."></canvas>
      <div class="neatline" aria-hidden="true"></div>
      <header class="cartouche">
        <h1>Project Frontline</h1>
        <p>Western and central Europe, physical</p>
        <p class="map-status" role="status">Loading the map…</p>
      </header>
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
