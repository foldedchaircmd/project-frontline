import {
  advanceSimulationClock,
  createSimulationClock,
  type SimulationClock,
} from "./clock";

export const WORLD_STATE_VERSION = 1 as const;

export interface WorldState<T> {
  /** Save-data schema version for this world snapshot. */
  readonly schemaVersion: typeof WORLD_STATE_VERSION;
  /** Number of simulation steps already applied to this world. */
  readonly tick: number;
  /** Immutable domain data owned by the game systems. */
  readonly data: T;
}

export interface SimulationRuntime<T> {
  readonly clock: SimulationClock;
  readonly world: WorldState<T>;
}

export interface SimulationAdvance<T> {
  readonly runtime: SimulationRuntime<T>;
  readonly steps: number;
}

/** A reducer applies one complete fixed world step and returns new domain data. */
export type WorldStep<T> = (data: T, nextTick: number) => T;

function assertTick(tick: number): void {
  if (!Number.isSafeInteger(tick) || tick < 0) {
    throw new RangeError("World tick must be a non-negative safe integer.");
  }
}

function assertWorldVersion(version: number): void {
  if (version !== WORLD_STATE_VERSION) {
    throw new RangeError(`Unsupported world-state version: ${version}`);
  }
}

export function createWorldState<T>(data: T, startTick = 0): WorldState<T> {
  assertTick(startTick);
  return Object.freeze({
    schemaVersion: WORLD_STATE_VERSION,
    tick: startTick,
    data,
  });
}

export function createSimulationRuntime<T>(
  initialWorldData: T,
  startTick = 0,
): SimulationRuntime<T> {
  return Object.freeze({
    clock: createSimulationClock(startTick),
    world: createWorldState(initialWorldData, startTick),
  });
}

/**
 * Applies exactly one reducer call per requested fixed step.
 * The reducer must be deterministic and return new data rather than mutating
 * its input. Rendering and browser-frame timing do not belong in this layer.
 */
export function advanceWorld<T>(
  world: WorldState<T>,
  steps: number,
  stepWorld: WorldStep<T>,
): WorldState<T> {
  assertWorldVersion(world.schemaVersion);
  assertTick(world.tick);
  if (!Number.isSafeInteger(steps) || steps < 0) {
    throw new RangeError("World steps must be a non-negative safe integer.");
  }
  if (!Number.isSafeInteger(world.tick + steps)) {
    throw new RangeError("World tick exceeded the safe integer range.");
  }
  if (steps === 0) return world;

  let data = world.data;
  let tick = world.tick;
  for (let index = 0; index < steps; index += 1) {
    tick += 1;
    data = stepWorld(data, tick);
  }

  return createWorldState(data, tick);
}

/**
 * Advances wall time, then applies every complete fixed step to the world.
 * Clock and world ticks must begin aligned and remain aligned.
 */
export function advanceSimulation<T>(
  runtime: SimulationRuntime<T>,
  elapsedMs: number,
  stepWorld: WorldStep<T>,
): SimulationAdvance<T> {
  if (runtime.clock.tick !== runtime.world.tick) {
    throw new RangeError("Simulation clock and world ticks are out of sync.");
  }

  const clockAdvance = advanceSimulationClock(runtime.clock, elapsedMs);
  const world = advanceWorld(runtime.world, clockAdvance.steps, stepWorld);

  if (world.tick !== clockAdvance.clock.tick) {
    throw new Error("Simulation clock and world failed to advance together.");
  }

  return {
    runtime: Object.freeze({
      clock: clockAdvance.clock,
      world,
    }),
    steps: clockAdvance.steps,
  };
}
