// The live Tick engine — see spec.md §2/§6: 1 Tick = 1 second, state only changes
// on-Tick. Pure: no clock inside this module. The caller (a setInterval loop, a
// requestAnimationFrame loop, whatever the UI layer picks) supplies `nowMs` and
// decides how often to call `advanceTicks`; this module just does the math.
//
// Payout is per-Tier production cycle, not per-Tick — see advanceTicks below. The
// same cycle accounting (economy.ts:advanceCycles) is shared with offlineProgress.ts
// so a live Tick and a closed-form offline catch-up can never disagree about how
// much of a cycle a given elapsed-Ticks span completes.
//
// Shares TICK_MS with offlineProgress.ts rather than duplicating it. This engine has
// no elapsed-time cap and carries the sub-Tick remainder forward in `lastTickAtMs`,
// so calling it faster than once per second (e.g. from a render loop) never loses time.

import { advanceCycles } from "./economy";
import { TICK_MS } from "./offlineProgress";
import { gatherPlanetResources } from "./planets";
import type { RunSaveState, UpgradeEffect } from "./types";

export interface TickAdvanceResult {
  creditsEarned: number;
  elapsedTicks: number;
}

/**
 * Each Tier's owned units share one production cycle (lockstep, not per-unit). A
 * cycle only pays out once it fully completes; a partial cycle carries its progress
 * forward in `cycleProgressTicks` rather than paying a prorated amount. Owned count
 * is read at completion time, so buying mid-cycle contributes to the in-flight
 * payout without resetting the timer.
 */
export function advanceTicks(run: RunSaveState, activeEffects: readonly UpgradeEffect[], nowMs: number): { run: RunSaveState; result: TickAdvanceResult } {
  const elapsedMs = Math.max(0, nowMs - run.lastTickAtMs);
  const elapsedTicks = Math.floor(elapsedMs / TICK_MS);

  if (elapsedTicks === 0) {
    return { run, result: { creditsEarned: 0, elapsedTicks: 0 } };
  }

  const { creditsEarned, cycleProgressTicks, armedTiers } = advanceCycles(run.modulesOwned, run.cycleProgressTicks, activeEffects, elapsedTicks, run.armedTiers);
  const planetResourcesOwned = gatherPlanetResources(run.planetResourcesOwned, run.dockedTierNumber, elapsedTicks);

  return {
    run: {
      ...run,
      credits: run.credits + creditsEarned,
      lifetimeCreditsThisRun: run.lifetimeCreditsThisRun + creditsEarned,
      cycleProgressTicks,
      armedTiers,
      planetResourcesOwned,
      // Advance by whole Ticks only, from where we left off — not to `nowMs` — so a
      // sub-Tick remainder (e.g. called every 100ms) carries forward instead of
      // being silently dropped on every call.
      lastTickAtMs: run.lastTickAtMs + elapsedTicks * TICK_MS,
    },
    result: { creditsEarned, elapsedTicks },
  };
}
