import { describe, expect, it } from "vitest";
import { applyFold, canFold, shardsForLifetimeCredits, shardsIfFoldNow } from "./fold";
import { createDefaultMetaState, createDefaultRunState } from "./save";
import { FOLD_K, MIN_SHARDS_TO_FOLD } from "./data";

// Generic formula-shape test: reads K from config, asserts the shape rather than
// pinning specific numbers — spec.md §10 flags Tier 6's cost as a hand-tune target,
// but the Fold formula/K themselves are locked, so a shape test is the right level
// for "does the formula behave correctly", separate from the one pinned case below.
describe("shardsForLifetimeCredits (generic shape)", () => {
  it("floors down to a whole number of Shards", () => {
    const shards = shardsForLifetimeCredits(2 * FOLD_K, FOLD_K); // (2)^(1/3) ≈ 1.26
    expect(shards).toBe(1);
    expect(Number.isInteger(shards)).toBe(true);
  });

  it("is monotonically non-decreasing in lifetime Credits", () => {
    let previous = 0;
    for (let credits = 0; credits <= 10 * FOLD_K; credits += FOLD_K / 4) {
      const shards = shardsForLifetimeCredits(credits, FOLD_K);
      expect(shards).toBeGreaterThanOrEqual(previous);
      previous = shards;
    }
  });

  it("pays 0 Shards at 0 lifetime Credits", () => {
    expect(shardsForLifetimeCredits(0, FOLD_K)).toBe(0);
  });

  it("never returns a negative Shard count", () => {
    expect(shardsForLifetimeCredits(-100, FOLD_K)).toBe(0);
  });
});

// Pinned regression: this specific case is a locked decision (ticket 02), not a
// hand-tune target, so pinning the exact numbers is correct here.
it("pays exactly 3 Shards at 500,000 lifetime Credits with K=18,500", () => {
  expect(shardsForLifetimeCredits(500_000, 18_500)).toBe(3);
});

describe("canFold / the minimum-Shard floor", () => {
  it("is false below the minimum Shard payout", () => {
    const run = createDefaultRunState(0);
    run.lifetimeCreditsThisRun = 1; // far too little to mint even 1 Shard
    expect(shardsIfFoldNow(run)).toBeLessThan(MIN_SHARDS_TO_FOLD);
    expect(canFold(run)).toBe(false);
  });

  it("is true once the payout reaches the minimum", () => {
    const run = createDefaultRunState(0);
    run.lifetimeCreditsThisRun = FOLD_K; // (1)^(1/3) = 1 Shard
    expect(canFold(run)).toBe(true);
  });
});

describe("applyFold", () => {
  it("throws rather than Folding below the minimum Shard payout", () => {
    const run = createDefaultRunState(0);
    const meta = createDefaultMetaState();
    expect(() => applyFold(run, meta, 1_000)).toThrow();
  });

  it("mints the earned Shards and increments foldCount", () => {
    const run = createDefaultRunState(0);
    run.lifetimeCreditsThisRun = 500_000;
    const meta = createDefaultMetaState();

    const result = applyFold(run, meta, 5_000);

    expect(result.meta.singularityShards).toBe(3);
    expect(result.meta.foldCount).toBe(1);
  });

  it("resets the fresh Run to createDefaultRunState's shape, not the old Run's values", () => {
    const run = createDefaultRunState(0);
    run.lifetimeCreditsThisRun = 500_000;
    run.generatorsOwned = [10, 5, 2, 1, 0, 0];
    run.upgradesOwned = ["tier1-yield"];
    const meta = createDefaultMetaState();

    const result = applyFold(run, meta, 5_000);

    expect(result.run).toEqual(createDefaultRunState(5_000, meta.metaUpgradesOwned));
  });

  it("carries an owned Meta-Upgrade's starting-Credits bonus into the reset Run", () => {
    const run = createDefaultRunState(0);
    run.lifetimeCreditsThisRun = 500_000;
    const meta = createDefaultMetaState();
    meta.metaUpgradesOwned = ["meta-starting-credits"];

    const result = applyFold(run, meta, 5_000);

    expect(result.run).toEqual(createDefaultRunState(5_000, ["meta-starting-credits"]));
    expect(result.run.credits).toBeGreaterThan(createDefaultRunState(5_000).credits);
  });
});
