import { describe, expect, it } from "vitest";
import { canPurchaseMetaUpgrade, purchaseMetaUpgrade } from "./metaUpgrades";
import { createDefaultMetaState } from "./save";
import { META_UPGRADE_ROSTER } from "./data";

describe("canPurchaseMetaUpgrade", () => {
  it("rejects an unknown Meta-Upgrade id", () => {
    const meta = createDefaultMetaState();
    meta.singularityShards = 10;
    expect(canPurchaseMetaUpgrade(meta, "not-a-real-id")).toBe("unknown-meta-upgrade");
  });

  it("rejects a Meta-Upgrade already owned", () => {
    const meta = createDefaultMetaState();
    meta.singularityShards = 10;
    meta.metaUpgradesOwned = ["meta-yield-all"];
    expect(canPurchaseMetaUpgrade(meta, "meta-yield-all")).toBe("already-owned");
  });

  it("rejects a purchase with insufficient Shards", () => {
    const meta = createDefaultMetaState();
    meta.singularityShards = 0;
    expect(canPurchaseMetaUpgrade(meta, "meta-yield-all")).toBe("insufficient-shards");
  });

  it("allows a purchase that's affordable and not yet owned", () => {
    const meta = createDefaultMetaState();
    meta.singularityShards = 3;
    expect(canPurchaseMetaUpgrade(meta, "meta-yield-all")).toBeNull();
  });
});

describe("purchaseMetaUpgrade", () => {
  it("deducts the Shard cost and records ownership", () => {
    const meta = createDefaultMetaState();
    meta.singularityShards = 3;

    const result = purchaseMetaUpgrade(meta, "meta-cost-all");

    const upgrade = META_UPGRADE_ROSTER.find((u) => u.id === "meta-cost-all");
    expect(upgrade).toBeDefined();
    expect(result.singularityShards).toBe(3 - (upgrade?.costShards ?? NaN));
    expect(result.metaUpgradesOwned).toEqual(["meta-cost-all"]);
  });

  it("does not mutate the input MetaSaveState", () => {
    const meta = createDefaultMetaState();
    meta.singularityShards = 3;

    purchaseMetaUpgrade(meta, "meta-cost-all");

    expect(meta.singularityShards).toBe(3);
    expect(meta.metaUpgradesOwned).toEqual([]);
  });

  it("throws rather than double-spending on an already-owned Meta-Upgrade", () => {
    const meta = createDefaultMetaState();
    meta.singularityShards = 3;
    meta.metaUpgradesOwned = ["meta-yield-all"];
    expect(() => purchaseMetaUpgrade(meta, "meta-yield-all")).toThrow(/already-owned/);
  });

  it("throws rather than going negative on Shards", () => {
    const meta = createDefaultMetaState();
    meta.singularityShards = 0;
    expect(() => purchaseMetaUpgrade(meta, "meta-yield-all")).toThrow(/insufficient-shards/);
  });

  it("can own all 3 Meta-Upgrades in the launch pool, matching the first Fold's 3-Shard payout", () => {
    let meta = createDefaultMetaState();
    meta.singularityShards = 3;

    for (const upgrade of META_UPGRADE_ROSTER) {
      meta = purchaseMetaUpgrade(meta, upgrade.id);
    }

    expect(meta.metaUpgradesOwned.sort()).toEqual(META_UPGRADE_ROSTER.map((u) => u.id).sort());
    expect(meta.singularityShards).toBe(0);
  });
});
