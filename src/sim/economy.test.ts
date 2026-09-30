import { describe, expect, it } from "vitest";
import { advanceCycles, cycleSpeedMultiplier, DOCKED_PRODUCTION_BONUS, effectiveCycleLength, effectivePlanetMultiplier } from "./economy";
import { SECTOR_ALPHA_TIERS } from "./data";
import type { RunSaveState } from "./types";

const ZERO_PROGRESS: RunSaveState["cycleProgressTicks"] = [0, 0, 0, 0, 0, 0];
const ALL_ARMED: RunSaveState["armedTiers"] = [true, true, true, true, true, true];

describe("advanceCycles: every owned, armed Tier produces simultaneously (ADR 0002)", () => {
  it("pays out every owned Tier in one call, not just the Docked one", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 3, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const tier3 = SECTOR_ALPHA_TIERS[2]!;

    // Elapsed Ticks chosen so every owned Tier's cycle completes at least once:
    // Tier1 (length 1), Tier2 (length 2, Docked), Tier3 (length 4).
    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 4, 2, ALL_ARMED);

    const tier1Payout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, false);
    const tier2Payout = modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2, true);
    const tier3Payout = modulesOwned[2] * tier3.unitYield * tier3.cycleLengthTicks * effectivePlanetMultiplier(tier3, false);

    expect(result.creditsEarned).toBeCloseTo(tier1Payout + tier2Payout + tier3Payout, 10);
    // Every completed Tier disarms — this is a single-use click, not a standing auto-producer.
    expect(result.armedTiers).toEqual([false, false, false, true, true, true]);
  });

  it("applies DOCKED_PRODUCTION_BONUS only to the Docked Tier's payout", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 10, 0, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;

    const docked = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, 1, ALL_ARMED); // Docked at Tier 1
    const undocked = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, 2, ALL_ARMED); // Docked elsewhere — Tier 1 unboosted

    const tier1BasePayout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, false);
    expect(undocked.creditsEarned).toBeGreaterThan(0);
    expect(docked.creditsEarned).toBeCloseTo(undocked.creditsEarned + tier1BasePayout * (DOCKED_PRODUCTION_BONUS - 1), 10);
  });

  it("carries each owned Tier's progress independently when its cycle hasn't completed yet", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 3, 1, 0, 0];
    const startProgress: RunSaveState["cycleProgressTicks"] = [0, 0, 2, 3, 0, 0];

    // 1 elapsed Tick: Tier1 (length 1) completes; Tiers 2-4 (lengths 2/4/6) don't.
    const result = advanceCycles(modulesOwned, startProgress, [], 1, 2, ALL_ARMED);

    expect(result.cycleProgressTicks[0]).toBe(0); // completed, reset
    expect(result.cycleProgressTicks[1]).toBe(1); // 0 + 1, not yet at length 2
    expect(result.cycleProgressTicks[2]).toBe(3); // 2 + 1, not yet at length 4
    expect(result.cycleProgressTicks[3]).toBe(4); // 3 + 1, not yet at length 6
    expect(result.armedTiers).toEqual([false, true, true, true, true, true]);
    // Unowned Tiers 5-6 are left untouched.
    expect(result.cycleProgressTicks[4]).toBe(startProgress[4]);
    expect(result.cycleProgressTicks[5]).toBe(startProgress[5]);
  });

  it("earns nothing for an unowned Tier, regardless of whether it's Docked", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [0, 0, 0, 0, 0, 0];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 50, 2, ALL_ARMED);

    expect(result.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual(ZERO_PROGRESS);
  });

  it("resumes a Tier's cycle exactly where it was left off after redocking elsewhere and back", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [0, 5, 0, 0, 0, 0];
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const midProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 0, 0, 0, 0]; // 1 of 2 Ticks in, from before redocking away

    const result = advanceCycles(modulesOwned, midProgress, [], 1, 2, ALL_ARMED); // 1 more Tick completes the cycle, Docked at Tier 2 again

    const expectedPayout = modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2, true);
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
    expect(result.cycleProgressTicks[1]).toBe(0);
  });
});

describe("advanceCycles: armed gating (F1b, superseded by the 2026-09-30 single-use-arm addendum)", () => {
  it("earns nothing and does not even accrue cycleProgressTicks for an owned-but-unarmed Tier", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];
    const unarmed: RunSaveState["armedTiers"] = [false, false, false, false, false, false];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 50, 1, unarmed);

    expect(result.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual(ZERO_PROGRESS);
    expect(result.armedTiers).toEqual(unarmed);
  });

  it("an armed Tier still produces normally alongside an unarmed one", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 0, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const armedTiers: RunSaveState["armedTiers"] = [true, false, false, false, false, false];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, 1, armedTiers);

    const expectedPayout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, true);
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
    expect(result.cycleProgressTicks[1]).toBe(0); // Tier 2 unarmed — untouched
  });
});

describe("advanceCycles: arming is single-use (2026-09-30 Decisions addendum, supersedes F1b)", () => {
  it("disarms a Tier the moment its cycle completes", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, 1, ALL_ARMED); // Tier1 cycleLength 1: completes immediately

    expect(result.creditsEarned).toBeGreaterThan(0);
    expect(result.armedTiers[0]).toBe(false);
  });

  it("caps at exactly one cycle's payout even when elapsedTicks spans many cycles (e.g. a long offline gap)", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;

    // 1000 elapsed Ticks over a 1-Tick cycle would be 1000 cycles under the old
    // always-armed model — now it's capped at 1, since the Tier disarms after
    // its first completed cycle and everything past that point is discarded.
    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1000, 1, ALL_ARMED);

    const onePayout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, true);
    expect(result.creditsEarned).toBeCloseTo(onePayout, 10);
    expect(result.armedTiers[0]).toBe(false);
    expect(result.cycleProgressTicks[0]).toBe(0);
  });

  it("does not disarm a Tier whose cycle hasn't completed yet", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [0, 5, 0, 0, 0, 0];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, 2, ALL_ARMED); // Tier2 cycleLength 2: 1 Tick isn't enough

    expect(result.creditsEarned).toBe(0);
    expect(result.armedTiers[1]).toBe(true);
    expect(result.cycleProgressTicks[1]).toBe(1);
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

    const result = advanceCycles(modulesOwnedTier3, ZERO_PROGRESS, [], 2, 1, ALL_ARMED); // 2 Ticks: enough for the sped-up 2-Tick cycle, not the base 4-Tick one

    const expectedPayout = modulesOwnedTier3[2] * tier3.unitYield * tier3.cycleLengthTicks * effectivePlanetMultiplier(tier3, false);
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10); // fixed-size payout, same as an unboosted cycle
    expect(result.armedTiers[2]).toBe(false); // completed (and disarmed) in 2 Ticks instead of 4
  });
});
