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
    run.generatorsOwned = [12, 6, 3, 1, 0, 0];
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
  it("migrates a v1 save (no cycleProgressTicks) to current, defaulting every Tier to 0 progress", () => {
    const { cycleProgressTicks, ...v1Run } = createDefaultRunState(1_000);
    v1Run.generatorsOwned = [12, 6, 3, 1, 0, 0];
    const v1Envelope = { version: 1, run: v1Run, meta: createDefaultMetaState() };

    const migrated = migrateEnvelope(v1Envelope);

    expect(migrated.version).toBe(SAVE_VERSION);
    expect((migrated.run as RunSaveState).cycleProgressTicks).toEqual([0, 0, 0, 0, 0, 0]);
    expect(migrated.run).toMatchObject(v1Run);
    void cycleProgressTicks; // unused — only destructured to omit it from v1Run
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
