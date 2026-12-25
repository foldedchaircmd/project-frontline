/**
 * Original pixel-art sprite data for the Project Frontline living world.
 *
 * Pure data module — no DOM, no client imports. Grids are ASCII art: each
 * character is a key into {@link FRONTLINE_PALETTE}, "." is transparent.
 * Deliberately authored, chunky, readable at strategic map scale. No emoji,
 * no photographic images, no giant detailed sprites.
 */

export type SpriteColorKey = string;

export interface SpriteFrame {
  readonly grid: readonly string[];
}

export interface Sprite {
  readonly frames: readonly SpriteFrame[];
  readonly fps: number;
  readonly loop: boolean;
}

/** Color key → hex. Keys are semantic (roof, wall, helmet…), never raw hex. */
export const FRONTLINE_PALETTE: Readonly<Record<string, string>> = {
  // Terrain / ground tones
  ground: "#3f4a3a",
  road: "#8a8577",
  rail: "#6b6257",
  // Building families
  wall: "#b8a98c",
  wallDark: "#8f8168",
  roof: "#9a4f3e",
  roofDark: "#6f382c",
  roofSlate: "#5c6a74",
  timber: "#6e4f35",
  glass: "#8fb3c9",
  // Agriculture
  crop: "#7d9440",
  cropDark: "#5f7430",
  hay: "#c9b06a",
  // Commerce
  market: "#c98a3e",
  marketDark: "#a86e2c",
  crate: "#9a7b4a",
  // Industry
  metal: "#7a7f88",
  metalDark: "#565a62",
  chimney: "#4a4d54",
  smoke: "#9aa0a8",
  // Military
  uniform: "#5a6a4a",
  uniformDark: "#43503a",
  helmet: "#6e7a55",
  fort: "#8f8878",
  fortDark: "#6b6558",
  // Vehicles
  truck: "#7a6a4a",
  truckDark: "#5a4e38",
  canvas: "#9a8a5a",
  wheel: "#2e2c28",
  trainBody: "#5c6270",
  trainDark: "#42464f",
  track: "#4a4640",
  // Personnel
  skin: "#c9a884",
  rifle: "#3d342a",
  // Tier / selection
  tier0: "#c9c2ae",
  tier1: "#d8c9a4",
  tier2: "#e0b96a",
  tier3: "#c98a3e",
  tier4: "#a45d4f",
  select: "#ffd24a",
  // Single-character aliases so sprite grids stay short and readable.
  h: "#6e7a55", // helmet
  p: "#c9a884", // skin
  u: "#5a6a4a", // uniform
  w: "#b8a98c", // wall
  d: "#6f382c", // door / roofDark
  m: "#7a7f88", // metal
  t: "#6e4f35", // timber
  c: "#9a8a5a", // canvas
  b: "#5c6270", // trainBody
  r: "#8a8577", // road
  s: "#5c6a74", // roofSlate
  f: "#8f8878", // fort
  g: "#8fb3c9", // glass
  y: "#c9b06a", // hay
  M: "#a86e2c", // marketDark
};

function frame(...rows: string[]): SpriteFrame {
  // Normalise to a perfect rectangle: pad shorter rows with transparent pixels
  // so every row has the same width. Keeps authoring forgiving while
  // guaranteeing the renderer can draw a uniform grid.
  const width = Math.max(...rows.map((row) => row.length));
  const grid = rows.map((row) => row.padEnd(width, "."));
  return { grid };
}

function sprite(fps: number, loop: boolean, ...frames: SpriteFrame[]): Sprite {
  return { frames, fps, loop };
}

/** Returns the frame to display at a given animation time. */
export function spriteFrameAt(sprite: Sprite, timeMs: number): SpriteFrame {
  if (sprite.frames.length === 0) {
    throw new Error("Cannot animate a sprite with no frames");
  }
  if (sprite.frames.length === 1 || sprite.fps <= 0) {
    return sprite.frames[0]!;
  }
  const safeTime = sprite.loop ? Math.max(0, timeMs) : Math.max(0, timeMs);
  const frameIndex = Math.floor(safeTime / (1000 / sprite.fps));
  return sprite.frames[frameIndex % sprite.frames.length]!;
}

