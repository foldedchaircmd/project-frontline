import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/sim/initialState";

describe("createInitialState", () => {
  it("starts with the default seed, no loaded theatre and a fresh simulation clock", () => {
    expect(createInitialState()).toEqual({
      seed: 1,
      theatreId: null,
      clock: {
        tick: 0,
        speed: 1,
        accumulatorMs: 0,
      },
    });
  });

  it("accepts an explicit non-negative integer seed", () => {
    expect(createInitialState(42).seed).toBe(42);
  });

  it("rejects invalid seeds", () => {
    expect(() => createInitialState(-1)).toThrow(RangeError);
    expect(() => createInitialState(1.5)).toThrow(RangeError);
  });
});
