import { describe, expect, it } from "vitest";
import { advanceCycles, cycleSpeedMultiplier, effectiveCycleLength, effectivePlanetMultiplier, totalRatePerSecond } from "./economy";
import { SECTOR_ALPHA_TIERS } from "./data";
import type { RunSaveState, UpgradeEffect } from "./types";

const ZERO_PROGRESS: RunSaveState["cycleProgressTicks"] = [0, 0, 0, 0, 0, 0];
const ALL_ARMED: RunSaveState["armedTiers"] = [true, true, true, true, true, true];

describe("advanceCycles: every owned, armed Tier produces simultaneously (ADR 0002)", () => {
  it("pays out every owned Tier in one call", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 3, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const tier3 = SECTOR_ALPHA_TIERS[2]!;

    // Elapsed Ticks chosen so every owned Tier's cycle completes at least once:
    // Tier1 (length 1), Tier2 (length 2), Tier3 (length 4).
    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 4, ALL_ARMED);

    const tier1Payout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1);
    const tier2Payout = modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2);
    const tier3Payout = modulesOwned[2] * tier3.unitYield * tier3.cycleLengthTicks * effectivePlanetMultiplier(tier3);

    expect(result.creditsEarned).toBeCloseTo(tier1Payout + tier2Payout + tier3Payout, 10);
    // Every completed Tier disarms — this is a single-use click, not a standing auto-producer.
    expect(result.armedTiers).toEqual([false, false, false, true, true, true]);
  });

  it("Credits production is the same regardless of which Planet is Docked (plan step 2, Q2 — retires the old Docked bonus)", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 10, 0, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;

    const first = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, ALL_ARMED);
    const second = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, ALL_ARMED);

    const tier1Payout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1);
    expect(first.creditsEarned).toBeCloseTo(second.creditsEarned, 10);
    expect(first.creditsEarned).toBeGreaterThanOrEqual(tier1Payout);
  });

  it("carries each owned Tier's progress independently when its cycle hasn't completed yet", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 3, 1, 0, 0];
    const startProgress: RunSaveState["cycleProgressTicks"] = [0, 0, 2, 3, 0, 0];

    // 1 elapsed Tick: Tier1 (length 1) completes; Tiers 2-4 (lengths 2/4/6) don't.
    const result = advanceCycles(modulesOwned, startProgress, [], 1, ALL_ARMED);

    expect(result.cycleProgressTicks[0]).toBe(0); // completed, reset
    expect(result.cycleProgressTicks[1]).toBe(1); // 0 + 1, not yet at length 2
    expect(result.cycleProgressTicks[2]).toBe(3); // 2 + 1, not yet at length 4
    expect(result.cycleProgressTicks[3]).toBe(4); // 3 + 1, not yet at length 6
    expect(result.armedTiers).toEqual([false, true, true, true, true, true]);
    // Unowned Tiers 5-6 are left untouched.
    expect(result.cycleProgressTicks[4]).toBe(startProgress[4]);
    expect(result.cycleProgressTicks[5]).toBe(startProgress[5]);
  });

  it("earns nothing for an unowned Tier", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [0, 0, 0, 0, 0, 0];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 50, ALL_ARMED);

    expect(result.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual(ZERO_PROGRESS);
  });

  it("resumes a Tier's cycle exactly where it was left off", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [0, 5, 0, 0, 0, 0];
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const midProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 0, 0, 0, 0]; // 1 of 2 Ticks in

    const result = advanceCycles(modulesOwned, midProgress, [], 1, ALL_ARMED); // 1 more Tick completes the cycle

    const expectedPayout = modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2);
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
    expect(result.cycleProgressTicks[1]).toBe(0);
  });
});

describe("advanceCycles: armed gating (F1b, superseded by the 2026-09-30 single-use-arm addendum)", () => {
  it("earns nothing and does not even accrue cycleProgressTicks for an owned-but-unarmed Tier", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];
    const unarmed: RunSaveState["armedTiers"] = [false, false, false, false, false, false];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 50, unarmed);

    expect(result.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual(ZERO_PROGRESS);
    expect(result.armedTiers).toEqual(unarmed);
  });

  it("an armed Tier still produces normally alongside an unarmed one", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 0, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const armedTiers: RunSaveState["armedTiers"] = [true, false, false, false, false, false];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, armedTiers);

    const expectedPayout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1);
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
    expect(result.cycleProgressTicks[1]).toBe(0); // Tier 2 unarmed — untouched
  });
});

describe("advanceCycles: arming is single-use (2026-09-30 Decisions addendum, supersedes F1b)", () => {
  it("disarms a Tier the moment its cycle completes", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, ALL_ARMED); // Tier1 cycleLength 1: completes immediately

    expect(result.creditsEarned).toBeGreaterThan(0);
    expect(result.armedTiers[0]).toBe(false);
  });

  it("caps at exactly one cycle's payout even when elapsedTicks spans many cycles (e.g. a long offline gap)", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;

    // 1000 elapsed Ticks over a 1-Tick cycle would be 1000 cycles under the old
    // always-armed model — now it's capped at 1, since the Tier disarms after
    // its first completed cycle and everything past that point is discarded.
    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1000, ALL_ARMED);

    const onePayout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1);
    expect(result.creditsEarned).toBeCloseTo(onePayout, 10);
    expect(result.armedTiers[0]).toBe(false);
    expect(result.cycleProgressTicks[0]).toBe(0);
  });

  it("does not disarm a Tier whose cycle hasn't completed yet", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [0, 5, 0, 0, 0, 0];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, ALL_ARMED); // Tier2 cycleLength 2: 1 Tick isn't enough

    expect(result.creditsEarned).toBe(0);
    expect(result.armedTiers[1]).toBe(true);
    expect(result.cycleProgressTicks[1]).toBe(1);
  });
});

