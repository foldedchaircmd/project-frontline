import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createLowCountries } from "../src/data/lowCountries";
import { containsPoint } from "../src/geo/theatreGeometry";

const theatre = createLowCountries(JSON.parse(readFileSync("public/geo/provinces/provinces.json", "utf8")));
const byId = (id: string) => theatre.provinces.find((p) => p.id === id)!;

describe("Low Countries theatre", () => {
  it("places every province marker inside its real polygon", () => {
    for (const p of theatre.provinces) {
      const { longitude, latitude } = theatre.positions[p.id]!;
      expect(containsPoint(p, [longitude, latitude]), p.name).toBe(true);
    }
  });

  it("keeps each march inside the two neighbouring provinces", () => {
    const bad: string[] = [];
    for (const { ids: [a, b] } of theatre.borders) {
      const path = theatre.routes[\`\${a}>\${b}\`]!;
      const stays = path.slice(1).every((to, leg) => Array.from({ length: 19 }, (_, i) => (i + 1) / 20).every((t) => {
        const from = path[leg]!;
        const point = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t] as const;
        return containsPoint(byId(a), point) || containsPoint(byId(b), point);
      }));
      if (!stays) bad.push(\`\${byId(a).name}>\${byId(b).name}\`);
    }
    expect(bad).toEqual([]);
  });

  it("only links supply routes and formations along real geography", () => {
    const nodes = new Map(theatre.supply.nodes.map((n) => [n.id, n.provinceId]));
    for (const e of theatre.supply.edges) {
      const from = theatre.theatre.provinces.find((p) => p.id === nodes.get(e.fromNodeId))!;
      expect(from.neighbourIds, e.id).toContain(nodes.get(e.toNodeId));
    }
    for (const f of theatre.formations) expect(theatre.positions[f.provinceId]).toBeDefined();
  });
});
