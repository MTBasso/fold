import { describe, expect, it } from "vitest";
import { advanceTicks } from "./tickEngine";
import { creditsPerTick, TICK_MS } from "./offlineProgress";
import { createDefaultRunState } from "./save";
import { collectActiveEffects } from "./economy";

const OWNED_ONLY_RUN = (): ReturnType<typeof createDefaultRunState> => {
  const run = createDefaultRunState(0);
  run.generatorsOwned = [10, 5, 2, 0, 0, 0];
  return run;
};

describe("advanceTicks", () => {
  it("does nothing for less than one whole Tick", () => {
    const run = OWNED_ONLY_RUN();
    const { run: result, result: tickResult } = advanceTicks(run, [], TICK_MS - 1);
    expect(tickResult.elapsedTicks).toBe(0);
    expect(tickResult.creditsEarned).toBe(0);
    expect(result).toBe(run); // same reference — no-op, not just an equal copy
  });

  it("advances exactly one Tick's worth of Credits after 1 second", () => {
    const run = OWNED_ONLY_RUN();
    const perTick = creditsPerTick(run.generatorsOwned, []);

    const { run: result, result: tickResult } = advanceTicks(run, [], run.lastTickAtMs + TICK_MS);

    expect(tickResult.elapsedTicks).toBe(1);
    expect(result.credits).toBeCloseTo(run.credits + perTick, 10);
    expect(result.lifetimeCreditsThisRun).toBeCloseTo(perTick, 10);
    expect(result.lastTickAtMs).toBe(run.lastTickAtMs + TICK_MS);
  });

  it("advances multiple whole Ticks in one call", () => {
    const run = OWNED_ONLY_RUN();
    const perTick = creditsPerTick(run.generatorsOwned, []);

    const { result: tickResult } = advanceTicks(run, [], run.lastTickAtMs + 5 * TICK_MS);

    expect(tickResult.elapsedTicks).toBe(5);
    expect(tickResult.creditsEarned).toBeCloseTo(perTick * 5, 10);
  });

  it("carries a sub-Tick remainder forward instead of dropping it", () => {
    const run = OWNED_ONLY_RUN();

    // Called every 400ms — no individual call crosses a full second, but three of
    // them together do (1200ms), so exactly 1 Tick should land, not 0.
    const first = advanceTicks(run, [], run.lastTickAtMs + 400);
    const second = advanceTicks(first.run, [], run.lastTickAtMs + 800);
    const third = advanceTicks(second.run, [], run.lastTickAtMs + 1_200);

    expect(first.result.elapsedTicks).toBe(0);
    expect(second.result.elapsedTicks).toBe(0);
    expect(third.result.elapsedTicks).toBe(1);
  });

  it("applies active Upgrade/Meta-Upgrade effects the same way offline progress does", () => {
    const run = OWNED_ONLY_RUN();
    run.generatorsOwned[0] = 10;
    const effects = collectActiveEffects(["tier1-yield"], ["meta-yield-all"]);
    const perTick = creditsPerTick(run.generatorsOwned, effects);

    const { result } = advanceTicks(run, effects, run.lastTickAtMs + TICK_MS);

    expect(result.creditsEarned).toBeCloseTo(perTick, 10);
  });

  it("never advances lastTickAtMs to `nowMs` directly — only by whole Ticks", () => {
    const run = OWNED_ONLY_RUN();
    const nowMs = run.lastTickAtMs + 2_500; // 2.5 Ticks
    const { run: result } = advanceTicks(run, [], nowMs);
    expect(result.lastTickAtMs).toBe(run.lastTickAtMs + 2_000);
    expect(result.lastTickAtMs).not.toBe(nowMs);
  });
});
