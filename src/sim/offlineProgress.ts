// Offline progress: a single closed-form calculation on load, never a Tick-by-Tick
// replay — see spec.md §6. No formula changes while the player is away, so summing
// each owned Generator's effective Yield once and multiplying by elapsed Ticks is
// equivalent to replaying every Tick individually (verified by offlineProgress.test.ts).

import { effectiveUnitYield } from "./economy";
import { SECTOR_ALPHA_TIERS } from "./data";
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
}

/** Total Credits/Tick across all owned Generators, with every active effect applied. */
export function creditsPerTick(generatorsOwned: RunSaveState["generatorsOwned"], activeEffects: readonly UpgradeEffect[]): number {
  let total = 0;
  for (let i = 0; i < SECTOR_ALPHA_TIERS.length; i++) {
    const tierNumber = i + 1;
    const tierConfig = SECTOR_ALPHA_TIERS[i];
    if (!tierConfig) continue;
    total += (generatorsOwned[i] ?? 0) * effectiveUnitYield(tierNumber, tierConfig.unitYield, activeEffects);
  }
  return total;
}

export function computeOfflineProgress(
  generatorsOwned: RunSaveState["generatorsOwned"],
  activeEffects: readonly UpgradeEffect[],
  elapsedMs: number,
): OfflineProgressResult {
  const cappedElapsedMs = Math.max(0, Math.min(elapsedMs, OFFLINE_PROGRESS_CAP_MS));
  const elapsedTicks = Math.floor(cappedElapsedMs / TICK_MS);
  return {
    creditsEarned: creditsPerTick(generatorsOwned, activeEffects) * elapsedTicks,
    elapsedTicks,
    cappedElapsedMs,
  };
}

/** Applies offline progress to a loaded Run, per spec §6 — used once, on load. */
export function applyOfflineProgress(run: RunSaveState, activeEffects: readonly UpgradeEffect[], nowMs: number): { run: RunSaveState; result: OfflineProgressResult } {
  const elapsedMs = Math.max(0, nowMs - run.lastTickAtMs);
  const result = computeOfflineProgress(run.generatorsOwned, activeEffects, elapsedMs);
  return {
    run: {
      ...run,
      credits: run.credits + result.creditsEarned,
      lifetimeCreditsThisRun: run.lifetimeCreditsThisRun + result.creditsEarned,
      lastTickAtMs: nowMs,
    },
    result,
  };
}
