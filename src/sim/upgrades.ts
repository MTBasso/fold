// Run-scoped Upgrade purchases — spends Credits against UPGRADE_ROSTER. See
// spec.md §3. Pure: returns a new RunSaveState rather than mutating.

import { UPGRADE_ROSTER } from "./data";
import type { RunSaveState, UpgradeEffect } from "./types";

export type UpgradePurchaseError =
  | "unknown-upgrade"
  | "already-owned"
  | "locked" // gated Tier not owned yet — spec §3's "≥1-owned" unlock gate
  | "insufficient-credits";

// startingCredits has no tierScope — it's a Meta-Upgrade-only effect (spec §5), never
// actually present on a plain Upgrade, but the shared UpgradeEffect union allows it.
function isUnlocked(run: RunSaveState, effect: UpgradeEffect): boolean {
  if (effect.kind === "startingCredits") return true;
  if (effect.tierScope === "all") return true;
  const owned = run.generatorsOwned[effect.tierScope - 1] ?? 0;
  return owned >= 1;
}

export function canPurchaseUpgrade(run: RunSaveState, upgradeId: string): UpgradePurchaseError | null {
  const upgrade = UPGRADE_ROSTER.find((u) => u.id === upgradeId);
  if (!upgrade) return "unknown-upgrade";
  if (run.upgradesOwned.includes(upgradeId)) return "already-owned";
  if (!isUnlocked(run, upgrade.effect)) return "locked";
  if (run.credits < upgrade.costCredits) return "insufficient-credits";
  return null;
}

export function purchaseUpgrade(run: RunSaveState, upgradeId: string): RunSaveState {
  const error = canPurchaseUpgrade(run, upgradeId);
  if (error) {
    throw new Error(`Cannot purchase Upgrade "${upgradeId}": ${error}`);
  }
  const upgrade = UPGRADE_ROSTER.find((u) => u.id === upgradeId);
  if (!upgrade) throw new Error(`Cannot purchase Upgrade "${upgradeId}": unknown-upgrade`);
  return {
    ...run,
    credits: run.credits - upgrade.costCredits,
    upgradesOwned: [...run.upgradesOwned, upgradeId],
  };
}
