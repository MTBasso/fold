// Applies owned Upgrade/Meta-Upgrade effects to the Tier cost/Yield curve — see
// spec.md §2/§3/§5. Effects are combined live from the owned-id lists on every
// evaluation, never baked into stored state (mirrors ticket 08's "Generator cost
// is always derived, never stored" rule, extended to yield/cost multipliers).

import { META_UPGRADE_ROSTER, SECTOR_ALPHA_TIERS, UPGRADE_ROSTER } from "./data";
import type { RunSaveState, UpgradeEffect } from "./types";

interface HasEffect {
  id: string;
  effect: UpgradeEffect;
}

function ownedEffects(ownedIds: readonly string[], roster: readonly HasEffect[]): UpgradeEffect[] {
  const byId = new Map(roster.map((u) => [u.id, u]));
  const effects: UpgradeEffect[] = [];
  for (const id of ownedIds) {
    const effect = byId.get(id)?.effect;
    if (effect) effects.push(effect);
  }
  return effects;
}

/** Every effect currently in play: Run-scoped Upgrades bought this Run plus permanent Meta-Upgrades. */
export function collectActiveEffects(upgradesOwned: readonly string[], metaUpgradesOwned: readonly string[]): UpgradeEffect[] {
  return [...ownedEffects(upgradesOwned, UPGRADE_ROSTER), ...ownedEffects(metaUpgradesOwned, META_UPGRADE_ROSTER)];
}

function scopeMatches(tierScope: "all" | number, tierNumber: number): boolean {
  return tierScope === "all" || tierScope === tierNumber;
}

/** tierNumber is 1-indexed (Tier 1 through Tier 6), matching data.ts's UPGRADE_ROSTER tierScope. */
export function effectiveUnitYield(tierNumber: number, baseUnitYield: number, activeEffects: readonly UpgradeEffect[]): number {
  let multiplier = 1;
  for (const effect of activeEffects) {
    if (effect.kind === "yieldMultiplier" && scopeMatches(effect.tierScope, tierNumber)) {
      multiplier *= effect.magnitude;
    }
  }
  return baseUnitYield * multiplier;
}

export function effectiveBaseCost(tierNumber: number, baseCost: number, activeEffects: readonly UpgradeEffect[]): number {
  let multiplier = 1;
  for (const effect of activeEffects) {
    if (effect.kind === "costMultiplier" && scopeMatches(effect.tierScope, tierNumber)) {
      multiplier *= effect.magnitude;
    }
  }
  return baseCost * multiplier;
}

/** The per-unit 1.15x-owned curve (ticket 01), applied on top of the already-effective base cost. */
export function nextUnitCost(effectiveTierBaseCost: number, owned: number): number {
  return effectiveTierBaseCost * Math.pow(1.15, owned);
}

/** Sum of every owned "+starting Credits" Meta-Upgrade bonus — applied once, at Run creation. */
export function startingCreditsBonus(activeEffects: readonly UpgradeEffect[]): number {
  return activeEffects.reduce((sum, effect) => (effect.kind === "startingCredits" ? sum + effect.magnitude : sum), 0);
}

export interface CycleAdvanceResult {
  creditsEarned: number;
  cycleProgressTicks: RunSaveState["cycleProgressTicks"];
}

/**
 * Shared per-Tier production-cycle accounting, used by both the live Tick engine
 * (tickEngine.ts) and closed-form offline progress (offlineProgress.ts) — a single
 * source of truth so the two can never disagree about how much of a cycle a given
 * `elapsedTicks` completes. O(Tiers), not O(elapsedTicks): still a closed-form
 * calculation, not a replay, however large `elapsedTicks` is.
 *
 * Each Tier's owned units share one production cycle (lockstep, not per-unit). A
 * cycle only pays out once it fully completes; a partial cycle carries its progress
 * forward in the returned `cycleProgressTicks` rather than paying a prorated amount.
 */
export function advanceCycles(
  generatorsOwned: RunSaveState["generatorsOwned"],
  cycleProgressTicks: RunSaveState["cycleProgressTicks"],
  activeEffects: readonly UpgradeEffect[],
  elapsedTicks: number,
): CycleAdvanceResult {
  let creditsEarned = 0;
  const nextProgress = [...cycleProgressTicks] as RunSaveState["cycleProgressTicks"];

  for (let i = 0; i < SECTOR_ALPHA_TIERS.length; i++) {
    const tierConfig = SECTOR_ALPHA_TIERS[i];
    const owned = generatorsOwned[i] ?? 0;
    if (!tierConfig || owned === 0) continue;

    const cycleLength = tierConfig.cycleLengthTicks;
    const progress = (nextProgress[i] ?? 0) + elapsedTicks;
    const completedCycles = Math.floor(progress / cycleLength);

    if (completedCycles > 0) {
      const yieldPerTick = effectiveUnitYield(i + 1, tierConfig.unitYield, activeEffects);
      creditsEarned += owned * yieldPerTick * cycleLength * completedCycles;
    }
    nextProgress[i] = progress - completedCycles * cycleLength;
  }

  return { creditsEarned, cycleProgressTicks: nextProgress };
}
