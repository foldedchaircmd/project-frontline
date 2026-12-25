import {
  ALL_SPRITES,
  BUILDINGS,
  FRONTLINE_PALETTE,
  TIER_MARKERS,
  UNITS,
  VEHICLES,
  spriteFrameAt,
  type Sprite,
} from "@frontline/core/sprites/FrontlineSprites";
import { describe, expect, it } from "vitest";

const UNIT_BRANCHES = ["infantry", "artillery", "armour", "motorised"] as const;
const REQUIRED_BUILDINGS = [
  "house",
  "housingExpansion",
  "civic",
  "farm",
  "granary",
  "market",
  "warehouse",
  "workshop",
  "factory",
  "road",
  "railStation",
  "junction",
  "barracks",
  "trainingGround",
  "militaryDepot",
  "fortification",
  "school",
  "academy",
  "researchLab",
  "airfield",
  "hangar",
] as const;

function spriteDimensions(sprite: Sprite): { width: number; height: number } {
  const first = sprite.frames[0];
  if (!first) return { width: 0, height: 0 };
  return { width: first.grid[0]?.length ?? 0, height: first.grid.length };
}

describe("Frontline pixel-art sprites", () => {
  it("defines every required unit branch with three animation poses", () => {
    for (const branch of UNIT_BRANCHES) {
      const unit = UNITS[branch];
      expect(unit, `missing unit branch ${branch}`).toBeDefined();
      expect(unit.walk.frames.length).toBeGreaterThanOrEqual(2);
      expect(unit.stand.frames.length).toBeGreaterThanOrEqual(1);
      expect(unit.hold.frames.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("defines every required building sprite", () => {
    for (const name of REQUIRED_BUILDINGS) {
      expect(BUILDINGS[name], `missing building ${name}`).toBeDefined();
    }
  });

  it("defines animated truck and train sprites", () => {
    expect(VEHICLES.truck.frames.length).toBeGreaterThanOrEqual(2);
    expect(VEHICLES.train.frames.length).toBeGreaterThanOrEqual(2);
  });

  it("defines a tier marker for every development tier", () => {
    for (let tier = 0; tier <= 4; tier++) {
      expect(
        TIER_MARKERS[`tier${tier}`],
        `missing tier marker ${tier}`,
      ).toBeDefined();
    }
  });

  it("keeps every frame of every sprite a uniform rectangle", () => {
    for (const [name, sprite] of Object.entries(ALL_SPRITES)) {
      const { width, height } = spriteDimensions(sprite);
      expect(width, `sprite ${name} has zero width`).toBeGreaterThan(0);
      expect(height, `sprite ${name} has zero height`).toBeGreaterThan(0);
      for (const frame of sprite.frames) {
        expect(frame.grid.length).toBe(height);
        for (const row of frame.grid) {
          expect(row.length).toBe(width);
        }
      }
    }
  });

  it("references only palette keys that exist", () => {
    for (const [name, sprite] of Object.entries(ALL_SPRITES)) {
      for (const frame of sprite.frames) {
        for (const row of frame.grid) {
          for (const char of row) {
            if (char === ".") continue;
            expect(
              FRONTLINE_PALETTE[char],
              `sprite ${name} uses unknown palette key '${char}'`,
            ).toBeDefined();
          }
        }
      }
    }
  });

  it("uses only ASCII characters (no emoji or multibyte glyphs)", () => {
    for (const [name, sprite] of Object.entries(ALL_SPRITES)) {
      for (const frame of sprite.frames) {
        for (const row of frame.grid) {
          // eslint-disable-next-line no-control-regex
          expect(
            /^[\x20-\x7E]*$/.test(row),
            `sprite ${name} has non-ASCII`,
          ).toBe(true);
        }
      }
    }
  });

  it("cycles frames by fps and time", () => {
    const truck = VEHICLES.truck;
    const frameCount = truck.frames.length;
    const first = spriteFrameAt(truck, 0);
    const advanced = spriteFrameAt(truck, 1000 / truck.fps + 1);
    expect(spriteFrameAt(truck, 0)).toBe(first);
    expect(advanced).not.toBe(first);
    // After frameCount frames' worth of time, the loop returns to frame 0.
    const looped = spriteFrameAt(truck, (1000 / truck.fps) * frameCount + 1);
    expect(looped).toBe(first);
  });

  it("returns the only frame for a static sprite regardless of time", () => {
    const house = BUILDINGS.house;
    expect(house.frames).toHaveLength(1);
    expect(spriteFrameAt(house, 0)).toBe(house.frames[0]);
    expect(spriteFrameAt(house, 5000)).toBe(house.frames[0]);
  });

  it("throws when asked to animate a sprite with no frames", () => {
    const empty: Sprite = { frames: [], fps: 6, loop: true };
    expect(() => spriteFrameAt(empty, 0)).toThrow();
  });
});
