import { describe, expect, it } from "vitest";
import { computeOfflineProgress, OFFLINE_PROGRESS_CAP_MS, TICK_MS } from "./offlineProgress";
import { advanceCycles, collectActiveEffects, effectivePlanetMultiplier, effectiveUnitYield } from "./economy";
import { SECTOR_ALPHA_TIERS } from "./data";
import type { RunSaveState, UpgradeEffect } from "./types";

const ZERO_PROGRESS: RunSaveState["cycleProgressTicks"] = [0, 0, 0, 0, 0, 0];
const ALL_ARMED: RunSaveState["armedTiers"] = [true, true, true, true, true, true];

/**
 * Naive Tick-by-Tick replay, existing only in this test file — production code
 * never ships this (spec §6 locks the closed-form calc precisely to avoid it).
 * Its only job is to prove the closed-form shortcut is mathematically equivalent:
 * testing the closed-form in isolation can't catch a derivation bug, only a
 * replay comparison can (ticket 09). Cycle-aware: replays advanceCycles one Tick
 * at a time, same as the live engine would, so it also catches a cycle-accounting
 * drift between offline and live Ticks, not just a total-Credits drift.
 */
function naiveReplay(
  modulesOwned: RunSaveState["modulesOwned"],
  cycleProgressTicks: RunSaveState["cycleProgressTicks"],
  activeEffects: readonly UpgradeEffect[],
  elapsedMs: number,
  dockedTierNumber: number,
): { creditsEarned: number; cycleProgressTicks: RunSaveState["cycleProgressTicks"] } {
  const cappedElapsedMs = Math.max(0, Math.min(elapsedMs, OFFLINE_PROGRESS_CAP_MS));
  const ticks = Math.floor(cappedElapsedMs / TICK_MS);
  let credits = 0;
  let progress = cycleProgressTicks;
  for (let t = 0; t < ticks; t++) {
    const step = advanceCycles(modulesOwned, progress, activeEffects, 1, dockedTierNumber, ALL_ARMED);
    credits += step.creditsEarned;
    progress = step.cycleProgressTicks;
  }
  return { creditsEarned: credits, cycleProgressTicks: progress };
}

const OWNED: RunSaveState["modulesOwned"] = [12, 6, 3, 1, 0, 0];
const EFFECTS = collectActiveEffects(["tier1-yield"], ["meta-yield-all"]);
const DOCKED_TIER2 = 2; // matches OWNED[1] and cycleLengthTicks 2 — keeps the mid-cycle case meaningful

