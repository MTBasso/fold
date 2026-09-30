import { describe, expect, it } from "vitest";
import { canPurchaseUpgrade, purchaseUpgrade } from "./upgrades";
import { createDefaultRunState } from "./save";
import { UPGRADE_ROSTER } from "./data";

describe("canPurchaseUpgrade", () => {
  it("rejects an unknown Upgrade id", () => {
    const run = createDefaultRunState(0);
    expect(canPurchaseUpgrade(run, "not-a-real-id")).toBe("unknown-upgrade");
  });

  it("rejects an Upgrade already owned", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 1_000;
    run.upgradesOwned = ["tier1-yield"];
    expect(canPurchaseUpgrade(run, "tier1-yield")).toBe("already-owned");
  });

  it("rejects an Upgrade for a Tier not yet owned (the ≥1-owned gate)", () => {
    const run = createDefaultRunState(0);
    run.credits = 1_000;
    // Tier 1 has 0 owned — tier1-yield's unlock gate isn't met yet.
    expect(canPurchaseUpgrade(run, "tier1-yield")).toBe("locked");
  });

  it("rejects a purchase with insufficient Credits", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 0;
    expect(canPurchaseUpgrade(run, "tier1-yield")).toBe("insufficient-credits");
  });

  it("allows a purchase once unlocked and affordable", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 1_000;
    expect(canPurchaseUpgrade(run, "tier1-yield")).toBeNull();
  });
});

describe("purchaseUpgrade", () => {
  it("deducts the Credit cost and records ownership", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 1_000;

    const result = purchaseUpgrade(run, "tier1-yield");

    const upgrade = UPGRADE_ROSTER.find((u) => u.id === "tier1-yield");
    expect(upgrade?.cost.kind).toBe("credits");
    const amount = upgrade?.cost.kind === "credits" ? upgrade.cost.amount : NaN;
    expect(result.credits).toBe(1_000 - amount);
    expect(result.upgradesOwned).toEqual(["tier1-yield"]);
  });

  it("does not mutate the input RunSaveState", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 1_000;

    purchaseUpgrade(run, "tier1-yield");

    expect(run.credits).toBe(1_000);
    expect(run.upgradesOwned).toEqual([]);
  });

  it("throws rather than buying an Upgrade for an unowned Tier", () => {
    const run = createDefaultRunState(0);
    run.credits = 1_000;
    expect(() => purchaseUpgrade(run, "tier1-yield")).toThrow(/locked/);
  });

  it("throws rather than double-spending on an already-owned Upgrade", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 1_000;
    run.upgradesOwned = ["tier1-yield"];
    expect(() => purchaseUpgrade(run, "tier1-yield")).toThrow(/already-owned/);
  });

  it("throws rather than going negative on Credits", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 0;
    expect(() => purchaseUpgrade(run, "tier1-yield")).toThrow(/insufficient-credits/);
  });

  it("can own the full Upgrade roster (Credits + Planet-resource-priced) once every Tier has ≥1 unit and both currencies allow", () => {
    let run = createDefaultRunState(0);
    run.modulesOwned = [1, 1, 1, 1, 1, 1];
    run.credits = 1_000_000;
    run.planetResourcesOwned = [1_000_000, 1_000_000, 1_000_000, 1_000_000, 1_000_000, 1_000_000];

    for (const upgrade of UPGRADE_ROSTER) {
      run = purchaseUpgrade(run, upgrade.id);
    }

    expect(run.upgradesOwned.sort()).toEqual(UPGRADE_ROSTER.map((u) => u.id).sort());
  });
});

describe("Planet-resource-priced Upgrades (autoProduce roster, plan step 2, F4b)", () => {
  it("rejects a purchase with insufficient resource, even with plenty of Credits", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 1_000_000;
    run.planetResourcesOwned[0] = 0;
    expect(canPurchaseUpgrade(run, "tier1-auto")).toBe("insufficient-resource");
  });

  it("allows a purchase once its Tier's Planet resource is sufficient, independent of Credits", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 0;
    run.planetResourcesOwned[0] = 1_000_000;
    expect(canPurchaseUpgrade(run, "tier1-auto")).toBeNull();
  });

  it("spends the Planet resource, not Credits", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned[0] = 1;
    run.credits = 500;
    run.planetResourcesOwned[0] = 1_000;

    const result = purchaseUpgrade(run, "tier1-auto");

    const upgrade = UPGRADE_ROSTER.find((u) => u.id === "tier1-auto");
    expect(upgrade?.cost.kind).toBe("planetResource");
    const amount = upgrade?.cost.kind === "planetResource" ? upgrade.cost.amount : NaN;
    expect(result.planetResourcesOwned[0]).toBe(1_000 - amount);
    expect(result.credits).toBe(500); // untouched
    expect(result.upgradesOwned).toEqual(["tier1-auto"]);
  });

  it("only spends the scoped Tier's Planet resource, leaving the others untouched", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned = [1, 1, 0, 0, 0, 0];
    run.planetResourcesOwned = [1_000, 1_000, 0, 0, 0, 0];

    const result = purchaseUpgrade(run, "tier1-auto");

    expect(result.planetResourcesOwned[1]).toBe(1_000); // Tier 2's Planet untouched
  });
});
