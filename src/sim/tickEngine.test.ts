import { describe, expect, it } from "vitest";
import { advanceTicks } from "./tickEngine";
import { applyOfflineProgress, TICK_MS } from "./offlineProgress";
import { createDefaultRunState } from "./save";
import { collectActiveEffects, effectivePlanetMultiplier } from "./economy";
import { SECTOR_ALPHA_TIERS } from "./data";

// Tier 1's cycleLengthTicks is 1 (see data.ts), so it pays out every single Tick —
// the simplest case, equivalent to the old continuous-payout behavior. Docked
// there by default (createDefaultRunState), so its payout carries the Docked bonus.
const TIER1_ONLY_RUN = (): ReturnType<typeof createDefaultRunState> => {
  const run = createDefaultRunState(0);
  run.modulesOwned = [10, 0, 0, 0, 0, 0];
  run.armedTiers = [true, false, false, false, false, false];
  return run;
};

// Tier 2's cycleLengthTicks is 2 — needs two Ticks to complete one cycle.
// Docked at Tier 2, so its payout carries the Docked bonus (ADR 0002).
const TIER2_ONLY_RUN = (): ReturnType<typeof createDefaultRunState> => {
  const run = createDefaultRunState(0);
  run.modulesOwned = [0, 5, 0, 0, 0, 0];
  run.dockedTierNumber = 2;
  run.armedTiers = [false, true, false, false, false, false];
  return run;
};

