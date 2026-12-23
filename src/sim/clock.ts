/**
 * Simulation time is advanced in fixed steps, never directly from render frames.
 * At 1×, one simulation step is scheduled per real second. Speed 0 pauses the
 * clock; higher speeds scale accumulated time without changing step size.
 */
export const SIMULATION_TICK_MS = 1_000;
export const MAX_FRAME_DELTA_MS = 250;

export const SIMULATION_SPEEDS = [0, 1, 2, 4] as const;
export type SimulationSpeed = (typeof SIMULATION_SPEEDS)[number];

export interface SimulationClock {
  /** Number of completed fixed simulation steps. */
  readonly tick: number;
  /** 0 pauses; 1, 2 and 4 are simulation-time multipliers. */
  readonly speed: SimulationSpeed;
  /** Real-time milliseconds accumulated towards the next fixed step. */
  readonly accumulatorMs: number;
}

export interface ClockAdvance {
  readonly clock: SimulationClock;
  /** Number of fixed world updates the caller must execute. */
  readonly steps: number;
}

function isSimulationSpeed(value: number): value is SimulationSpeed {
  return (SIMULATION_SPEEDS as readonly number[]).includes(value);
}

function assertClock(clock: SimulationClock): void {
  if (!Number.isSafeInteger(clock.tick) || clock.tick < 0) {
    throw new RangeError("Simulation tick must be a non-negative safe integer.");
  }
  if (!isSimulationSpeed(clock.speed)) {
    throw new RangeError("Unsupported simulation speed.");
  }
  if (
    !Number.isFinite(clock.accumulatorMs) ||
    clock.accumulatorMs < 0 ||
    clock.accumulatorMs >= SIMULATION_TICK_MS
  ) {
    throw new RangeError("Simulation accumulator is outside its valid range.");
  }
}

export function createSimulationClock(startTick = 0): SimulationClock {
  if (!Number.isSafeInteger(startTick) || startTick < 0) {
    throw new RangeError("Simulation tick must be a non-negative safe integer.");
  }

  return {
    tick: startTick,
    speed: 1,
    accumulatorMs: 0,
  };
}

export function setSimulationSpeed(
  clock: SimulationClock,
  speed: SimulationSpeed,
): SimulationClock {
  assertClock(clock);
  if (!isSimulationSpeed(speed)) {
    throw new RangeError("Unsupported simulation speed.");
  }

  return { ...clock, speed };
}

/**
 * Accumulates elapsed wall time and returns whole fixed steps for the caller
 * to apply to the world state. A frame gap is capped so a suspended browser
 * tab cannot cause a large catch-up burst when it resumes.
 */
export function advanceSimulationClock(
  clock: SimulationClock,
  elapsedMs: number,
): ClockAdvance {
  assertClock(clock);
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError("Elapsed time must be a finite, non-negative number.");
  }
  if (clock.speed === 0 || elapsedMs === 0) {
    return { clock, steps: 0 };
  }

  const boundedElapsedMs = Math.min(elapsedMs, MAX_FRAME_DELTA_MS);
  const accumulatedMs = clock.accumulatorMs + boundedElapsedMs * clock.speed;
  const steps = Math.floor(accumulatedMs / SIMULATION_TICK_MS);
  const nextTick = clock.tick + steps;

  if (!Number.isSafeInteger(nextTick)) {
    throw new RangeError("Simulation tick exceeded the safe integer range.");
  }

  return {
    clock: {
      ...clock,
      tick: nextTick,
      accumulatorMs: accumulatedMs - steps * SIMULATION_TICK_MS,
    },
    steps,
  };
}
