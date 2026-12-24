import { describe, expect, it } from "vitest";
import {
  advanceSimulationClock,
  createSimulationClock,
  MAX_FRAME_DELTA_MS,
  setSimulationSpeed,
  SIMULATION_TICK_MS,
} from "../src/sim/clock";

describe("simulation clock", () => {
  it("starts at tick zero at normal speed", () => {
    expect(createSimulationClock()).toEqual({
      tick: 0,
      speed: 1,
      accumulatorMs: 0,
    });
  });

  it("does not advance until a full fixed step has accumulated", () => {
    let clock = createSimulationClock();
    let totalSteps = 0;

    for (let frame = 0; frame < 4; frame++) {
      const result = advanceSimulationClock(clock, 250);
      clock = result.clock;
      totalSteps += result.steps;
    }

    expect(totalSteps).toBe(1);
    expect(clock.tick).toBe(1);
    expect(clock.accumulatorMs).toBe(0);
  });

  it("produces the same ticks when elapsed time is split across render frames", () => {
    const whole = advanceSimulationClock(createSimulationClock(), 200);
    const splitA = advanceSimulationClock(createSimulationClock(), 80);
    const splitB = advanceSimulationClock(splitA.clock, 120);

    expect(whole.clock).toEqual(splitB.clock);
    expect(whole.steps).toBe(splitA.steps + splitB.steps);
  });

  it("scales fixed-step accumulation at higher simulation speeds", () => {
    let clock = setSimulationSpeed(createSimulationClock(), 2);
    const first = advanceSimulationClock(clock, 250);
    clock = first.clock;
    const second = advanceSimulationClock(clock, 250);

    expect(first.steps).toBe(0);
    expect(second.steps).toBe(1);
    expect(second.clock.tick).toBe(1);
  });

  it("pauses without consuming the partial step", () => {
    const first = advanceSimulationClock(createSimulationClock(), 200);
    const partial = advanceSimulationClock(first.clock, 250).clock;
    const paused = setSimulationSpeed(partial, 0);
    const result = advanceSimulationClock(paused, 10_000);

    expect(result.steps).toBe(0);
    expect(result.clock).toEqual(paused);
    expect(result.clock.accumulatorMs).toBe(450);
  });

  it("preserves fractional progress when the speed changes", () => {
    const first = advanceSimulationClock(createSimulationClock(), 250);
    const partial = advanceSimulationClock(first.clock, 250).clock;
    const fast = setSimulationSpeed(partial, 2);
    const result = advanceSimulationClock(fast, 250);

    expect(result.steps).toBe(1);
    expect(result.clock.accumulatorMs).toBe(0);
  });

  it("caps a long frame gap to prevent a resume catch-up burst", () => {
    const result = advanceSimulationClock(
      setSimulationSpeed(createSimulationClock(), 4),
      60_000,
    );

    expect(result.steps).toBe(1);
    expect(result.clock.accumulatorMs).toBe(0);
    expect(MAX_FRAME_DELTA_MS).toBe(250);
  });

  it("rejects invalid elapsed time and clock values", () => {
    const start = createSimulationClock();
    expect(() => advanceSimulationClock(start, -1)).toThrow(RangeError);
    expect(() => advanceSimulationClock(start, Number.NaN)).toThrow(RangeError);
    expect(() => setSimulationSpeed(start, 3 as never)).toThrow(RangeError);
    expect(() => createSimulationClock(-1)).toThrow(RangeError);
  });

  it("does not mutate the earlier clock state", () => {
    const start = createSimulationClock();
    const next = setSimulationSpeed(start, 4);

    expect(start.speed).toBe(1);
    expect(next.speed).toBe(4);
    expect(next).not.toBe(start);
  });

  it("uses a fixed one-second base step", () => {
    expect(SIMULATION_TICK_MS).toBe(1_000);
  });
});