describe("offline progress: closed-form vs. naive Tick-by-Tick replay", () => {
  it.each([
    ["~1 hour", 60 * 60 * 1_000],
    ["exactly at the 8h cap", OFFLINE_PROGRESS_CAP_MS],
    ["past the cap (24h)", 24 * 60 * 60 * 1_000],
    ["a sub-Tick duration (500ms)", 500],
    ["zero elapsed time", 0],
  ])("matches the replay for %s", (_label, elapsedMs) => {
    const closedForm = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, elapsedMs, DOCKED_TIER2, ALL_ARMED);
    const replayed = naiveReplay(OWNED, ZERO_PROGRESS, EFFECTS, elapsedMs, DOCKED_TIER2);

    // Precision 4 (not the default 2): tight enough to catch a derivation bug,
    // loose enough to absorb float drift from summing ~28,800 ticks individually
    // in the replay (the closed-form multiplies once and doesn't accumulate it).
    expect(closedForm.creditsEarned).toBeCloseTo(replayed.creditsEarned, 4);
    expect(closedForm.cycleProgressTicks).toEqual(replayed.cycleProgressTicks);
  });

  it("matches the replay starting from mid-cycle progress, not just zero", () => {
    // Regression case for the double-payout bug: a Tier already partway through
    // its cycle when the offline span starts must not have that progress paid
    // out twice (once implicitly here, once again on the next live Tick).
    const midProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 2, 0, 0, 0];
    const elapsedMs = 37 * TICK_MS;

    const closedForm = computeOfflineProgress(OWNED, midProgress, EFFECTS, elapsedMs, DOCKED_TIER2, ALL_ARMED);
    const replayed = naiveReplay(OWNED, midProgress, EFFECTS, elapsedMs, DOCKED_TIER2);

    expect(closedForm.creditsEarned).toBeCloseTo(replayed.creditsEarned, 4);
    expect(closedForm.cycleProgressTicks).toEqual(replayed.cycleProgressTicks);
  });

  it("caps elapsed Ticks at the 8h boundary, not beyond", () => {
    const atCap = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, OFFLINE_PROGRESS_CAP_MS, DOCKED_TIER2, ALL_ARMED);
    const pastCap = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, OFFLINE_PROGRESS_CAP_MS + 60 * 60 * 1_000, DOCKED_TIER2, ALL_ARMED);

    expect(pastCap.creditsEarned).toBe(atCap.creditsEarned);
    expect(pastCap.elapsedTicks).toBe(atCap.elapsedTicks);
  });

  it("advances every owned Tier while offline, not just the Docked one (ADR 0002)", () => {
    // OWNED has units on Tiers 1-4, Docked at Tier 2: a returning player must earn
    // Credits from every owned Tier, with only Tier 2 carrying the Docked bonus.
    const midProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 2, 3, 0, 0];
    const elapsedMs = 3 * TICK_MS;

    const { cycleProgressTicks, creditsEarned } = computeOfflineProgress(OWNED, midProgress, EFFECTS, elapsedMs, DOCKED_TIER2, ALL_ARMED);

    // Tier 1 (cycleLength 1): 0 + 3 Ticks = 3 whole cycles, unboosted.
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const tier1Payout = OWNED[0] * effectiveUnitYield(1, tier1.unitYield, EFFECTS) * tier1.cycleLengthTicks * 3 * effectivePlanetMultiplier(tier1, false);
    // Tier 2 (Docked, cycleLength 2): 1 + 3 Ticks = 4, exactly 2 whole cycles, boosted.
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const tier2Payout = OWNED[1] * effectiveUnitYield(2, tier2.unitYield, EFFECTS) * tier2.cycleLengthTicks * 2 * effectivePlanetMultiplier(tier2, true);
    // Tier 3 (cycleLength 4): 2 + 3 Ticks = 5, 1 whole cycle, unboosted.
    const tier3 = SECTOR_ALPHA_TIERS[2]!;
    const tier3Payout = OWNED[2] * effectiveUnitYield(3, tier3.unitYield, EFFECTS) * tier3.cycleLengthTicks * 1 * effectivePlanetMultiplier(tier3, false);
    // Tier 4 (cycleLength 6): 3 + 3 Ticks = 6, exactly 1 whole cycle, unboosted.
    const tier4 = SECTOR_ALPHA_TIERS[3]!;
    const tier4Payout = OWNED[3] * effectiveUnitYield(4, tier4.unitYield, EFFECTS) * tier4.cycleLengthTicks * 1 * effectivePlanetMultiplier(tier4, false);

    expect(creditsEarned).toBeCloseTo(tier1Payout + tier2Payout + tier3Payout + tier4Payout, 10);
    expect(cycleProgressTicks[1]).not.toBe(midProgress[1]); // Tier 2 (Docked): advanced
    expect(cycleProgressTicks[2]).not.toBe(midProgress[2]); // Tier 3: advanced too, not frozen
    expect(cycleProgressTicks[3]).not.toBe(midProgress[3]); // Tier 4: advanced too, not frozen
  });
});

describe("offline progress: an unarmed Tier earns nothing offline (F2b)", () => {
  it("skips an owned-but-unarmed Tier entirely across an offline span", () => {
    const unarmed: RunSaveState["armedTiers"] = [false, false, false, false, false, false];
    const result = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, 60 * 60 * 1_000, DOCKED_TIER2, unarmed);

    expect(result.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual(ZERO_PROGRESS);
  });
});
