// Applies owned Upgrade/Meta-Upgrade effects to the Tier cost/Yield curve — see
// spec.md §2/§3/§5. Effects are combined live from the owned-id lists on every
// evaluation, never baked into stored state (mirrors ticket 08's "Generator cost
// is always derived, never stored" rule, extended to yield/cost multipliers).

import { META_UPGRADE_ROSTER, SECTOR_ALPHA_TIERS, UPGRADE_ROSTER } from "./data";
import type { RunSaveState, TierConfig, UpgradeEffect } from "./types";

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

/**
 * A Tier's own `productionMultiplier` (data.ts). Used to carry
 * DOCKED_PRODUCTION_BONUS, a Credits multiplier for whichever Planet the
 * Mothership was Docked at; the plan's Q2 retired that in favor of Docking's
 * new role (resource gathering — see planets.ts:gatherPlanetResources), so
 * Credits production is now the same regardless of which Planet you're at.
 */
export function effectivePlanetMultiplier(tierConfig: Pick<TierConfig, "productionMultiplier">): number {
  return tierConfig.productionMultiplier;
}

/** True once a Tier's `autoProduce` Upgrade (F3b) is owned — bypasses armedTiers entirely in the gating below. */
export function hasAutoProduce(tierNumber: number, activeEffects: readonly UpgradeEffect[]): boolean {
  return activeEffects.some((effect) => effect.kind === "autoProduce" && effect.tierScope === tierNumber);
}

/**
 * Cycle-speed milestone, AdCap-style (2026-09-30 Decisions addendum, superseding
 * F1b's "stays armed until Fold"): every 25 units owned halves a Tier's cycle
 * *duration*, stacking, floored at 1 Tick. The per-cycle payout itself stays
 * pinned to the Tier's base `cycleLengthTicks` (see advanceCycles) — only how
 * fast that fixed-size payout arrives changes, so this is a genuine throughput
 * increase (more payouts per real second), not the same total credits resliced
 * into smaller chunks. Read at completion/call time, same as `owned` itself.
 */
export function cycleSpeedMultiplier(owned: number): number {
  return Math.pow(2, Math.floor(owned / 25));
}

/** The actual number of Ticks a cycle takes to complete, after the speed milestone. */
export function effectiveCycleLength(baseCycleLengthTicks: number, owned: number): number {
  return Math.max(1, baseCycleLengthTicks / cycleSpeedMultiplier(owned));
}

export interface CycleAdvanceResult {
  creditsEarned: number;
  cycleProgressTicks: RunSaveState["cycleProgressTicks"];
  /** Tiers whose cycle completed this call are flipped back to unarmed — see the header doc. */
  armedTiers: RunSaveState["armedTiers"];
}

/**
 * Shared per-Tier production-cycle accounting, used by both the live Tick engine
 * (tickEngine.ts) and offline progress (offlineProgress.ts) — a single source of
 * truth so the two can never disagree about how much of a cycle a given
 * `elapsedTicks` completes. O(Tiers), not O(elapsedTicks), however large
 * `elapsedTicks` is — see the single-cycle cap below.
 *
 * Every owned, armed Tier produces simultaneously (ADR 0002, superseding ADR
 * 0001): each Tier accrues `elapsedTicks` toward its own cycle, weighted by
 * `effectivePlanetMultiplier`. An unarmed Tier is skipped entirely — it doesn't
 * even accrue cycleProgressTicks, since it isn't running at all until clicked.
 *
 * Arming is single-use (2026-09-30 Decisions addendum, superseding F1b's "stays
 * armed until Fold"): a Tier completes *at most one* cycle per armed session,
 * then flips back to unarmed and needs a fresh click — this holds even across a
 * long `elapsedTicks` span (e.g. hours offline), so an un-automated Tier left
 * running can never bank more than the one cycle already in flight when you
 * left. Overshoot past the cycle boundary in the same call is discarded, not
 * banked toward a second payout. A Tier with the `autoProduce` Upgrade (step 2)
 * bypasses this by never actually going unarmed in the first place at the call
 * site (armedTiers is left untouched for it), so it keeps completing cycles
 * back-to-back like the pre-addendum model.
 */
export function advanceCycles(
  modulesOwned: RunSaveState["modulesOwned"],
  cycleProgressTicks: RunSaveState["cycleProgressTicks"],
  activeEffects: readonly UpgradeEffect[],
  elapsedTicks: number,
  armedTiers: RunSaveState["armedTiers"],
): CycleAdvanceResult {
  let creditsEarned = 0;
  const nextProgress = [...cycleProgressTicks] as RunSaveState["cycleProgressTicks"];
  const nextArmed = [...armedTiers] as RunSaveState["armedTiers"];

  for (let i = 0; i < SECTOR_ALPHA_TIERS.length; i++) {
    const tierConfig = SECTOR_ALPHA_TIERS[i];
    const owned = modulesOwned[i] ?? 0;
    const autoProduce = hasAutoProduce(i + 1, activeEffects);
    if (!tierConfig || owned === 0 || !(autoProduce || armedTiers[i])) continue;

    const cycleLength = effectiveCycleLength(tierConfig.cycleLengthTicks, owned);
    const progress = (nextProgress[i] ?? 0) + elapsedTicks;

    if (progress >= cycleLength) {
      const multiplier = effectivePlanetMultiplier(tierConfig);
      const yieldPerTick = effectiveUnitYield(i + 1, tierConfig.unitYield, activeEffects) * multiplier;
      // Payout size uses the Tier's base cycleLengthTicks, not the sped-up
      // effective one — the milestone shortens the wait, not the reward.
      creditsEarned += owned * yieldPerTick * tierConfig.cycleLengthTicks;
      nextProgress[i] = 0;
      if (!autoProduce) nextArmed[i] = false;
    } else {
      nextProgress[i] = progress;
    }
  }

  return { creditsEarned, cycleProgressTicks: nextProgress, armedTiers: nextArmed };
}

/**
 * Sum of every owned, armed Tier's current per-Tick rate (credits/s, since 1 Tick =
 * 1s) — what the UI shows as the total production rate. Includes the cycle-speed
 * milestone multiplier so the displayed rate matches actual throughput (a Tier
 * past a speed milestone completes its fixed-size payout in less time, so its
 * real credits/s is higher, not just more frequent). An unarmed Tier
 * contributes 0, unless it owns its `autoProduce` Upgrade (F3b), in which case
 * it always contributes regardless of armedTiers.
 */
export function totalRatePerSecond(
  modulesOwned: RunSaveState["modulesOwned"],
  activeEffects: readonly UpgradeEffect[],
  armedTiers: RunSaveState["armedTiers"],
): number {
  let rate = 0;
  for (let i = 0; i < SECTOR_ALPHA_TIERS.length; i++) {
    const tierConfig = SECTOR_ALPHA_TIERS[i];
    const owned = modulesOwned[i] ?? 0;
    const producing = hasAutoProduce(i + 1, activeEffects) || armedTiers[i];
    if (!tierConfig || owned === 0 || !producing) continue;
    const multiplier = effectivePlanetMultiplier(tierConfig);
    rate += owned * effectiveUnitYield(i + 1, tierConfig.unitYield, activeEffects) * multiplier * cycleSpeedMultiplier(owned);
  }
  return rate;
}
