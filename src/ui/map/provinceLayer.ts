import type { ProvinceDataset } from "../../geo/provinceGeometry";
import { project } from "./camera";

interface ProvincePath {
  readonly id: string;
  readonly name: string;
  readonly path: Path2D;
}

export interface ProvincePaths {
  readonly provinces: readonly ProvincePath[];
}

function trace(path: Path2D, ring: readonly (readonly [number, number])[], closed: boolean) {
  ring.forEach(([lon, lat], i) => {
    const [x, y] = project(lon, lat);
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  });
  if (closed) path.closePath();
}

export function buildProvincePaths(dataset: ProvinceDataset): ProvincePaths {
  const provinces = dataset.provinces.map((prov) => {
    const path = new Path2D();
    const geom = prov.geometry;

    if (geom.type === "Polygon") {
      const rings = geom.coordinates as readonly (readonly [number, number])[][];
      for (const ring of rings) {
        trace(path, ring, true);
      }
    } else if (geom.type === "MultiPolygon") {
      const polygons = geom.coordinates as readonly (readonly [number, number])[][][];
      for (const polygon of polygons) {
        for (const ring of polygon) {
          trace(path, ring, true);
        }
      }
    }

    return {
      id: prov.id,
      name: prov.name,
      path,
    };
  });

  return { provinces };
}

export function drawProvinces(
  ctx: CanvasRenderingContext2D,
  provincePaths: ProvincePaths,
  zoom: number,
  scale: number,
  ownershipMap?: Readonly<Record<string, string>>,
  factionColours?: Readonly<Record<string, string>>
) {
  if (zoom < 4.5) return; // Only show provinces when zoomed in

  ctx.save();
  ctx.strokeStyle = "rgba(58, 45, 30, 0.25)";
  ctx.lineWidth = 0.6 / scale;
  ctx.lineJoin = ctx.lineCap = "round";

  for (const prov of provincePaths.provinces) {
    if (ownershipMap && factionColours) {
      const owner = ownershipMap[prov.id];
      const colour = owner ? factionColours[owner] : undefined;
      if (colour) {
        ctx.fillStyle = colour;
        ctx.fill(prov.path, "evenodd");
      }
    }
    ctx.stroke(prov.path);
  }

  ctx.restore();
}
