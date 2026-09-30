// Static Sector Alpha config — see .scratch/fold-first-slice/spec.md §2, §3, §5.
// Never part of the save; Tier/Upgrade/Meta-Upgrade balance is a code-level concern.

import type { MetaUpgradeConfig, TierConfig, UpgradeConfig } from "./types";

export const STARTING_CREDITS = 50;

// Fold formula constant — see spec.md §4. Shards = floor((lifetimeCredits / FOLD_K) ^ (1/3)).
export const FOLD_K = 18_500;

// A 0-Shard Fold is pure downside; Folding is disabled below this payout — spec.md §4.
export const MIN_SHARDS_TO_FOLD = 1;

// v3 renames generatorsOwned -> modulesOwned and adds dockedTierNumber/
// highestPlanetUnlocked (see save.ts's migrateEnvelope for the v2 -> v3 transform).
// v4 adds armedTiers — a v3 save's already-owned Tiers are grandfathered in as
// armed (see save.ts's migrateEnvelope for the v3 -> v4 transform).
export const SAVE_VERSION = 4;

// cycleLengthTicks is a placeholder pending the dedicated tuning ticket (wayfinder
// map #1's "Not yet specified" — the model itself is settled by ticket #2, the
// actual per-Tier seconds are not).
// productionMultiplier is a uniform 1.05 on every Planet — a first retune after
// ADR 0002 made production simultaneous instead of Docked-exclusive, sized against
// scripts/pacing-probe.ts to bring the ~15-20min target (spec.md §7) back into
// range (was 20m32s at the neutral-1 baseline, now 19m34s). Individual Planets
// still share one value; differentiating them is future work.
export const SECTOR_ALPHA_TIERS: readonly TierConfig[] = [
  { baseCost: 10, unitYield: 0.25, cycleLengthTicks: 1, productionMultiplier: 1.05 }, // retuned from 0.5 — see spec.md §11
  { baseCost: 80, unitYield: 3, cycleLengthTicks: 2, productionMultiplier: 1.05 },
  { baseCost: 640, unitYield: 18, cycleLengthTicks: 4, productionMultiplier: 1.05 },
  { baseCost: 5_120, unitYield: 108, cycleLengthTicks: 6, productionMultiplier: 1.05 },
  { baseCost: 40_960, unitYield: 648, cycleLengthTicks: 10, productionMultiplier: 1.05 },
  { baseCost: 327_680, unitYield: 3_888, cycleLengthTicks: 15, productionMultiplier: 1.05 }, // ⚠ hand-tune target — spec §11
];

// tierScope is 1-indexed (Tier 1 through Tier 6), matching spec §3's own notation —
// not the 0-indexed position used by RunSaveState.modulesOwned.
export const UPGRADE_ROSTER: readonly UpgradeConfig[] = [
  { id: "tier1-yield", costCredits: 20, effect: { kind: "yieldMultiplier", tierScope: 1, magnitude: 1.5 } },
  { id: "tier2-yield", costCredits: 160, effect: { kind: "yieldMultiplier", tierScope: 2, magnitude: 1.5 } },
  { id: "tier3-yield", costCredits: 1_280, effect: { kind: "yieldMultiplier", tierScope: 3, magnitude: 1.5 } },
  { id: "tier4-yield", costCredits: 10_240, effect: { kind: "yieldMultiplier", tierScope: 4, magnitude: 1.5 } },
  { id: "tier5-yield", costCredits: 81_920, effect: { kind: "yieldMultiplier", tierScope: 5, magnitude: 1.5 } },
  { id: "tier6-cost", costCredits: 655_360, effect: { kind: "costMultiplier", tierScope: 6, magnitude: 0.8 } },
];

export const META_UPGRADE_ROSTER: readonly MetaUpgradeConfig[] = [
  { id: "meta-yield-all", costShards: 1, effect: { kind: "yieldMultiplier", tierScope: "all", magnitude: 1.1 } },
  { id: "meta-cost-all", costShards: 1, effect: { kind: "costMultiplier", tierScope: "all", magnitude: 0.9 } },
  { id: "meta-starting-credits", costShards: 1, effect: { kind: "startingCredits", magnitude: 20 } },
];
