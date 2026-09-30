import { describe, expect, it } from "vitest";
import { computeOfflineProgress, OFFLINE_PROGRESS_CAP_MS, TICK_MS } from "./offlineProgress";
import { advanceCycles, collectActiveEffects } from "./economy";
import type { RunSaveState, UpgradeEffect } from "./types";

const ZERO_PROGRESS: RunSaveState["cycleProgressTicks"] = [0, 0, 0, 0, 0, 0];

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
    const step = advanceCycles(modulesOwned, progress, activeEffects, 1, dockedTierNumber);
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
    const closedForm = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, elapsedMs, DOCKED_TIER2);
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

    const closedForm = computeOfflineProgress(OWNED, midProgress, EFFECTS, elapsedMs, DOCKED_TIER2);
    const replayed = naiveReplay(OWNED, midProgress, EFFECTS, elapsedMs, DOCKED_TIER2);

    expect(closedForm.creditsEarned).toBeCloseTo(replayed.creditsEarned, 4);
    expect(closedForm.cycleProgressTicks).toEqual(replayed.cycleProgressTicks);
  });

  it("caps elapsed Ticks at the 8h boundary, not beyond", () => {
    const atCap = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, OFFLINE_PROGRESS_CAP_MS, DOCKED_TIER2);
    const pastCap = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, OFFLINE_PROGRESS_CAP_MS + 60 * 60 * 1_000, DOCKED_TIER2);

    expect(pastCap.creditsEarned).toBe(atCap.creditsEarned);
    expect(pastCap.elapsedTicks).toBe(atCap.elapsedTicks);
  });

  it("only earns Credits for the Docked Tier — other owned Tiers stay frozen (spec §3)", () => {
    // OWNED has units on Tiers 1-4, but the Mothership is Docked at Tier 2: a
    // returning player must only see Tier 2's cycle progress move, and only
    // Tier 2's yield contribute Credits, even though Tiers 1/3/4 also have units.
    const midProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 2, 3, 0, 0];
    const elapsedMs = 3 * TICK_MS;

    const { cycleProgressTicks } = computeOfflineProgress(OWNED, midProgress, EFFECTS, elapsedMs, DOCKED_TIER2);

    expect(cycleProgressTicks[0]).toBe(midProgress[0]); // Tier 1: frozen, not reset
    expect(cycleProgressTicks[2]).toBe(midProgress[2]); // Tier 3: frozen, not reset
    expect(cycleProgressTicks[3]).toBe(midProgress[3]); // Tier 4: frozen, not reset
    expect(cycleProgressTicks[1]).not.toBe(midProgress[1]); // Tier 2 (Docked): advanced
  });
});
