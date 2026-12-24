import type { TheatreBorder } from "../../data/lowCountries";
import type { TestMapPosition } from "../../data/testMapPositions";
import type { GeographicProvince, MultiPolygon, Polygon } from "../../geo/provinceGeometry";
import type { Theatre } from "../../sim/province";
import type { SupplyState } from "../../sim/supply";
import { project, type Camera, type Size } from "./camera";

const FILL: Readonly<Record<string, string>> = { west: "rgba(138,75,61,0.24)", east: "rgba(82,106,121,0.24)" };

/** Real province polygons, exercise ownership, national borders, the front and supply sources. */
export function drawTheatre(
  ctx: CanvasRenderingContext2D,
  provinces: readonly GeographicProvince[],
  borders: readonly TheatreBorder[],
  theatre: Theatre,
  supply: SupplyState,
  positions: Readonly<Record<string, TestMapPosition>>,
  camera: Camera,
  size: Size,
  ratio: number,
): void {
  const toScreen = (lon: number, lat: number): [number, number] => {
    const [x, y] = project(lon, lat);
    return [(x - camera.x) * camera.scale + size.width / 2, (y - camera.y) * camera.scale + size.height / 2];
  };
  const owner = new Map(theatre.provinces.map((p) => [p.id, p.ownerId]));
  const country = new Map(provinces.map((p) => [p.id, p.countryCode]));
  ctx.save();
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.lineJoin = ctx.lineCap = "round";

  for (const province of provinces) {
    const polygons = province.geometry.type === "Polygon"
      ? [province.geometry.coordinates as Polygon]
      : province.geometry.coordinates as MultiPolygon;
    ctx.beginPath();
    for (const ring of polygons.flat()) {
      ring.forEach(([lon, lat], i) => ctx[i ? "lineTo" : "moveTo"](...toScreen(lon, lat)));
      ctx.closePath();
    }
    ctx.fillStyle = FILL[owner.get(province.id) ?? ""] ?? "transparent";
    ctx.fill("evenodd");
    ctx.strokeStyle = "rgba(58,45,30,0.5)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  const strokeBorders = (wanted: (a: string, b: string) => boolean, colour: string, width: number) => {
    ctx.beginPath();
    for (const { ids: [a, b], segments } of borders) {
      if (!wanted(a, b)) continue;
      for (const [from, to] of segments) {
        ctx.moveTo(...toScreen(...from));
        ctx.lineTo(...toScreen(...to));
      }
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  strokeBorders((a, b) => country.get(a) !== country.get(b), "#2f2418", 2.5);
  strokeBorders((a, b) => owner.get(a) !== owner.get(b), "#b32d1f", 4);

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(234,215,168,0.9)";
  ctx.fillStyle = "#30291f";
  for (const province of provinces) {
    const position = positions[province.id];
    if (!position) continue;
    const [x, y] = toScreen(position.longitude, position.latitude);
    const hubs = supply.nodes
      .filter((node) => node.provinceId === province.id && node.kind !== "junction")
      .map((node) => \`■ \${node.kind.toUpperCase()}\`);
    [theatre.provinces.find((p) => p.id === province.id)!.name, ...hubs].forEach((text, line) => {
      ctx.font = line ? "bold 11px serif" : "italic 13px serif";
      ctx.strokeText(text, x, y + 28 + line * 13);
      ctx.fillText(text, x, y + 28 + line * 13);
    });
  }
  ctx.restore();
}
