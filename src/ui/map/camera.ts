import type { Bounds } from "../../geo/geography";

/** Web Mercator, in units where the whole world is WORLD wide. */
export const WORLD = 100_000;
export const MAX_MAGNIFICATION = 10;

export function project(lon: number, lat: number): [number, number] {
  const phi = (lat * Math.PI) / 180;
  const x = ((lon + 180) / 360) * WORLD;
  const y = (0.5 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI)) * WORLD;
  return [x, y];
}

export function unprojectLat(y: number): number {
  const n = (0.5 - y / WORLD) * 2 * Math.PI;
  return (Math.atan(Math.sinh(n)) * 180) / Math.PI;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** x and y are the world point at the centre of the view. */
export interface Camera {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

function box(bounds: Bounds) {
  const [left, top] = project(bounds.west, bounds.north);
  const [right, bottom] = project(bounds.east, bounds.south);
  return { left, top, right, bottom };
}

/** The furthest zoom that still fills the screen with mapped area. */
export function minScale(bounds: Bounds, size: Size): number {
  const b = box(bounds);
  return Math.max(size.width / (b.right - b.left), size.height / (b.bottom - b.top));
}

export function clampCamera(camera: Camera, bounds: Bounds, size: Size): Camera {
  const floor = minScale(bounds, size);
  const scale = Math.min(Math.max(camera.scale, floor), floor * MAX_MAGNIFICATION);
  const b = box(bounds);
  const halfW = size.width / 2 / scale;
  const halfH = size.height / 2 / scale;
  return {
    scale,
    x: Math.min(Math.max(camera.x, b.left + halfW), b.right - halfW),
    y: Math.min(Math.max(camera.y, b.top + halfH), b.bottom - halfH),
  };
}

export function fitCamera(bounds: Bounds, size: Size): Camera {
  const b = box(bounds);
  return clampCamera({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, scale: 0 }, bounds, size);
}

/** Zooms by factor while keeping the world point under (px, py) still. */
export function zoomAt(camera: Camera, factor: number, px: number, py: number, bounds: Bounds, size: Size): Camera {
  const floor = minScale(bounds, size);
  const scale = Math.min(Math.max(camera.scale * factor, floor), floor * MAX_MAGNIFICATION);
  const dx = px - size.width / 2;
  const dy = py - size.height / 2;
  return clampCamera(
    { scale, x: camera.x + dx / camera.scale - dx / scale, y: camera.y + dy / camera.scale - dy / scale },
    bounds,
    size,
  );
}

export function panBy(camera: Camera, dx: number, dy: number, bounds: Bounds, size: Size): Camera {
  return clampCamera({ ...camera, x: camera.x - dx / camera.scale, y: camera.y - dy / camera.scale }, bounds, size);
}

/** Equivalent slippy-map zoom level, comparable with Natural Earth's min_zoom. */
export function zoomLevel(camera: Camera): number {
  return Math.log2((camera.scale * WORLD) / 256);
}
