// Meta-Upgrade purchases — spends Singularity Shards against META_UPGRADE_ROSTER.
// See spec.md §5. Pure: returns a new MetaSaveState rather than mutating.

import { META_UPGRADE_ROSTER } from "./data";
import type { MetaSaveState } from "./types";

export type MetaUpgradePurchaseError =
  | "unknown-meta-upgrade"
  | "already-owned"
  | "insufficient-shards";

export function canPurchaseMetaUpgrade(meta: MetaSaveState, upgradeId: string): MetaUpgradePurchaseError | null {
  const upgrade = META_UPGRADE_ROSTER.find((u) => u.id === upgradeId);
  if (!upgrade) return "unknown-meta-upgrade";
  if (meta.metaUpgradesOwned.includes(upgradeId)) return "already-owned";
  if (meta.singularityShards < upgrade.costShards) return "insufficient-shards";
  return null;
}

export function purchaseMetaUpgrade(meta: MetaSaveState, upgradeId: string): MetaSaveState {
  const error = canPurchaseMetaUpgrade(meta, upgradeId);
  if (error) {
    throw new Error(`Cannot purchase Meta-Upgrade "${upgradeId}": ${error}`);
  }
  const upgrade = META_UPGRADE_ROSTER.find((u) => u.id === upgradeId);
  if (!upgrade) throw new Error(`Cannot purchase Meta-Upgrade "${upgradeId}": unknown-meta-upgrade`);
  return {
    ...meta,
    singularityShards: meta.singularityShards - upgrade.costShards,
    metaUpgradesOwned: [...meta.metaUpgradesOwned, upgradeId],
  };
}