// ---------------------------------------------------------------------------
// Military units — one sprite per branch, three animation loops each.
// Silhouette language: helmet + body + rifle (infantry), towed gun
// (artillery), tank hull + turret (armour), halftrack (motorised).
// ---------------------------------------------------------------------------

const infantryStand = frame(
  "..........",
  "....hh....",
  "...hpph...",
  "..huppuh..",
  "..huppuh..",
  "..huuuuh..",
  "..huuuuh..",
  "..huu..u..",
  "..huu..u..",
  "..hh...u..",
  "..hh...u..",
  "...r....r.",
  "...r....r.",
);

const infantryWalkA = frame(
  "..........",
  "....hh....",
  "...hpph...",
  "..huppuh..",
  "..huppuh..",
  "..huuuuh..",
  "..huuuuh..",
  "..huu..u..",
  "..huu..u..",
  "..hh...u..",
  "..hh...u..",
  "...r....r.",
  "...r......",
);

const infantryWalkB = frame(
  "..........",
  "....hh....",
  "...hpph...",
  "..huppuh..",
  "..huppuh..",
  "..huuuuh..",
  "..huuuuh..",
  "..huu..u..",
  "..huu..u..",
  "..hh...u..",
  "..hh...u..",
  "...r....r.",
  ".....r...r",
);

const infantryHold = frame(
  "..........",
  "....hh....",
  "...hpph...",
  "..huppuh..",
  "..huppuh..",
  "..huuuuh..",
  "..huuuuh..",
  "..huu..u..",
  "..huu..u..",
  "..hh...u..",
  "..hh...u..",
  "...r....r.",
  "...r....r.",
);

const artilleryStand = frame(
  "............",
  "....hh......",
  "...hpph.....",
  "..huppuh....",
  "..huppuh....",
  "..huuuuh....",
  "..huuuuh....",
  "..huu..u....",
  "..huu..u....",
  "..hh...u....",
  "..hh...u....",
  "...r....rrrr",
  "...r....rrrr",
);

const artilleryWalkA = frame(
  "............",
  "....hh......",
  "...hpph.....",
  "..huppuh....",
  "..huppuh....",
  "..huuuuh....",
  "..huuuuh....",
  "..huu..u....",
  "..huu..u....",
  "..hh...u....",
  "..hh...u....",
  "...r....rrrr",
  "...r....rrrr",
);

const artilleryWalkB = frame(
  "............",
  "....hh......",
  "...hpph.....",
  "..huppuh....",
  "..huppuh....",
  "..huuuuh....",
  "..huuuuh....",
  "..huu..u....",
  "..huu..u....",
  "..hh...u....",
  "..hh...u....",
  "...r....rrrr",
  "...r....rrrr",
);

const artilleryHold = frame(
  "............",
  "....hh......",
  "...hpph.....",
  "..huppuh....",
  "..huppuh....",
  "..huuuuh....",
  "..huuuuh....",
  "..huu..u....",
  "..huu..u....",
  "..hh...u....",
  "..hh...u....",
  "...r....rrrr",
  "...r....rrrr",
);

const armourStand = frame(
  "..............",
  ".......mm....",
  "......mmmm...",
  "....mmmmmmm..",
  "..mmmmmmmmmm.",
  "..mmmmmmmmmm.",
  "..mmwwwwwwmm.",
  "..wwwwwwwwww.",
  "..wwwwwwwwww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..............",
);

const armourWalkA = frame(
  "..............",
  ".......mm....",
  "......mmmm...",
  "....mmmmmmm..",
  "..mmmmmmmmmm.",
  "..mmmmmmmmmm.",
  "..mmwwwwwwmm.",
  "..wwwwwwwwww.",
  "..wwwwwwwwww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..............",
);

