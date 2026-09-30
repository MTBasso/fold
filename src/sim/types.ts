// Sim types for Fold's first playable slice — see .scratch/fold-first-slice/spec.md §9.
// This module must stay pure: no React, no DOM, no clock, no Math.random.

export interface TierConfig {
  baseCost: number;
  unitYield: number;
  /**
   * Production cycle length, in whole Ticks. A Tier's owned units share a single
   * cycle (lockstep, not per-unit); on completion the payout is
   * `owned * effectiveUnitYield * cycleLengthTicks` — chunked, not extra, Credits —
   * see ticket #2's resolution on the wayfinder map (#1).
   */
  cycleLengthTicks: number;
  /**
   * Per-Planet production multiplier, applied on top of `unitYield` in
   * `economy.ts:advanceCycles` — see ADR 0002. No longer boosted by which
   * Planet the Mothership is Docked at (plan step 2's Q2 retired that in favor
   * of Docking's new role: resource gathering, see planets.ts).
   */
  productionMultiplier: number;
}

export type UpgradeEffect =
  | { kind: "yieldMultiplier"; tierScope: "all" | number; magnitude: number }
  | { kind: "costMultiplier"; tierScope: "all" | number; magnitude: number }
  | { kind: "startingCredits"; magnitude: number } // flat bonus, no tierScope — applied at Run init
  /**
   * "Runs itself" (plan step 2, F3b): a Tier with this owned makes
   * `economy.ts`'s production gating treat it as producing regardless of
   * `armedTiers` — checked directly by the gating code, not folded into the
   * multiplier accumulators above, since it isn't a multiplier.
   */
  | { kind: "autoProduce"; tierScope: number };

/**
 * An Upgrade is priced in exactly one of these — Credits (the original
 * roster) or a specific Tier's Planet resource (the `autoProduce` roster,
 * F4b: automating a Tier is paid for by that Tier's own Planet, not Credits).
 */
export type UpgradeCost = { kind: "credits"; amount: number } | { kind: "planetResource"; tierScope: number; amount: number };

export interface UpgradeConfig {
  id: string;
  cost: UpgradeCost;
  effect: UpgradeEffect;
}

/** One per Planet (1:1 with Tiers, per the plan's Q1) — its unique gatherable resource. */
export interface PlanetResourceConfig {
  id: string;
  name: string;
  /** Accrued per Tick (1 Tick = 1s) while Docked at this resource's Planet — see planets.ts:gatherPlanetResources. */
  gatherPerTick: number;
}

/** Permanent, Fold-persistent — priced in Singularity Shards, not Credits. See spec.md §5. */
export interface MetaUpgradeConfig {
  id: string;
  costShards: number;
  effect: UpgradeEffect;
}

export interface RunSaveState {
  credits: number;
  lifetimeCreditsThisRun: number; // feeds the Fold formula
  modulesOwned: [number, number, number, number, number, number]; // indexed by Tier
  /** Elapsed Ticks within each Tier's current production cycle — one shared bar per Tier. */
  cycleProgressTicks: [number, number, number, number, number, number];
  upgradesOwned: string[]; // Upgrade ids purchased this Run
  lastTickAtMs: number; // epoch ms, for offline-progress calc on load
  /** 1-indexed. Which Planet the Mothership currently occupies; only this Tier produces Credits. */
  dockedTierNumber: number;
  /** 1-indexed, sequential. Highest Planet reached so far — never regresses. */
  highestPlanetUnlocked: number;
  /**
   * Indexed by Tier (0-indexed, like modulesOwned). A Tier only accrues cycle
   * progress/Credits while armed — see economy.ts:advanceCycles. Arming is
   * single-use: one click arms a Tier, it completes at most one production
   * cycle, then flips back to unarmed and needs a fresh click — this is what
   * makes clicking a recurring action until the Tier's `autoProduce` Upgrade
   * (step 2) is bought, which keeps it running without needing re-arming. A
   * freshly-purchased Tier (owned 0->1) starts unarmed, forcing the
   * click-to-start flow (see the v3->v4 migration in save.ts for the
   * grandfathering rule on already-owned Tiers).
   */
  armedTiers: [boolean, boolean, boolean, boolean, boolean, boolean];
  /**
   * Indexed by Planet (0-indexed, like modulesOwned — one Planet per Tier).
   * Accrues while Docked there (planets.ts:gatherPlanetResources), and is
   * what pays for that Tier's `autoProduce` Upgrade (F4b) — see save.ts's
   * v4->v5 migration for new-field defaulting.
   */
  planetResourcesOwned: [number, number, number, number, number, number];
}

export interface MetaSaveState {
  singularityShards: number;
  metaUpgradesOwned: string[]; // subset of the 3 ids in data.ts, max length 3
  foldCount: number;
}

export interface SaveEnvelope {
  version: number;
  run: RunSaveState;
  meta: MetaSaveState;
}
