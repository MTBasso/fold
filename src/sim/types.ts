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
   * `economy.ts:advanceCycles` — see ADR 0002. Distinct from the Docked bonus
   * (`DOCKED_PRODUCTION_BONUS`), which applies only to whichever Planet the
   * Mothership currently occupies.
   */
  productionMultiplier: number;
}

export type UpgradeEffect =
  | { kind: "yieldMultiplier"; tierScope: "all" | number; magnitude: number }
  | { kind: "costMultiplier"; tierScope: "all" | number; magnitude: number }
  | { kind: "startingCredits"; magnitude: number }; // flat bonus, no tierScope — applied at Run init

export interface UpgradeConfig {
  id: string;
  costCredits: number;
  effect: UpgradeEffect;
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
