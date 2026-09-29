// The live Tick engine — see spec.md §2/§6: 1 Tick = 1 second, state only changes
// on-Tick. Pure: no clock inside this module. The caller (a setInterval loop, a
// requestAnimationFrame loop, whatever the UI layer picks) supplies `nowMs` and
// decides how often to call `advanceTicks`; this module just does the math.
//
// Deliberately shares creditsPerTick/TICK_MS with offlineProgress.ts rather than
// duplicating them — advancing live Ticks and closed-form offline progress are the
// same accumulation formula. The one difference: offline progress caps elapsed time
// at 8h and discards any sub-Tick remainder (a one-time catch-up on load); this
// engine has no cap and carries the sub-Tick remainder forward in `lastTickAtMs`, so
// calling it faster than once per second (e.g. from a render loop) never loses time.

import { creditsPerTick, TICK_MS } from "./offlineProgress";
import type { RunSaveState, UpgradeEffect } from "./types";

export interface TickAdvanceResult {
  creditsEarned: number;
  elapsedTicks: number;
}

export function advanceTicks(run: RunSaveState, activeEffects: readonly UpgradeEffect[], nowMs: number): { run: RunSaveState; result: TickAdvanceResult } {
  const elapsedMs = Math.max(0, nowMs - run.lastTickAtMs);
  const elapsedTicks = Math.floor(elapsedMs / TICK_MS);

  if (elapsedTicks === 0) {
    return { run, result: { creditsEarned: 0, elapsedTicks: 0 } };
  }

  const creditsEarned = creditsPerTick(run.generatorsOwned, activeEffects) * elapsedTicks;

  return {
    run: {
      ...run,
      credits: run.credits + creditsEarned,
      lifetimeCreditsThisRun: run.lifetimeCreditsThisRun + creditsEarned,
      // Advance by whole Ticks only, from where we left off — not to `nowMs` — so a
      // sub-Tick remainder (e.g. called every 100ms) carries forward instead of
      // being silently dropped on every call.
      lastTickAtMs: run.lastTickAtMs + elapsedTicks * TICK_MS,
    },
    result: { creditsEarned, elapsedTicks },
  };
}
