import type { Geography, Polygon, Ring, Bounds } from "../../geo/geography";
import { project, unprojectLat, WORLD, zoomLevel, type Camera, type Size } from "./camera";

const INK = "#3a2d1e";
const SEA = "#a7ae9e";
const LAND = "#d8c699";
const WATER_INK = "#4c676b";
const RELIEF_MIN_ZOOM = 6.4;
export const FONT = '"Old Standard TT", "Old Standard", Georgia, serif';

interface Level {
  readonly minZoom: number;
  readonly path: Path2D;
}

export interface TerrainOverlay {
  readonly image: CanvasImageSource;
  readonly bounds: Bounds;
}

export interface MapPaths {
  readonly geography: Geography;
  readonly land: readonly Path2D[];
  readonly landClip: Path2D;
  readonly lakes: readonly Level[];
  readonly rivers: readonly Level[];
  readonly grain: CanvasPattern | null;
}

function trace(path: Path2D, points: Ring, closed: boolean) {
  points.forEach(([lon, lat], i) => {
    const [x, y] = project(lon, lat);
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  });
  if (closed) path.closePath();
}

function area(polygons: readonly Polygon[]): Path2D {
  const path = new Path2D();
  for (const rings of polygons) for (const ring of rings) trace(path, ring, true);
  return path;
}

// Paper grain is screen-space decoration; it does not represent terrain.
function paperGrain(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 192;
  const t = tile.getContext("2d");
  if (!t) return null;
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 5200; i++) {
    t.fillStyle = random() > 0.5 ? "rgba(70,52,30,0.07)" : "rgba(255,248,225,0.09)";
    t.fillRect(random() * 192, random() * 192, 1 + random() * 1.5, 1 + random() * 1.5);
  }
  return ctx.createPattern(tile, "repeat");
}

export function buildPaths(ctx: CanvasRenderingContext2D, geography: Geography): MapPaths {
  return {
    geography,
    land: [area(geography.land), area(geography.islands)],
    landClip: area([...geography.land, ...geography.islands]),
    lakes: geography.lakes.map((lake) => ({ minZoom: lake.minZoom, path: area([lake.rings]) })),
    rivers: geography.rivers.map((river) => {
      const path = new Path2D();
      trace(path, river.points, false);
      return { minZoom: river.minZoom, path };
    }),
    grain: paperGrain(ctx),
  };
}

export function drawMap(
  ctx: CanvasRenderingContext2D,
  map: MapPaths,
  camera: Camera,
  size: Size,
  ratio: number,
  terrain: TerrainOverlay | null = null,
) {
  const { scale } = camera;
  const zoom = zoomLevel(camera);
  const originX = size.width / 2 - camera.x * scale;
  const originY = size.height / 2 - camera.y * scale;
  const screenSpace = () => ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const worldSpace = () => ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * originX, ratio * originY);
  const toScreen = (lon: number, lat: number): [number, number] => {
    const [x, y] = project(lon, lat);
    return [x * scale + originX, y * scale + originY];
  };

  screenSpace();
  ctx.fillStyle = SEA;
  ctx.fillRect(0, 0, size.width, size.height);

  worldSpace();
  ctx.lineJoin = ctx.lineCap = "round";
  for (const [width, alpha] of [[19, 0.12], [13, 0.2], [7.5, 0.32]] as const) {
    for (const [colour, w] of [["rgba(58,45,30," + alpha + ")", width], [SEA, width - 1.7]] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = w / scale;
      for (const path of map.land) ctx.stroke(path);
    }
  }

  ctx.fillStyle = LAND;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1 / scale;
  for (const path of map.land) {
    ctx.fill(path, "evenodd");
    ctx.stroke(path);
  }

  // Relief is restricted to the real DEM bounds, clipped to land and hidden at
  // overview zooms. Transparent feathering prevents a hard rectangular tile edge.
  if (terrain && zoom >= RELIEF_MIN_ZOOM) {
    const [left, top] = project(terrain.bounds.west, terrain.bounds.north);
    const [right, bottom] = project(terrain.bounds.east, terrain.bounds.south);
    ctx.save();
    ctx.clip(map.landClip, "evenodd");
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.28;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(terrain.image, left, top, right - left, bottom - top);
    ctx.restore();
  }

  ctx.strokeStyle = WATER_INK;
  for (const river of map.rivers) {
    if (river.minZoom > zoom + 0.6) continue;
    ctx.lineWidth = Math.min(2.6, 0.7 + Math.max(0, zoom - river.minZoom) * 0.35) / scale;
    ctx.stroke(river.path);
  }

  ctx.fillStyle = SEA;
  ctx.lineWidth = 0.9 / scale;
  for (const lake of map.lakes) {
    if (lake.minZoom > zoom + 0.6) continue;
    ctx.fill(lake.path, "evenodd");
    ctx.stroke(lake.path);
  }

  screenSpace();
  if (map.grain) {
    ctx.fillStyle = map.grain;
    ctx.fillRect(0, 0, size.width, size.height);
  }
  drawGraticule(ctx, size, toScreen);
  drawLettering(ctx, map.geography, zoom, size, toScreen);
}