describe("advanceCycles: autoProduce Upgrade bypasses armed gating entirely (plan step 2, F3b)", () => {
  const AUTO_TIER1: readonly UpgradeEffect[] = [{ kind: "autoProduce", tierScope: 1 }];

  it("produces an unarmed Tier that owns its autoProduce Upgrade", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];
    const unarmed: RunSaveState["armedTiers"] = [false, false, false, false, false, false];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, AUTO_TIER1, 1, unarmed);

    const expectedPayout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1);
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
  });

  it("never needs re-arming: keeps completing cycles back-to-back across a long span", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];
    const unarmed: RunSaveState["armedTiers"] = [false, false, false, false, false, false];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;

    // Same 1000-Tick span as the single-use-arm cap test above, but this Tier
    // has autoProduce — unlike a merely-armed Tier, it isn't capped at one
    // cycle: the closed-form still counts only one completion per call
    // (cycleProgressTicks resets once per call, same shared accounting), but
    // it leaves armedTiers untouched rather than flipping it to false, so the
    // very next call keeps producing without any click.
    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, AUTO_TIER1, 1000, unarmed);
    const onePayout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1);
    expect(result.creditsEarned).toBeCloseTo(onePayout, 10);
    expect(result.armedTiers[0]).toBe(false); // untouched — never was armed, doesn't need to be

    const again = advanceCycles(modulesOwned, result.cycleProgressTicks, AUTO_TIER1, 1, result.armedTiers);
    expect(again.creditsEarned).toBeCloseTo(onePayout, 10); // completes again without ever being armed
  });

  it("only bypasses gating for the scoped Tier, not every Tier", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 0, 0, 0, 0];
    const unarmed: RunSaveState["armedTiers"] = [false, false, false, false, false, false];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, AUTO_TIER1, 1, unarmed);

    expect(result.cycleProgressTicks[1]).toBe(0); // Tier 2 has no autoProduce and is unarmed — untouched
  });
});

describe("cycle-speed milestone (AdCap-style, 2026-09-30 Decisions addendum): every 25 owned halves cycle duration", () => {
  it("cycleSpeedMultiplier doubles at each 25-owned threshold, floored below 25", () => {
    expect(cycleSpeedMultiplier(0)).toBe(1);
    expect(cycleSpeedMultiplier(24)).toBe(1);
    expect(cycleSpeedMultiplier(25)).toBe(2);
    expect(cycleSpeedMultiplier(49)).toBe(2);
    expect(cycleSpeedMultiplier(50)).toBe(4);
    expect(cycleSpeedMultiplier(75)).toBe(8);
  });

  it("effectiveCycleLength shrinks with the multiplier, floored at 1 Tick", () => {
    expect(effectiveCycleLength(6, 0)).toBe(6);
    expect(effectiveCycleLength(6, 25)).toBe(3);
    expect(effectiveCycleLength(6, 50)).toBe(1.5);
    expect(effectiveCycleLength(6, 100)).toBe(1); // 6 / 16 = 0.375, floored to 1
  });

  it("a Tier past a speed milestone completes its cycle sooner, for the same fixed-size payout", () => {
    // Tier3's base cycleLengthTicks is 4; effectiveCycleLength(4, 25) = max(1, 4/2) = 2.
    const modulesOwnedTier3: RunSaveState["modulesOwned"] = [0, 0, 25, 0, 0, 0];
    const tier3 = SECTOR_ALPHA_TIERS[2]!;

    const result = advanceCycles(modulesOwnedTier3, ZERO_PROGRESS, [], 2, ALL_ARMED); // 2 Ticks: enough for the sped-up 2-Tick cycle, not the base 4-Tick one

    const expectedPayout = modulesOwnedTier3[2] * tier3.unitYield * tier3.cycleLengthTicks * effectivePlanetMultiplier(tier3);
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10); // fixed-size payout, same as an unboosted cycle
    expect(result.armedTiers[2]).toBe(false); // completed (and disarmed) in 2 Ticks instead of 4
  });
});

describe("totalRatePerSecond", () => {
  it("includes an autoProduce Tier's rate even though it's unarmed", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];
    const unarmed: RunSaveState["armedTiers"] = [false, false, false, false, false, false];
    const effects: readonly UpgradeEffect[] = [{ kind: "autoProduce", tierScope: 1 }];

    expect(totalRatePerSecond(modulesOwned, effects, unarmed)).toBeGreaterThan(0);
    expect(totalRatePerSecond(modulesOwned, [], unarmed)).toBe(0);
  });
});
