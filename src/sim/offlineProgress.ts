// Offline progress: a single closed-form calculation on load, never a Tick-by-Tick
// replay — see spec.md §6. Uses the same per-Tier cycle accounting as the live Tick
// engine (economy.ts:advanceCycles) so a returning player's in-flight cycle progress
// carries forward correctly instead of going stale — verified against a cycle-aware
// naive replay in offlineProgress.test.ts.

import { advanceCycles } from "./economy";
import type { RunSaveState, UpgradeEffect } from "./types";

export const TICK_MS = 1_000;
export const OFFLINE_PROGRESS_CAP_MS = 8 * 60 * 60 * 1_000; // 8 hours, per spec §6

export interface OfflineProgressResult {
  /** Credits earned over the (possibly capped) elapsed time. */
  creditsEarned: number;
  /** Whole Ticks the offline calculation actually covered, after capping. */
  elapsedTicks: number;
  /** Elapsed time actually applied, in ms, after the 8h cap. */
  cappedElapsedMs: number;
  /** Each Tier's production-cycle progress after the offline span, carried forward. */
  cycleProgressTicks: RunSaveState["cycleProgressTicks"];
  /** Tiers whose cycle completed during the offline span are flipped back to unarmed. */
  armedTiers: RunSaveState["armedTiers"];
}

export function computeOfflineProgress(
  modulesOwned: RunSaveState["modulesOwned"],
  cycleProgressTicks: RunSaveState["cycleProgressTicks"],
  activeEffects: readonly UpgradeEffect[],
  elapsedMs: number,
  dockedTierNumber: number,
  armedTiers: RunSaveState["armedTiers"],
): OfflineProgressResult {
  const cappedElapsedMs = Math.max(0, Math.min(elapsedMs, OFFLINE_PROGRESS_CAP_MS));
  const elapsedTicks = Math.floor(cappedElapsedMs / TICK_MS);
  const {
    creditsEarned,
    cycleProgressTicks: nextCycleProgressTicks,
    armedTiers: nextArmedTiers,
  } = advanceCycles(modulesOwned, cycleProgressTicks, activeEffects, elapsedTicks, dockedTierNumber, armedTiers);
  return {
    creditsEarned,
    elapsedTicks,
    cappedElapsedMs,
    cycleProgressTicks: nextCycleProgressTicks,
    armedTiers: nextArmedTiers,
  };
}

/** Applies offline progress to a loaded Run, per spec §6 — used once, on load. */
export function applyOfflineProgress(run: RunSaveState, activeEffects: readonly UpgradeEffect[], nowMs: number): { run: RunSaveState; result: OfflineProgressResult } {
  const elapsedMs = Math.max(0, nowMs - run.lastTickAtMs);
  const result = computeOfflineProgress(run.modulesOwned, run.cycleProgressTicks, activeEffects, elapsedMs, run.dockedTierNumber, run.armedTiers);
  return {
    run: {
      ...run,
      credits: run.credits + result.creditsEarned,
      lifetimeCreditsThisRun: run.lifetimeCreditsThisRun + result.creditsEarned,
      cycleProgressTicks: result.cycleProgressTicks,
      armedTiers: result.armedTiers,
      lastTickAtMs: nowMs,
    },
    result,
  };
}
