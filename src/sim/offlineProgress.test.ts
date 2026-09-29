import { describe, expect, it } from "vitest";
import { computeOfflineProgress, creditsPerTick, OFFLINE_PROGRESS_CAP_MS, TICK_MS } from "./offlineProgress";
import { collectActiveEffects } from "./economy";
import type { RunSaveState, UpgradeEffect } from "./types";

/**
 * Naive Tick-by-Tick replay, existing only in this test file — production code
 * never ships this (spec §6 locks the closed-form calc precisely to avoid it).
 * Its only job is to prove the closed-form shortcut is mathematically equivalent:
 * testing the closed-form in isolation can't catch a derivation bug, only a
 * replay comparison can (ticket 09).
 */
function naiveReplay(generatorsOwned: RunSaveState["generatorsOwned"], activeEffects: readonly UpgradeEffect[], elapsedMs: number): number {
  const cappedElapsedMs = Math.max(0, Math.min(elapsedMs, OFFLINE_PROGRESS_CAP_MS));
  const ticks = Math.floor(cappedElapsedMs / TICK_MS);
  const perTick = creditsPerTick(generatorsOwned, activeEffects);
  let credits = 0;
  for (let t = 0; t < ticks; t++) {
    credits += perTick;
  }
  return credits;
}

const OWNED: RunSaveState["generatorsOwned"] = [12, 6, 3, 1, 0, 0];
const EFFECTS = collectActiveEffects(["tier1-yield"], ["meta-yield-all"]);

describe("offline progress: closed-form vs. naive Tick-by-Tick replay", () => {
  it.each([
    ["~1 hour", 60 * 60 * 1_000],
    ["exactly at the 8h cap", OFFLINE_PROGRESS_CAP_MS],
    ["past the cap (24h)", 24 * 60 * 60 * 1_000],
    ["a sub-Tick duration (500ms)", 500],
    ["zero elapsed time", 0],
  ])("matches the replay for %s", (_label, elapsedMs) => {
    const closedForm = computeOfflineProgress(OWNED, EFFECTS, elapsedMs);
    const replayed = naiveReplay(OWNED, EFFECTS, elapsedMs);

    // Precision 4 (not the default 2): tight enough to catch a derivation bug,
    // loose enough to absorb float drift from summing ~28,800 ticks individually
    // in the replay (the closed-form multiplies once and doesn't accumulate it).
    expect(closedForm.creditsEarned).toBeCloseTo(replayed, 4);
  });

  it("caps elapsed Ticks at the 8h boundary, not beyond", () => {
    const atCap = computeOfflineProgress(OWNED, EFFECTS, OFFLINE_PROGRESS_CAP_MS);
    const pastCap = computeOfflineProgress(OWNED, EFFECTS, OFFLINE_PROGRESS_CAP_MS + 60 * 60 * 1_000);

    expect(pastCap.creditsEarned).toBe(atCap.creditsEarned);
    expect(pastCap.elapsedTicks).toBe(atCap.elapsedTicks);
  });
});
