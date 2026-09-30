// Docking — where the Mothership sits, and Planet unlock progression. See spec.md
// §4. Pure: returns new state rather than mutating; mirrors upgrades.ts's shape.

import { PLANET_RESOURCES, SECTOR_ALPHA_TIERS } from "./data";
import type { RunSaveState } from "./types";

const TOTAL_PLANETS = SECTOR_ALPHA_TIERS.length;

export type DockError = "unknown-planet" | "locked" | "already-docked";

export function canDock(run: RunSaveState, planetNumber: number): DockError | null {
  if (planetNumber < 1 || planetNumber > TOTAL_PLANETS) return "unknown-planet";
  if (planetNumber === run.dockedTierNumber) return "already-docked";
  if (planetNumber > run.highestPlanetUnlocked) return "locked";
  return null;
}

/** Docks at planetNumber, then re-checks whether that unblocks the next Planet's unlock. */
export function dockAt(run: RunSaveState, planetNumber: number): RunSaveState {
  const error = canDock(run, planetNumber);
  if (error) {
    throw new Error(`Cannot dock at Planet ${planetNumber}: ${error}`);
  }
  const docked = { ...run, dockedTierNumber: planetNumber };
  return { ...docked, highestPlanetUnlocked: recomputeHighestPlanetUnlocked(docked) };
}

/** True once modulesOwned[planetNumber - 1] >= 1 — the existing ≥1-owned unlock rule, reused. */
function planetThresholdMet(modulesOwned: RunSaveState["modulesOwned"], planetNumber: number): boolean {
  return (modulesOwned[planetNumber - 1] ?? 0) >= 1;
}

/**
 * highestPlanetUnlocked, advanced by exactly one Planet if the Mothership is
 * currently Docked at the unlock frontier and that Planet's threshold is met.
 * Never skips ahead by more than one — sequential by construction — and never
 * regresses.
 */
export function recomputeHighestPlanetUnlocked(run: RunSaveState): number {
  const frontier = run.highestPlanetUnlocked;
  if (frontier >= TOTAL_PLANETS) return frontier;
  if (run.dockedTierNumber !== frontier) return frontier;
  if (!planetThresholdMet(run.modulesOwned, frontier)) return frontier;
  return frontier + 1;
}

/**
 * Resource gathering while Docked (plan step 2, Q2) — replaces
 * DOCKED_PRODUCTION_BONUS's old Credits-multiplier role: standing at a Planet
 * accrues that Planet's own resource over elapsedTicks (1 Tick = 1s), at
 * PLANET_RESOURCES' flat gatherPerTick rate. Only the currently-Docked
 * Planet's resource accrues — every other Planet's count is untouched. Shared
 * by the live Tick engine and offline progress, same shape as
 * economy.ts:advanceCycles.
 */
export function gatherPlanetResources(
  planetResourcesOwned: RunSaveState["planetResourcesOwned"],
  dockedTierNumber: number,
  elapsedTicks: number,
): RunSaveState["planetResourcesOwned"] {
  const next = [...planetResourcesOwned] as RunSaveState["planetResourcesOwned"];
  const i = dockedTierNumber - 1;
  const resource = PLANET_RESOURCES[i];
  if (resource && elapsedTicks > 0) {
    next[i] = (next[i] ?? 0) + resource.gatherPerTick * elapsedTicks;
  }
  return next;
}