type ToScreen = (lon: number, lat: number) => [number, number];

function drawGraticule(ctx: CanvasRenderingContext2D, size: Size, toScreen: ToScreen) {
  ctx.strokeStyle = "rgba(58,45,30,0.17)";
  ctx.fillStyle = INK;
  ctx.lineWidth = 0.7;
  ctx.font = "12px " + FONT;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  for (let lon = -10; lon <= 25; lon += 5) {
    const [x] = toScreen(lon, 50);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size.height);
    ctx.stroke();
    ctx.fillText(lon === 0 ? "0°" : Math.abs(lon) + "° " + (lon < 0 ? "W" : "E"), x + 4, 15);
  }
  for (let lat = 45; lat <= 55; lat += 5) {
    const [, y] = toScreen(0, lat);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size.width, y);
    ctx.stroke();
    ctx.fillText(lat + "° N", 16, y + 4);
  }
}

function drawLettering(ctx: CanvasRenderingContext2D, geography: Geography, zoom: number, size: Size, toScreen: ToScreen) {
  const taken: [number, number, number, number][] = [];
  const claim = (x: number, y: number, w: number, h: number) => {
    if (x + w < 0 || y + h < 0 || x > size.width || y > size.height) return false;
    if (taken.some(([tx, ty, tw, th]) => x < tx + tw && tx < x + w && y < ty + th && ty < y + h)) return false;
    taken.push([x, y, w, h]);
    return true;
  };
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = INK;
  ctx.strokeStyle = "rgba(216,198,153,0.85)";

  for (const range of [...geography.ranges].sort((a, b) => a.minZoom - b.minZoom)) {
    if (range.minZoom > zoom - 1) continue;
    const [x, y] = toScreen(range.lon, range.lat);
    const major = range.minZoom <= 4;
    ctx.save();
    ctx.font = "italic " + (major ? 21 : 15) + "px " + FONT;
    ctx.letterSpacing = major ? "0.28em" : "0.14em";
    const width = ctx.measureText(range.name).width;
    const radians = (-range.tilt * Math.PI) / 180;
    const w = Math.abs(width * Math.cos(radians)) + 18;
    const h = Math.abs(width * Math.sin(radians)) + 18;
    if (claim(x - w / 2, y - h / 2, w, h)) {
      ctx.translate(x, y);
      ctx.rotate(radians);
      ctx.lineWidth = 4;
      ctx.strokeText(range.name, 0, 0);
      ctx.fillText(range.name, 0, 0);
    }
    ctx.restore();
  }

  if (zoom < 6.8) return;
  ctx.font = "13px " + FONT;
  for (const peak of [...geography.peaks].sort((a, b) => b.elevation - a.elevation)) {
    const [x, y] = toScreen(peak.lon, peak.lat);
    const label = peak.name + ", " + peak.elevation + " m";
    const width = ctx.measureText(label).width + 8;
    if (!claim(x - width / 2, y - 6, width, 26)) continue;
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + 5, y + 4);
    ctx.lineTo(x - 5, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeText(label, x, y + 13);
    ctx.fillText(label, x, y + 13);
  }
}

export function scaleBar(camera: Camera): { km: number; pixels: number } {
  const metresPerPixel = (40_075_017 * Math.cos((unprojectLat(camera.y) * Math.PI) / 180)) / (WORLD * camera.scale);
  const target = (metresPerPixel * 150) / 1000;
  const unit = 10 ** Math.floor(Math.log10(target));
  const km = [5, 2, 1].map((n) => n * unit).find((n) => n <= target) ?? unit;
  return { km, pixels: (km * 1000) / metresPerPixel };
}
