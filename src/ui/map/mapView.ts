import type { Geography } from "../../geo/geography";
import { fitCamera, panBy, zoomAt, clampCamera, type Camera, type Size } from "./camera";
import { buildPaths, drawMap, scaleBar, FONT, type TerrainOverlay } from "./drawMap";

export function startMapView(
  root: HTMLElement,
  geography: Geography,
  terrainReady?: Promise<TerrainOverlay | null>,
): void {
  const canvas = root.querySelector<HTMLCanvasElement>("canvas");
  const bar = root.querySelector<HTMLElement>(".scale-rule");
  const barText = root.querySelector<HTMLElement>(".scale-text");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !bar || !barText || !ctx) throw new Error("Map elements are missing.");

  const map = buildPaths(ctx, geography);
  const { bounds } = geography;
  let size: Size = { width: 1, height: 1 };
  let camera: Camera | null = null;
  let ratio = 1;
  let queued = false;
  let relief: TerrainOverlay | null = null;

  const render = () => {
    queued = false;
    if (!camera) return;
    drawMap(ctx, map, camera, size, ratio, relief);
    const { km, pixels } = scaleBar(camera);
    bar.style.width = pixels + "px";
    barText.textContent = km + " km";
  };
  const update = (next: Camera) => {
    camera = next;
    if (!queued) requestAnimationFrame(render);
    queued = true;
  };
  const resize = () => {
    size = { width: canvas.clientWidth || 1, height: canvas.clientHeight || 1 };
    ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.width * ratio);
    canvas.height = Math.round(size.height * ratio);
    update(camera ? clampCamera(camera, bounds, size) : fitCamera(bounds, size));
  };
  const zoom = (factor: number, px = size.width / 2, py = size.height / 2) => {
    if (camera) update(zoomAt(camera, factor, px, py, bounds, size));
  };
  const pan = (dx: number, dy: number) => {
    if (camera) update(panBy(camera, dx, dy, bounds, size));
  };

  new ResizeObserver(resize).observe(canvas);
  void document.fonts?.load("italic 16px " + FONT).then(resize);
  void document.fonts?.load("16px " + FONT).then(resize);
  void terrainReady?.then((asset) => {
    if (asset) {
      relief = asset;
      if (!queued) render();
    }
  }).catch((error: unknown) => console.warn("Alps relief could not be loaded; the physical map remains available.", error));

  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      zoom(Math.exp(-delta * 0.0015), event.clientX - rect.left, event.clientY - rect.top);
    },
    { passive: false },
  );

  const pointers = new Map<number, { x: number; y: number }>();
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
  });
  canvas.addEventListener("pointermove", (event) => {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    const now = { x: event.offsetX, y: event.offsetY };
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    pointers.set(event.pointerId, now);
    if (!other) return pan(now.x - before.x, now.y - before.y);
    const was = Math.hypot(before.x - other.x, before.y - other.y);
    const is = Math.hypot(now.x - other.x, now.y - other.y);
    if (was > 0) zoom(is / was, (now.x + other.x) / 2, (now.y + other.y) / 2);
  });
  for (const type of ["pointerup", "pointercancel"] as const) {
    canvas.addEventListener(type, (event) => pointers.delete(event.pointerId));
  }

  canvas.addEventListener("keydown", (event) => {
    const step = 80;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => pan(step, 0),
      ArrowRight: () => pan(-step, 0),
      ArrowUp: () => pan(0, step),
      ArrowDown: () => pan(0, -step),
      "+": () => zoom(1.4),
      "=": () => zoom(1.4),
      "-": () => zoom(1 / 1.4),
      "0": () => update(fitCamera(bounds, size)),
    };
    const action = actions[event.key];
    if (action && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      action();
    }
  });

  root.querySelector('[data-zoom="in"]')?.addEventListener("click", () => zoom(1.6));
  root.querySelector('[data-zoom="out"]')?.addEventListener("click", () => zoom(1 / 1.6));
  root.querySelector('[data-zoom="fit"]')?.addEventListener("click", () => update(fitCamera(bounds, size)));
}
