import { describe, expect, it } from "vitest";
import { computeOfflineProgress, OFFLINE_PROGRESS_CAP_MS, TICK_MS } from "./offlineProgress";
import { advanceCycles, collectActiveEffects, effectivePlanetMultiplier, effectiveUnitYield } from "./economy";
import { SECTOR_ALPHA_TIERS } from "./data";
import type { RunSaveState, UpgradeEffect } from "./types";

const ZERO_PROGRESS: RunSaveState["cycleProgressTicks"] = [0, 0, 0, 0, 0, 0];
const ALL_ARMED: RunSaveState["armedTiers"] = [true, true, true, true, true, true];
const ZERO_RESOURCES: RunSaveState["planetResourcesOwned"] = [0, 0, 0, 0, 0, 0];

/**
 * Naive Tick-by-Tick replay, existing only in this test file — production code
 * never ships this (spec §6 locks the closed-form calc precisely to avoid it).
 * Its only job is to prove the closed-form shortcut is mathematically equivalent:
 * testing the closed-form in isolation can't catch a derivation bug, only a
 * replay comparison can (ticket 09). Cycle-aware: replays advanceCycles one Tick
 * at a time, same as the live engine would, so it also catches a cycle-accounting
 * drift between offline and live Ticks, not just a total-Credits drift. Threads
 * armedTiers forward tick-by-tick too, so the single-use-arm disarm (2026-09-30
 * Decisions addendum) plays out identically to how the closed form applies it in
 * one shot — a Tier that completes on tick k of the replay goes unarmed for
 * ticks k+1..N, same as the closed form capping at one cycle for the whole span.
 */
function naiveReplay(
  modulesOwned: RunSaveState["modulesOwned"],
  cycleProgressTicks: RunSaveState["cycleProgressTicks"],
  activeEffects: readonly UpgradeEffect[],
  elapsedMs: number,
  armedTiers: RunSaveState["armedTiers"],
): { creditsEarned: number; cycleProgressTicks: RunSaveState["cycleProgressTicks"]; armedTiers: RunSaveState["armedTiers"] } {
  const cappedElapsedMs = Math.max(0, Math.min(elapsedMs, OFFLINE_PROGRESS_CAP_MS));
  const ticks = Math.floor(cappedElapsedMs / TICK_MS);
  let credits = 0;
  let progress = cycleProgressTicks;
  let armed = armedTiers;
  for (let t = 0; t < ticks; t++) {
    const step = advanceCycles(modulesOwned, progress, activeEffects, 1, armed);
    credits += step.creditsEarned;
    progress = step.cycleProgressTicks;
    armed = step.armedTiers;
  }
  return { creditsEarned: credits, cycleProgressTicks: progress, armedTiers: armed };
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
    const closedForm = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, elapsedMs, DOCKED_TIER2, ALL_ARMED, ZERO_RESOURCES);
    const replayed = naiveReplay(OWNED, ZERO_PROGRESS, EFFECTS, elapsedMs, ALL_ARMED);

    // Every owned Tier's cycle is short enough (max length 6) to complete well
    // within any of these spans and then disarm — so both the closed form and
    // the replay should agree exactly, not just approximately.
    expect(closedForm.creditsEarned).toBeCloseTo(replayed.creditsEarned, 10);
    expect(closedForm.cycleProgressTicks).toEqual(replayed.cycleProgressTicks);
    expect(closedForm.armedTiers).toEqual(replayed.armedTiers);
  });

  it("matches the replay starting from mid-cycle progress, not just zero", () => {
    // Regression case for the double-payout bug: a Tier already partway through
    // its cycle when the offline span starts must not have that progress paid
    // out twice (once implicitly here, once again on the next live Tick).
    const midProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 2, 0, 0, 0];
    const elapsedMs = 37 * TICK_MS;

    const closedForm = computeOfflineProgress(OWNED, midProgress, EFFECTS, elapsedMs, DOCKED_TIER2, ALL_ARMED, ZERO_RESOURCES);
    const replayed = naiveReplay(OWNED, midProgress, EFFECTS, elapsedMs, ALL_ARMED);

    expect(closedForm.creditsEarned).toBeCloseTo(replayed.creditsEarned, 10);
    expect(closedForm.cycleProgressTicks).toEqual(replayed.cycleProgressTicks);
    expect(closedForm.armedTiers).toEqual(replayed.armedTiers);
  });

  it("caps elapsed Ticks at the 8h boundary, not beyond", () => {
    const atCap = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, OFFLINE_PROGRESS_CAP_MS, DOCKED_TIER2, ALL_ARMED, ZERO_RESOURCES);
    const pastCap = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, OFFLINE_PROGRESS_CAP_MS + 60 * 60 * 1_000, DOCKED_TIER2, ALL_ARMED, ZERO_RESOURCES);

    expect(pastCap.creditsEarned).toBe(atCap.creditsEarned);
    expect(pastCap.elapsedTicks).toBe(atCap.elapsedTicks);
  });

  it("advances every owned, armed Tier while offline, not just the Docked one (ADR 0002), each capped at one cycle", () => {
    // OWNED has units on Tiers 1-4: a returning player must earn Credits from
    // every owned Tier that completes — Docking position no longer boosts any
    // of them (plan step 2, Q2). Each Tier can complete at most once per
    // offline span before disarming (2026-09-30 Decisions addendum, supersedes F1b).
    const midProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 2, 3, 0, 0];
    const elapsedMs = 3 * TICK_MS;

    const { cycleProgressTicks, armedTiers, creditsEarned } = computeOfflineProgress(OWNED, midProgress, EFFECTS, elapsedMs, DOCKED_TIER2, ALL_ARMED, ZERO_RESOURCES);

    // Tier 1 (cycleLength 1): 0 + 3 Ticks >= 1 — completes (single payout), disarms.
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const tier1Payout = OWNED[0] * effectiveUnitYield(1, tier1.unitYield, EFFECTS) * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1);
    // Tier 2 (cycleLength 2): 1 + 3 Ticks >= 2 — completes, disarms.
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const tier2Payout = OWNED[1] * effectiveUnitYield(2, tier2.unitYield, EFFECTS) * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2);
    // Tier 3 (cycleLength 4): 2 + 3 Ticks = 5 >= 4 — completes, disarms.
    const tier3 = SECTOR_ALPHA_TIERS[2]!;
    const tier3Payout = OWNED[2] * effectiveUnitYield(3, tier3.unitYield, EFFECTS) * tier3.cycleLengthTicks * effectivePlanetMultiplier(tier3);
    // Tier 4 (cycleLength 6): 3 + 3 Ticks = 6 >= 6 — completes, disarms.
    const tier4 = SECTOR_ALPHA_TIERS[3]!;
    const tier4Payout = OWNED[3] * effectiveUnitYield(4, tier4.unitYield, EFFECTS) * tier4.cycleLengthTicks * effectivePlanetMultiplier(tier4);

    expect(creditsEarned).toBeCloseTo(tier1Payout + tier2Payout + tier3Payout + tier4Payout, 10);
    expect(cycleProgressTicks[0]).toBe(0);
    expect(cycleProgressTicks[1]).toBe(0);
    expect(cycleProgressTicks[2]).toBe(0);
    expect(cycleProgressTicks[3]).toBe(0);
    expect(armedTiers.slice(0, 4)).toEqual([false, false, false, false]);
  });

  it("caps an armed Tier at one cycle's payout offline, not however many cycles the elapsed span would fit (2026-09-30 addendum)", () => {
    // Tier 1's cycleLength is 1 Tick — an 8h offline span is 28,800 Ticks, which
    // under the old always-armed model would complete 28,800 cycles. Now it
    // completes exactly one, then sits disarmed for the rest of the span.
    const owned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;

    const result = computeOfflineProgress(owned, ZERO_PROGRESS, [], OFFLINE_PROGRESS_CAP_MS, 1, ALL_ARMED, ZERO_RESOURCES);

    const onePayout = owned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1);
    expect(result.creditsEarned).toBeCloseTo(onePayout, 10);
    expect(result.armedTiers[0]).toBe(false);
  });
});

