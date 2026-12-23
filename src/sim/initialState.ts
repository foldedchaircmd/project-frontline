import { createSimulationClock, type SimulationClock } from "./clock";

export interface InitialSimulationState {
  readonly seed: number;
  readonly theatreId: null;
  readonly clock: SimulationClock;
}

export function createInitialState(seed = 1): InitialSimulationState {
  if (!Number.isSafeInteger(seed) || seed < 0) {
    throw new RangeError("Seed must be a non-negative safe integer.");
  }

  return Object.freeze({
    seed,
    theatreId: null,
    clock: createSimulationClock(),
  });
}
