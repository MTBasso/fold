// Run-scoped Upgrade purchases — spends Credits against UPGRADE_ROSTER. See
// spec.md §3. Pure: returns a new RunSaveState rather than mutating.

import { UPGRADE_ROSTER } from "./data";
import type { RunSaveState, UpgradeEffect } from "./types";

export type UpgradePurchaseError =
  | "unknown-upgrade"
  | "already-owned"
  | "locked" // gated Tier not owned yet — spec §3's "≥1-owned" unlock gate
  | "insufficient-credits"
  | "insufficient-resource"; // cost.kind === "planetResource" and that Planet hasn't gathered enough (F4b)

// startingCredits has no tierScope — it's a Meta-Upgrade-only effect (spec §5), never
// actually present on a plain Upgrade, but the shared UpgradeEffect union allows it.
function isUnlocked(run: RunSaveState, effect: UpgradeEffect): boolean {
  if (effect.kind === "startingCredits") return true;
  if (effect.tierScope === "all") return true;
  const owned = run.modulesOwned[effect.tierScope - 1] ?? 0;
  return owned >= 1;
}

export function canPurchaseUpgrade(run: RunSaveState, upgradeId: string): UpgradePurchaseError | null {
  const upgrade = UPGRADE_ROSTER.find((u) => u.id === upgradeId);
  if (!upgrade) return "unknown-upgrade";
  if (run.upgradesOwned.includes(upgradeId)) return "already-owned";
  if (!isUnlocked(run, upgrade.effect)) return "locked";
  if (upgrade.cost.kind === "planetResource") {
    const owned = run.planetResourcesOwned[upgrade.cost.tierScope - 1] ?? 0;
    if (owned < upgrade.cost.amount) return "insufficient-resource";
  } else if (run.credits < upgrade.cost.amount) {
    return "insufficient-credits";
  }
  return null;
}

export function purchaseUpgrade(run: RunSaveState, upgradeId: string): RunSaveState {
  const error = canPurchaseUpgrade(run, upgradeId);
  if (error) {
    throw new Error(`Cannot purchase Upgrade "${upgradeId}": ${error}`);
  }
  const upgrade = UPGRADE_ROSTER.find((u) => u.id === upgradeId);
  if (!upgrade) throw new Error(`Cannot purchase Upgrade "${upgradeId}": unknown-upgrade`);
  const upgradesOwned = [...run.upgradesOwned, upgradeId];
  if (upgrade.cost.kind === "planetResource") {
    const planetResourcesOwned = [...run.planetResourcesOwned] as RunSaveState["planetResourcesOwned"];
    const i = upgrade.cost.tierScope - 1;
    planetResourcesOwned[i] = (planetResourcesOwned[i] ?? 0) - upgrade.cost.amount;
    return { ...run, planetResourcesOwned, upgradesOwned };
  }
  return {
    ...run,
    credits: run.credits - upgrade.cost.amount,
    upgradesOwned,
  };
}