describe("advanceTicks", () => {
  it("does nothing for less than one whole Tick", () => {
    const run = TIER1_ONLY_RUN();
    const { run: result, result: tickResult } = advanceTicks(run, [], TICK_MS - 1);
    expect(tickResult.elapsedTicks).toBe(0);
    expect(tickResult.creditsEarned).toBe(0);
    expect(result).toBe(run); // same reference — no-op, not just an equal copy
  });

  it("pays out a Tier whose cycle completes exactly on this Tick", () => {
    const run = TIER1_ONLY_RUN();
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const expectedPayout = run.modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, true);

    const { run: result, result: tickResult } = advanceTicks(run, [], run.lastTickAtMs + TICK_MS);

    expect(tickResult.elapsedTicks).toBe(1);
    expect(result.credits).toBeCloseTo(run.credits + expectedPayout, 10);
    expect(result.lifetimeCreditsThisRun).toBeCloseTo(expectedPayout, 10);
    expect(result.lastTickAtMs).toBe(run.lastTickAtMs + TICK_MS);
    expect(result.cycleProgressTicks[0]).toBe(0); // cycle completed, progress resets
  });

  it("carries cycle progress forward without paying out until the cycle completes", () => {
    const run = TIER2_ONLY_RUN();

    const { run: result, result: tickResult } = advanceTicks(run, [], run.lastTickAtMs + TICK_MS);

    expect(tickResult.creditsEarned).toBe(0);
    expect(result.credits).toBe(run.credits);
    expect(result.cycleProgressTicks[1]).toBe(1); // 1 of 2 Ticks into the cycle
  });

  it("pays out once accumulated progress crosses the cycle length", () => {
    const run = TIER2_ONLY_RUN();
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const expectedPayout = run.modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2, true);

    const first = advanceTicks(run, [], run.lastTickAtMs + TICK_MS);
    const second = advanceTicks(first.run, [], run.lastTickAtMs + 2 * TICK_MS);

    expect(first.result.creditsEarned).toBe(0);
    expect(second.result.creditsEarned).toBeCloseTo(expectedPayout, 10);
    expect(second.run.credits).toBeCloseTo(run.credits + expectedPayout, 10);
    expect(second.run.cycleProgressTicks[1]).toBe(0);
  });

  it("caps at exactly one cycle's payout even when elapsed Ticks span several cycles, and disarms (single-use arm addendum)", () => {
    const run = TIER2_ONLY_RUN();
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const payoutPerCycle = run.modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2, true);

    // 5 elapsed Ticks over a 2-Tick cycle: under the old always-armed model this
    // would complete 2 full cycles — now the Tier disarms after the first
    // completed cycle, so the remaining 3 Ticks' worth of progress is discarded.
    const { run: result, result: tickResult } = advanceTicks(run, [], run.lastTickAtMs + 5 * TICK_MS);

    expect(tickResult.elapsedTicks).toBe(5);
    expect(tickResult.creditsEarned).toBeCloseTo(payoutPerCycle, 10);
    expect(result.cycleProgressTicks[1]).toBe(0);
    expect(result.armedTiers[1]).toBe(false);
  });

  it("reads owned count at completion time, so buying mid-cycle boosts the in-flight payout", () => {
    const run = TIER2_ONLY_RUN();
    const tier2 = SECTOR_ALPHA_TIERS[1]!;

    const first = advanceTicks(run, [], run.lastTickAtMs + TICK_MS); // 1 of 2 Ticks in
    const boosted = { ...first.run, modulesOwned: [0, 20, 0, 0, 0, 0] as typeof run.modulesOwned };
    const second = advanceTicks(boosted, [], run.lastTickAtMs + 2 * TICK_MS); // cycle completes

    const expectedPayout = 20 * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2, true);
    expect(second.result.creditsEarned).toBeCloseTo(expectedPayout, 10);
  });

  it("skips an unowned Tier without accumulating cycle progress", () => {
    const run = createDefaultRunState(0); // all Tiers unowned
    const { run: result, result: tickResult } = advanceTicks(run, [], run.lastTickAtMs + 10 * TICK_MS);
    expect(tickResult.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("carries a sub-Tick remainder forward instead of dropping it", () => {
    const run = TIER1_ONLY_RUN();

    // Called every 400ms — no individual call crosses a full second, but three of
    // them together do (1200ms), so exactly 1 Tick should land, not 0.
    const first = advanceTicks(run, [], run.lastTickAtMs + 400);
    const second = advanceTicks(first.run, [], run.lastTickAtMs + 800);
    const third = advanceTicks(second.run, [], run.lastTickAtMs + 1_200);

    expect(first.result.elapsedTicks).toBe(0);
    expect(second.result.elapsedTicks).toBe(0);
    expect(third.result.elapsedTicks).toBe(1);
  });

  it("applies active Upgrade/Meta-Upgrade effects to cycle payouts", () => {
    const run = TIER1_ONLY_RUN();
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const effects = collectActiveEffects(["tier1-yield"], ["meta-yield-all"]);
    const boostedYield = tier1.unitYield * 1.5 * 1.1; // tier1-yield (1.5x) * meta-yield-all (1.1x)
    const expectedPayout = run.modulesOwned[0] * boostedYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, true);

    const { result } = advanceTicks(run, effects, run.lastTickAtMs + TICK_MS);

    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
  });

  it("never advances lastTickAtMs to `nowMs` directly — only by whole Ticks", () => {
    const run = TIER1_ONLY_RUN();
    const nowMs = run.lastTickAtMs + 2_500; // 2.5 Ticks
    const { run: result } = advanceTicks(run, [], nowMs);
    expect(result.lastTickAtMs).toBe(run.lastTickAtMs + 2_000);
    expect(result.lastTickAtMs).not.toBe(nowMs);
  });

  it("advances every owned, armed Tier's cycle simultaneously, not just the Docked one (ADR 0002)", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned = [10, 5, 3, 0, 0, 0]; // Tiers 1-3 all owned
    run.cycleProgressTicks = [0, 1, 2, 0, 0, 0];
    run.armedTiers = [true, true, true, false, false, false];
    run.dockedTierNumber = 2; // Tier 2 gets the Docked bonus; Tiers 1 and 3 still produce, unboosted

    // 1 elapsed Tick: Tier1 (length 1, progress 0->1) and Tier2 (length 2,
    // progress 1->2) both complete; Tier3 (length 4, progress 2->3) doesn't yet.
    const { run: result, result: tickResult } = advanceTicks(run, [], run.lastTickAtMs + TICK_MS);

    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const tier1Payout = run.modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, false);
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const tier2Payout = run.modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2, true);

    expect(tickResult.creditsEarned).toBeCloseTo(tier1Payout + tier2Payout, 10);
    expect(result.cycleProgressTicks[0]).toBe(0);
    expect(result.cycleProgressTicks[1]).toBe(0);
    expect(result.cycleProgressTicks[2]).toBe(3); // Tier 3 not yet complete — progress carried forward
    expect(result.armedTiers).toEqual([false, false, true, false, false, false]);
  });

  it("does not re-pay a cycle that was already covered by offline progress (regression)", () => {
    // Reproduces the double-payout bug: a Tier mid-cycle when the player goes
    // offline must not have that same partial cycle completed again on the next
    // live Tick after they return.
    const run = TIER2_ONLY_RUN();
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const midCycle = advanceTicks(run, [], run.lastTickAtMs + TICK_MS); // cycleProgressTicks[1] = 1
    expect(midCycle.run.cycleProgressTicks[1]).toBe(1);

    // 1 more Tick passes while "offline" — exactly completes the in-flight cycle
    // (1 of 2 Ticks already in, + 1 more = the full 2-Tick cycle, 0 remainder).
    const offline = applyOfflineProgress(midCycle.run, [], midCycle.run.lastTickAtMs + TICK_MS);
    const expectedOfflinePayout = run.modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2, true);
    expect(offline.result.creditsEarned).toBeCloseTo(expectedOfflinePayout, 10);

    // One more live Tick immediately after: nothing new has accumulated, so this
    // must earn 0, not another full cycle's payout.
    const nextLiveTick = advanceTicks(offline.run, [], offline.run.lastTickAtMs + TICK_MS);
    expect(nextLiveTick.result.creditsEarned).toBe(0);
  });

  it("a brand-new Tier purchase (owned 0->1) starts unarmed and earns nothing live, even across many Ticks (F1b/F2b)", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned = [1, 0, 0, 0, 0, 0]; // just bought, default armedTiers is all-false
    expect(run.armedTiers[0]).toBe(false);

    const { run: result, result: tickResult } = advanceTicks(run, [], run.lastTickAtMs + 10 * TICK_MS);

    expect(tickResult.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks[0]).toBe(0);
  });

  it("clicking to arm a Tier makes it start producing on the next Tick", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned = [10, 0, 0, 0, 0, 0];
    run.armedTiers = [true, false, false, false, false, false]; // arming happens via store.ts's armTier action
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const expectedPayout = run.modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, true);

    const { result } = advanceTicks(run, [], run.lastTickAtMs + TICK_MS);

    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
  });
});
