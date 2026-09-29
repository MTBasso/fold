// Fold reward formula and the Fold state transition — see spec.md §4.
// Pure: no React, no DOM, no clock, no Math.random. Callers supply `nowMs`.

import { FOLD_K, MIN_SHARDS_TO_FOLD } from "./data";
import type { MetaSaveState, RunSaveState } from "./types";
import { createDefaultRunState } from "./save";

export function shardsForLifetimeCredits(lifetimeCreditsThisRun: number, k: number = FOLD_K): number {
  if (lifetimeCreditsThisRun <= 0) return 0;
  return Math.floor(Math.pow(lifetimeCreditsThisRun / k, 1 / 3));
}

export function shardsIfFoldNow(run: RunSaveState): number {
  return shardsForLifetimeCredits(run.lifetimeCreditsThisRun);
}

export function canFold(run: RunSaveState): boolean {
  return shardsIfFoldNow(run) >= MIN_SHARDS_TO_FOLD;
}

/**
 * Applies the Fold: mints Shards from the current Run's lifetime Credits, then
 * resets Run-scoped state. The fresh Run picks up the player's current Meta-Upgrades'
 * starting-Credits bonus (see save.ts's createDefaultRunState) — their ongoing
 * yield/cost multipliers aren't baked in here; economy.ts applies those live on
 * every formula evaluation instead.
 */
export function applyFold(run: RunSaveState, meta: MetaSaveState, nowMs: number): { run: RunSaveState; meta: MetaSaveState } {
  if (!canFold(run)) {
    throw new Error("Cannot Fold: payout would be below the minimum Shard threshold");
  }
  const shardsEarned = shardsIfFoldNow(run);
  return {
    run: createDefaultRunState(nowMs, meta.metaUpgradesOwned),
    meta: {
      ...meta,
      singularityShards: meta.singularityShards + shardsEarned,
      foldCount: meta.foldCount + 1,
    },
  };
}