const armourWalkB = frame(
  "..............",
  ".......mm....",
  "......mmmm...",
  "....mmmmmmm..",
  "..mmmmmmmmmm.",
  "..mmmmmmmmmm.",
  "..mmwwwwwwmm.",
  "..wwwwwwwwww.",
  "..wwwwwwwwww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..............",
);

const armourHold = frame(
  "..............",
  ".......mm....",
  "......mmmm...",
  "....mmmmmmm..",
  "..mmmmmmmmmm.",
  "..mmmmmmmmmm.",
  "..mmwwwwwwmm.",
  "..wwwwwwwwww.",
  "..wwwwwwwwww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..ww..w...ww.",
  "..............",
);

const motorisedStand = frame(
  "................",
  "......cccc......",
  ".....cccccc.....",
  "....tttttttt....",
  "..tttttttttttt..",
  "..tttttttttttt..",
  "..ttwwttttwwtt..",
  "..wwwwwwwwwwww..",
  "..wwwwwwwwwwww..",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "................",
);

const motorisedWalkA = frame(
  "................",
  "......cccc......",
  ".....cccccc.....",
  "....tttttttt....",
  "..tttttttttttt..",
  "..tttttttttttt..",
  "..ttwwttttwwtt..",
  "..wwwwwwwwwwww..",
  "..wwwwwwwwwwww..",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "................",
);

const motorisedWalkB = frame(
  "................",
  "......cccc......",
  ".....cccccc.....",
  "....tttttttt....",
  "..tttttttttttt..",
  "..tttttttttttt..",
  "..ttwwttttwwtt..",
  "..wwwwwwwwwwww..",
  "..wwwwwwwwwwww..",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "................",
);

const motorisedHold = frame(
  "................",
  "......cccc......",
  ".....cccccc.....",
  "....tttttttt....",
  "..tttttttttttt..",
  "..tttttttttttt..",
  "..ttwwttttwwtt..",
  "..wwwwwwwwwwww..",
  "..wwwwwwwwwwww..",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "..ww..ww..ww..w.",
  "................",
);

export interface UnitAnimations {
  readonly walk: Sprite;
  readonly stand: Sprite;
  readonly hold: Sprite;
}

export const UNITS: Readonly<Record<string, UnitAnimations>> = {
  infantry: {
    walk: sprite(6, true, infantryWalkA, infantryWalkB),
    stand: sprite(0, true, infantryStand),
    hold: sprite(0, true, infantryHold),
  },
  artillery: {
    walk: sprite(6, true, artilleryWalkA, artilleryWalkB),
    stand: sprite(0, true, artilleryStand),
    hold: sprite(0, true, artilleryHold),
  },
  armour: {
    walk: sprite(6, true, armourWalkA, armourWalkB),
    stand: sprite(0, true, armourStand),
    hold: sprite(0, true, armourHold),
  },
  motorised: {
    walk: sprite(6, true, motorisedWalkA, motorisedWalkB),
    stand: sprite(0, true, motorisedStand),
    hold: sprite(0, true, motorisedHold),
  },
};

// ---------------------------------------------------------------------------
// Buildings — one static sprite per facility. Visually distinct by family.
// ---------------------------------------------------------------------------

const house = frame(
  ".....rrrr.....",
  "...rrrrrrrr...",
  "..rrrrrrrrrr..",
  "..wwwwwwwwww..",
  "..wwwwwwwwww..",
  "..wwwwwwwwww..",
  "..wwdwwwwdww..",
  "..wwdwwwwdww..",
  "..wwwwwwwwww..",
  "..wwwwwwwwww..",
  "..tttttttttt..",
  "..tttttttttt..",
);

const housingExpansion = frame(
  "......rrr.....",
  "....rrrrrrr...",
  "...rrrrrrrrr..",
  "...wwwwwwwww..",
  "...wwwwwwwww..",
  "...wwwwwwwww..",
  "...wdwwwdwww..",
  "...wdwwwdwww..",
  "...wwwwwwwww..",
  "...wwwwwwwww..",
  "...ttttttttt..",
  "...ttttttttt..",
);