describe("offline progress: an unarmed Tier earns nothing offline (F2b)", () => {
  it("skips an owned-but-unarmed Tier entirely across an offline span", () => {
    const unarmed: RunSaveState["armedTiers"] = [false, false, false, false, false, false];
    const result = computeOfflineProgress(OWNED, ZERO_PROGRESS, EFFECTS, 60 * 60 * 1_000, DOCKED_TIER2, unarmed, ZERO_RESOURCES);

    expect(result.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual(ZERO_PROGRESS);
    expect(result.armedTiers).toEqual(unarmed);
  });
});

describe("offline progress: Planet resource gathering (plan step 2, Q2)", () => {
  it("accrues the Docked Planet's resource for the offline span, at its gatherPerTick rate", () => {
    const elapsedMs = 10 * TICK_MS;
    const result = computeOfflineProgress(OWNED, ZERO_PROGRESS, [], elapsedMs, DOCKED_TIER2, ALL_ARMED, ZERO_RESOURCES);

    expect(result.planetResourcesOwned[1]).toBeGreaterThan(0); // Docked at Tier 2 (DOCKED_TIER2)
    expect(result.planetResourcesOwned[0]).toBe(0); // Tier 1's Planet — not Docked, no gathering
  });

  it("carries a pre-existing resource balance forward, additively", () => {
    const startResources: RunSaveState["planetResourcesOwned"] = [0, 5, 0, 0, 0, 0];
    const result = computeOfflineProgress(OWNED, ZERO_PROGRESS, [], 10 * TICK_MS, DOCKED_TIER2, ALL_ARMED, startResources);

    expect(result.planetResourcesOwned[1]).toBeGreaterThan(5);
  });
});
