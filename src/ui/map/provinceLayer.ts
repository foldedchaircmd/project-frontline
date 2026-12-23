import type { MultiPolygon, Polygon, ProvinceDataset, Ring } from "../../geo/provinceGeometry";
import { project } from "./camera";

interface ProvincePath {
  readonly id: string;
  readonly name: string;
  readonly path: Path2D;
}

export interface ProvincePaths {
  readonly provinces: readonly ProvincePath[];
}

const MIN_PROVINCE_ZOOM = 6.4;

function traceRing(path: Path2D, ring: Ring): void {
  ring.forEach(([lon, lat], index) => {
    const [x, y] = project(lon, lat);
    if (index === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  });
  path.closePath();
}

function polygonsOf(province: ProvinceDataset["provinces"][number]): readonly Polygon[] {
  return province.geometry.type === "Polygon"
    ? [province.geometry.coordinates as Polygon]
    : province.geometry.coordinates as MultiPolygon;
}

export function buildProvincePaths(dataset: ProvinceDataset): ProvincePaths {
  const provinces = dataset.provinces.map((province) => {
    const path = new Path2D();
    for (const polygon of polygonsOf(province)) {
      for (const ring of polygon) traceRing(path, ring);
    }
    return { id: province.id, name: province.name, path };
  });
  return { provinces };
}

export function drawProvinces(
  ctx: CanvasRenderingContext2D,
  provincePaths: ProvincePaths,
  zoom: number,
  scale: number,
  ownershipMap?: Readonly<Record<string, string>>,
  factionColours?: Readonly<Record<string, string>>,
): void {
  if (zoom < MIN_PROVINCE_ZOOM) return;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 0.48 / scale;
  ctx.strokeStyle = "rgba(58, 45, 30, 0.22)";

  for (const province of provincePaths.provinces) {
    const owner = ownershipMap?.[province.id];
    const fill = owner ? factionColours?.[owner] : undefined;
    if (fill) {
      ctx.fillStyle = fill;
      ctx.globalAlpha = 0.23;
      ctx.fill(province.path, "evenodd");
      ctx.globalAlpha = 1;
    }
    ctx.stroke(province.path);
  }
  ctx.restore();
}