const civic = frame(
  "....rrrrrrr...",
  "..rrrrrrrrrr..",
  ".rrrrrrrrrrrr.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".wwwwwggwwwww.",
  ".wwwwwggwwwww.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".tttttttttttt.",
  ".tttttttttttt.",
);

const farm = frame(
  "......ccccc...",
  "....ccccccccc.",
  "..ccccccccccc.",
  ".hh.ccccccccc.",
  ".hh.ccccccccc.",
  ".hh.ccccccccc.",
  ".hh.cchh..ccc.",
  ".hh.cchh..ccc.",
  ".hh.ccccccccc.",
  "..hh..ccccc..",
  "...hhhhhhhh...",
  "...hhhhhhhh...",
);

const granary = frame(
  "....yyyyyy....",
  "...yyyyyyyy...",
  "..yyyyyyyyyy..",
  "..yyyyyyyyyy..",
  "..yyyyyyyyyy..",
  "..wwwwwwwwww..",
  "..wwwwwwwwww..",
  "..wwwwwwwwww..",
  "..wwwwwwwwww..",
  "..wwwwwwwwww..",
  "..tttttttttt..",
  "..tttttttttt..",
);

const market = frame(
  "....mmmmmmmm..",
  "..mmmmmmmmmm..",
  ".mmmmmmmmmmmm.",
  ".mMmmmmmmmmMm.",
  ".mMmmmmmmmmMm.",
  ".mMmmmmmmmmMm.",
  ".mmmmmmmmmmmm.",
  ".mmmmmmmmmmmm.",
  "..tttttttttt..",
  "..tttttttttt..",
  "..tttttttttt..",
  "..tttttttttt..",
);

const warehouse = frame(
  "....rrrrrrr...",
  "..rrrrrrrrrr..",
  ".rrrrrrrrrrrr.",
  ".wwwwwwwwwwww.",
  ".wccwccwccwcc.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".tttttttttttt.",
  ".tttttttttttt.",
);

const workshop = frame(
  "....mmmmmm....",
  "...mmmmmmmm...",
  "..mmmmmmmmmm..",
  "..mmmmmmmmmm..",
  "..mmggmmggmm..",
  "..mmggmmggmm..",
  "..mmmmmmmmmm..",
  "..mmmmmmmmmm..",
  "..mmmmmmmmmm..",
  "..tttttttttt..",
  "..tttttttttt..",
  "..tttttttttt..",
);

const factory = frame(
  "...cccc......m",
  "...cccc......m",
  "..cccccc....mm",
  "..cccccc....mm",
  ".mmmmmmmmmmmmm",
  ".mmmmmmmmmmmmm",
  ".mmggmmggmmgg.",
  ".mmggmmggmmgg.",
  ".mmmmmmmmmmmmm",
  ".mmmmmmmmmmmmm",
  ".mmmmmmmmmmmmm",
  ".tttttttttttt.",
);

const road = frame(
  "..............",
  "..............",
  "..............",
  "..............",
  "..rrrrrrrrrr..",
  "..rrrrrrrrrr..",
  "..rrrrrrrrrr..",
  "..rrrrrrrrrr..",
  "..............",
  "..............",
  "..............",
  "..............",
);

const railStation = frame(
  "....sssssss...",
  "..ssssssssss..",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  "..tttttttttt..",
  ".rrrrrrrrrrrr.",
  ".rrrrrrrrrrrr.",
);

const junction = frame(
  "..............",
  "..............",
  "..............",
  "....rrrr......",
  "....rrrr......",
  "..rrrrrrrr....",
  "..rrrrrrrr....",
  "..rrrrrrrr....",
  "..rrrrrrrr....",
  "....rrrr......",
  "....rrrr......",
  "..............",
);

