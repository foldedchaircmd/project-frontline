import { describe, expect, it, vi } from "vitest";
import {
  advanceSimulation,
  advanceWorld,
  createSimulationRuntime,
  createWorldState,
  WORLD_STATE_VERSION,
  type WorldState,
} from "../src/sim/runner";
import { setSimulationSpeed } from "../src/sim/clock";

interface TestWorld {
  readonly food: number;
  readonly events: readonly string[];
}

const stepWorld = (data: TestWorld, tick: number): TestWorld => ({
  food: data.food - 1,
  events: [...data.events, `tick-${tick}`],
});

describe("versioned world state", () => {
  it("creates a versioned world at tick zero", () => {
    expect(createWorldState({ score: 4 })).toEqual({
      schemaVersion: WORLD_STATE_VERSION,
      tick: 0,
      data: { score: 4 },
    });
  });

  it("returns the same state when zero steps are requested", () => {
    const world = createWorldState({ value: 1 });
    const update = vi.fn((data: { value: number }) => data);
    expect(advanceWorld(world, 0, update)).toBe(world);
    expect(update).not.toHaveBeenCalled();
  });

  it("applies exactly one update for one step", () => {
    const world = createWorldState<TestWorld>({ food: 5, events: [] });
    const update = vi.fn(stepWorld);
    const result = advanceWorld(world, 1, update);

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(world.data, 1);
    expect(result.tick).toBe(1);
    expect(result.data).toEqual({ food: 4, events: ["tick-1"] });
  });

  it("applies multiple steps in order, passing each resulting state forward", () => {
    const world = createWorldState<TestWorld>({ food: 5, events: [] });
    const result = advanceWorld(world, 3, stepWorld);

    expect(result.tick).toBe(3);
    expect(result.data).toEqual({
      food: 2,
      events: ["tick-1", "tick-2", "tick-3"],
    });
    expect(world.tick).toBe(0);
    expect(world.data).toEqual({ food: 5, events: [] });
  });

  it("produces identical results from identical inputs and reducers", () => {
    const start = createWorldState<TestWorld>({ food: 20, events: [] });
    expect(advanceWorld(start, 8, stepWorld)).toEqual(advanceWorld(start, 8, stepWorld));
  });

  it("rejects invalid step counts and unsupported save versions", () => {
    const world = createWorldState({ value: 1 });
    expect(() => advanceWorld(world, -1, (data) => data)).toThrow(RangeError);
    expect(() => advanceWorld(world, 1.5, (data) => data)).toThrow(RangeError);
    expect(() => advanceWorld(
      { ...world, schemaVersion: 99 } as unknown as WorldState<{ value: number }>,
      1,
      (data) => data,
    )).toThrow("Unsupported world-state version");
  });

  it("rejects tick overflow before running the reducer", () => {
    const world = createWorldState(
      { value: 1 },
      Number.MAX_SAFE_INTEGER,
    );
    const update = vi.fn((data: { value: number }) => data);

    expect(() => advanceWorld(world, 1, update)).toThrow(RangeError);
    expect(update).not.toHaveBeenCalled();
  });

  it("does not publish a partially advanced world if a reducer throws", () => {
    const world = createWorldState<TestWorld>({ food: 5, events: [] });
    expect(() => advanceWorld(world, 3, (data, tick) => {
      if (tick === 2) throw new Error("step failed");
      return stepWorld(data, tick);
    })).toThrow("step failed");
    expect(world.tick).toBe(0);
    expect(world.data.food).toBe(5);
  });
});

describe("simulation runtime", () => {
  it("keeps the clock and world aligned when no complete tick has elapsed", () => {
    const start = createSimulationRuntime<TestWorld>({ food: 5, events: [] });
    const result = advanceSimulation(start, 400, stepWorld);

    expect(result.steps).toBe(0);
    expect(result.runtime.clock.tick).toBe(0);
    expect(result.runtime.world.tick).toBe(0);
    expect(result.runtime.world.data.food).toBe(5);
  });

  it("applies a world update for each clock step", () => {
    const start = createSimulationRuntime<TestWorld>({ food: 5, events: [] });
    let runtime = start;
    for (let frame = 0; frame < 4; frame += 1) {
      runtime = advanceSimulation(runtime, 250, stepWorld).runtime;
    }

    expect(runtime.clock.tick).toBe(1);
    expect(runtime.world.tick).toBe(1);
    expect(runtime.world.data).toEqual({ food: 4, events: ["tick-1"] });
  });

  it("keeps clock and world aligned at accelerated speed", () => {
    const start = createSimulationRuntime<TestWorld>({ food: 10, events: [] });
    const fast = {
      ...start,
      clock: setSimulationSpeed(start.clock, 4),
    };
    const result = advanceSimulation(fast, 250, stepWorld);

    expect(result.steps).toBe(1);
    expect(result.runtime.world.data.events).toEqual(["tick-1"]);
    expect(result.runtime.world.tick).toBe(result.runtime.clock.tick);
  });

  it("applies accelerated ticks over successive bounded frames", () => {
    const start = createSimulationRuntime<TestWorld>({ food: 10, events: [] });
    const fast = {
      ...start,
      clock: setSimulationSpeed(start.clock, 4),
    };
    let runtime = fast;
    let totalSteps = 0;

    for (let frame = 0; frame < 4; frame += 1) {
      const result = advanceSimulation(runtime, 250, stepWorld);
      runtime = result.runtime;
      totalSteps += result.steps;
    }

    expect(totalSteps).toBe(4);
    expect(runtime.world.tick).toBe(4);
    expect(runtime.world.data.events).toEqual(["tick-1", "tick-2", "tick-3", "tick-4"]);
  });

  it("keeps deterministic output across repeated frame sequences", () => {
    const start = createSimulationRuntime<TestWorld>({ food: 20, events: [] });
    const run = () => {
      let runtime = start;
      for (let frame = 0; frame < 20; frame += 1) {
        runtime = advanceSimulation(runtime, 100, stepWorld).runtime;
      }
      return runtime;
    };

    expect(run()).toEqual(run());
  });

  it("rejects a runtime whose clock and world are already out of sync", () => {
    const start = createSimulationRuntime<TestWorld>({ food: 5, events: [] });
    const broken = {
      ...start,
      world: createWorldState(start.world.data, 1),
    };

    expect(() => advanceSimulation(broken, 250, stepWorld)).toThrow("out of sync");
  });
});
