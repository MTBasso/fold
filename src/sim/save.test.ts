import { describe, expect, it } from "vitest";
import { createDefaultMetaState, createDefaultRunState, createSaveEnvelope, migrateEnvelope } from "./save";
import { SAVE_VERSION } from "./data";
import type { RunSaveState, SaveEnvelope } from "./types";

function roundTrip(envelope: SaveEnvelope): SaveEnvelope {
  return JSON.parse(JSON.stringify(envelope));
}

describe("save round-trip", () => {
  it("survives serialize -> deserialize unchanged, for a fresh save", () => {
    const run = createDefaultRunState(1_000);
    const meta = createDefaultMetaState();
    const envelope = createSaveEnvelope(run, meta);

    expect(roundTrip(envelope)).toEqual(envelope);
  });

  it("survives serialize -> deserialize unchanged, for a Run/Meta with real progress", () => {
    const run = createDefaultRunState(1_000);
    run.credits = 12_345.5;
    run.lifetimeCreditsThisRun = 500_000;
    run.modulesOwned = [12, 6, 3, 1, 0, 0];
    run.upgradesOwned = ["tier1-yield", "tier2-yield"];
    run.lastTickAtMs = 1_700_000_000_000;

    const meta = createDefaultMetaState();
    meta.singularityShards = 5;
    meta.metaUpgradesOwned = ["meta-yield-all", "meta-starting-credits"];
    meta.foldCount = 2;

    const envelope = createSaveEnvelope(run, meta);

    expect(roundTrip(envelope)).toEqual(envelope);
  });

  it("stamps the envelope with the current save version", () => {
    const envelope = createSaveEnvelope(createDefaultRunState(0), createDefaultMetaState());
    expect(envelope.version).toBe(SAVE_VERSION);
  });
});

describe("migrateEnvelope", () => {
  it("passes a current-version envelope through unchanged", () => {
    const envelope = createSaveEnvelope(createDefaultRunState(0), createDefaultMetaState());
    expect(migrateEnvelope(envelope)).toEqual(envelope);
  });

  // Real transform-correctness test, per spec.md §10 ("waits until a version 2
  // schema exists" — it now does: v2 added RunSaveState.cycleProgressTicks).
  it("migrates a v1 save (no cycleProgressTicks, generatorsOwned field) all the way to current", () => {
    const { cycleProgressTicks, modulesOwned, dockedTierNumber, highestPlanetUnlocked, ...rest } = createDefaultRunState(1_000);
    const v1Run = { ...rest, generatorsOwned: [12, 6, 3, 1, 0, 0] };
    const v1Envelope = { version: 1, run: v1Run, meta: createDefaultMetaState() };

    const migrated = migrateEnvelope(v1Envelope);

    expect(migrated.version).toBe(SAVE_VERSION);
    const run = migrated.run as RunSaveState;
    expect(run.cycleProgressTicks).toEqual([0, 0, 0, 0, 0, 0]);
    expect(run.modulesOwned).toEqual([12, 6, 3, 1, 0, 0]);
    expect(run.dockedTierNumber).toBe(1);
    expect(run.highestPlanetUnlocked).toBe(1);
    void cycleProgressTicks;
    void modulesOwned;
    void dockedTierNumber;
    void highestPlanetUnlocked; // unused — only destructured to omit them from v1Run
  });

  // spec.md §2: v2 -> v3 renames generatorsOwned -> modulesOwned (straight rename,
  // same array) and defaults the two new Docking fields to Planet 1, without
  // disturbing any in-flight cycle progress the v2 save already had.
  it("migrates a v2 save (generatorsOwned field, no Docking fields) to current", () => {
    const { modulesOwned, dockedTierNumber, highestPlanetUnlocked, ...rest } = createDefaultRunState(1_000);
    const v2Run = { ...rest, generatorsOwned: [12, 6, 3, 1, 0, 0], cycleProgressTicks: [0, 1, 3, 0, 0, 0] };
    const v2Envelope = { version: 2, run: v2Run, meta: createDefaultMetaState() };

    const migrated = migrateEnvelope(v2Envelope);

    expect(migrated.version).toBe(SAVE_VERSION);
    const run = migrated.run as RunSaveState;
    expect(run.modulesOwned).toEqual([12, 6, 3, 1, 0, 0]);
    expect(run.cycleProgressTicks).toEqual([0, 1, 3, 0, 0, 0]);
    expect(run.dockedTierNumber).toBe(1);
    expect(run.highestPlanetUnlocked).toBe(1);
    expect(run).not.toHaveProperty("generatorsOwned");
    void modulesOwned;
    void dockedTierNumber;
    void highestPlanetUnlocked; // unused — only destructured to omit them from v2Run
  });

  // Migration rule (plan decision, not in the original review): a v3 save's
  // already-owned Tiers are grandfathered in as armed, so existing players don't
  // lose production they already have. Owned-but-zero Tiers stay unarmed.
  it("migrates a v3 save (no armedTiers field) to current, arming already-owned Tiers", () => {
    const { armedTiers, ...rest } = createDefaultRunState(1_000);
    const v3Run = { ...rest, modulesOwned: [12, 6, 0, 1, 0, 0] as RunSaveState["modulesOwned"] };
    const v3Envelope = { version: 3, run: v3Run, meta: createDefaultMetaState() };

    const migrated = migrateEnvelope(v3Envelope);

    expect(migrated.version).toBe(SAVE_VERSION);
    const run = migrated.run as RunSaveState;
    expect(run.armedTiers).toEqual([true, true, false, true, false, false]);
    void armedTiers; // unused — only destructured to omit it from v3Run
  });

  // v4 -> v5 (plan step 2): planetResourcesOwned is new. No prior save has
  // gathered any resource, so every Planet defaults to 0.
  it("migrates a v4 save (no planetResourcesOwned field) to current, defaulting every Planet to 0", () => {
    const { planetResourcesOwned, ...rest } = createDefaultRunState(1_000);
    const v4Run = { ...rest, modulesOwned: [12, 6, 0, 1, 0, 0] as RunSaveState["modulesOwned"], armedTiers: [true, true, false, true, false, false] as RunSaveState["armedTiers"] };
    const v4Envelope = { version: 4, run: v4Run, meta: createDefaultMetaState() };

    const migrated = migrateEnvelope(v4Envelope);

    expect(migrated.version).toBe(SAVE_VERSION);
    const run = migrated.run as RunSaveState;
    expect(run.planetResourcesOwned).toEqual([0, 0, 0, 0, 0, 0]);
    void planetResourcesOwned; // unused — only destructured to omit it from v4Run
  });

  it("does not silently accept an unrecognized version as current-version data", () => {
    const staleEnvelope = { version: 0, run: {}, meta: {} };
    expect(() => migrateEnvelope(staleEnvelope)).toThrow(/no migration path/i);
  });

  it("does not silently accept a newer/unrecognized version either", () => {
    const futureEnvelope = { version: SAVE_VERSION + 1, run: {}, meta: {} };
    expect(() => migrateEnvelope(futureEnvelope)).toThrow(/no migration path/i);
  });
});