const barracks = frame(
  "....ffffffff..",
  "..ffffffffff..",
  ".ffffffffffff.",
  ".uuuuuuuuuuuu.",
  ".uuuuuuuuuuuu.",
  ".uuguuuguuuuu.",
  ".uuguuuguuuuu.",
  ".uuuuuuuuuuuu.",
  ".uuuuuuuuuuuu.",
  ".uuuuuuuuuuuu.",
  "..tttttttttt..",
  "..tttttttttt..",
);

const trainingGround = frame(
  "..............",
  "..............",
  "..uu..uu..uu..",
  "..uu..uu..uu..",
  "..uu..uu..uu..",
  "..uu..uu..uu..",
  "..uu..uu..uu..",
  "..uu..uu..uu..",
  "..uu..uu..uu..",
  "..uu..uu..uu..",
  "..uu..uu..uu..",
  "..tttttttttt..",
);

const militaryDepot = frame(
  "....ffffff....",
  "..ffffffffff..",
  ".ffffffffffff.",
  ".uuuuuuuuuuuu.",
  ".u.uu.uu.uu.u.",
  ".uuuuuuuuuuuu.",
  ".uuuuuuuuuuuu.",
  ".uuuuuuuuuuuu.",
  ".uuuuuuuuuuuu.",
  ".uuuuuuuuuuuu.",
  "..tttttttttt..",
  "..tttttttttt..",
);

const fortification = frame(
  "..ffff..ffff..",
  "..ffff..ffff..",
  ".ffffff.ffffff",
  ".ffffff.ffffff",
  ".ffff...ffff..",
  ".ffff...ffff..",
  ".fff.....fff..",
  ".fff.....fff..",
  ".ff.......ff..",
  ".ff.......ff..",
  ".ffffffffffff.",
  ".ffffffffffff.",
);

const school = frame(
  "....rrrrrrr...",
  "..rrrrrrrrrr..",
  ".rrrrrrrrrrrr.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".wwwwwggwwwww.",
  ".wwwwwggwwwww.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  "..tttttttttt..",
  "..tttttttttt..",
);

const academy = frame(
  "....rrrrrrr...",
  "..rrrrrrrrrr..",
  ".rrrrrrrrrrrr.",
  ".rrrrrrrrrrrr.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  ".wwggwwwwggww.",
  ".wwggwwwwggww.",
  ".wwwwwwwwwwww.",
  ".wwwwwwwwwwww.",
  "..tttttttttt..",
  "..tttttttttt..",
);

const researchLab = frame(
  "....ssssss....",
  "..ssssssssss..",
  ".ssssssssssss.",
  ".ssggssssggss.",
  ".ssggssssggss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  "..tttttttttt..",
  "..tttttttttt..",
);

const airfield = frame(
  "..............",
  "..............",
  "..............",
  "..............",
  "..ssssssssss..",
  "..ssssssssss..",
  "..ssssssssss..",
  "..ssssssssss..",
  "..............",
  "..............",
  "..............",
  "..............",
);

const hangar = frame(
  "....sssssss...",
  "..ssssssssss..",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  ".ssssssssssss.",
  "..tttttttttt..",
  "..tttttttttt..",
  "..tttttttttt..",
);

export const BUILDINGS: Readonly<Record<string, Sprite>> = {
  house: sprite(0, true, house),
  housingExpansion: sprite(0, true, housingExpansion),
  civic: sprite(0, true, civic),
  farm: sprite(0, true, farm),
  granary: sprite(0, true, granary),
  market: sprite(0, true, market),
  warehouse: sprite(0, true, warehouse),
  workshop: sprite(0, true, workshop),
  factory: sprite(0, true, factory),
  road: sprite(0, true, road),
  railStation: sprite(0, true, railStation),
  junction: sprite(0, true, junction),
  barracks: sprite(0, true, barracks),
  trainingGround: sprite(0, true, trainingGround),
  militaryDepot: sprite(0, true, militaryDepot),
  fortification: sprite(0, true, fortification),
  school: sprite(0, true, school),
  academy: sprite(0, true, academy),
  researchLab: sprite(0, true, researchLab),
  airfield: sprite(0, true, airfield),
  hangar: sprite(0, true, hangar),
};

// ---------------------------------------------------------------------------
// Vehicles — tiny animated sprites so convoys visibly move along real routes.
// ---------------------------------------------------------------------------

const truckFrameA = frame(
  "....................",
  "....................",
  "......ccccccccccc..",
  ".....ccccccccccccc.",
  ".....ttttttttttttt.",
  "..tttttttttttttttt.",
  "..tttttttttttttttt.",
  "..wwwwwwwwwwwwwwww.",
  "..w.ww.ww.ww.ww.ww.",
  "..w.ww.ww.ww.ww.ww.",
  "..w.ww.ww.ww.ww.ww.",
  "....................",
);

const truckFrameB = frame(
  "....................",
  "....................",
  "......ccccccccccc..",
  ".....ccccccccccccc.",
  ".....ttttttttttttt.",
  "..tttttttttttttttt.",
  "..tttttttttttttttt.",
  "..wwwwwwwwwwwwwwww.",
  "..ww.ww.ww.ww.ww.ww",
  "..ww.ww.ww.ww.ww.ww",
  "..ww.ww.ww.ww.ww.ww",
  "....................",
);

const trainFrameA = frame(
  "........................",
  "........................",
  "........................",
  "..bbb..bbb..bbb..bbbb..",
  "..bbb..bbb..bbb..bbbb..",
  "..bbb..bbb..bbb..bbbb..",
  "..bbb..bbb..bbb..bbbb..",
  "..bbb..bbb..bbb..bbbb..",
  "..ttttttttttttttttttt.",
  "..ttttttttttttttttttt.",
  "..wwwwwwwwwwwwwwwwwww.",
  "..w.w.w.w.w.w.w.w.w.w.",
  "..w.w.w.w.w.w.w.w.w.w.",
  "........................",
);

const trainFrameB = frame(
  "........................",
  "........................",
  "........................",
  "..bbb..bbb..bbb..bbbb..",
  "..bbb..bbb..bbb..bbbb..",
  "..bbb..bbb..bbb..bbbb..",
  "..bbb..bbb..bbb..bbbb..",
  "..bbb..bbb..bbb..bbbb..",
  "..ttttttttttttttttttt.",
  "..ttttttttttttttttttt.",
  "..wwwwwwwwwwwwwwwwwww.",
  "..w.w.w.w.w.w.w.w.w.w.",
  "..w.w.w.w.w.w.w.w.w.w.",
  "........................",
);

export const VEHICLES: Readonly<Record<string, Sprite>> = {
  truck: sprite(6, true, truckFrameA, truckFrameB),
  train: sprite(6, true, trainFrameA, trainFrameB),
};

// ---------------------------------------------------------------------------
// Settlement tier markers — tiny flags/insignia, distinguishable at zoom.
// ---------------------------------------------------------------------------

const tierHamlet = frame("..t..", "..t..", "..t..", "..t..", "..t..");

const tierVillage = frame("..t..", ".tt..", "..t..", "..t..", "..t..");

const tierTown = frame("..t..", ".ttt.", "..t..", "..t..", "..t..");

const tierCity = frame("..t..", ".ttt.", ".ttt.", "..t..", "..t..");

const tierMajorCity = frame("..t..", ".ttt.", ".ttt.", ".ttt.", "..t..");

export const TIER_MARKERS: Readonly<Record<string, Sprite>> = {
  tier0: sprite(0, true, tierHamlet),
  tier1: sprite(0, true, tierVillage),
  tier2: sprite(0, true, tierTown),
  tier3: sprite(0, true, tierCity),
  tier4: sprite(0, true, tierMajorCity),
};

export const ALL_SPRITES: Readonly<Record<string, Sprite>> = {
  ...Object.fromEntries(
    Object.entries(UNITS).flatMap(([name, anims]) =>
      Object.entries(anims).map(([pose, sp]) => [`${name}.${pose}`, sp]),
    ),
  ),
  ...BUILDINGS,
  ...VEHICLES,
  ...TIER_MARKERS,
};
