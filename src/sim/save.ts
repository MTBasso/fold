// Versioned save envelope — see spec.md §9 and the save-format research (ticket 05).
// Pure: this module only shapes/transforms data. Reading/writing idb-keyval is the
// persistence layer's job, not sim's — mirrors increMon's src/persist split.

import { SAVE_VERSION, STARTING_CREDITS } from "./data";
import { collectActiveEffects, startingCreditsBonus } from "./economy";
import type { MetaSaveState, RunSaveState, SaveEnvelope } from "./types";

/**
 * `metaUpgradesOwned` defaults to none, for a brand-new save. After a Fold, pass the
 * player's current Meta-Upgrades so an owned "+starting Credits" bonus (spec §5) is
 * applied once, here — it's a Run-creation event, not an ongoing multiplier, so it
 * does not belong in economy.ts's live effect application.
 */
export function createDefaultRunState(nowMs: number, metaUpgradesOwned: readonly string[] = []): RunSaveState {
  const bonus = startingCreditsBonus(collectActiveEffects([], metaUpgradesOwned));
  return {
    credits: STARTING_CREDITS + bonus,
    lifetimeCreditsThisRun: 0,
    modulesOwned: [0, 0, 0, 0, 0, 0],
    cycleProgressTicks: [0, 0, 0, 0, 0, 0],
    upgradesOwned: [],
    lastTickAtMs: nowMs,
    dockedTierNumber: 1,
    highestPlanetUnlocked: 1,
    armedTiers: [false, false, false, false, false, false],
    planetResourcesOwned: [0, 0, 0, 0, 0, 0],
  };
}

export function createDefaultMetaState(): MetaSaveState {
  return {
    singularityShards: 0,
    metaUpgradesOwned: [],
    foldCount: 0,
  };
}

export function createSaveEnvelope(run: RunSaveState, meta: MetaSaveState): SaveEnvelope {
  return { version: SAVE_VERSION, run, meta };
}

/** Shape of whatever idb-keyval handed back, before we've trusted its version. */
export interface UnknownSaveEnvelope {
  version: number;
  run: unknown;
  meta: unknown;
}

/**
 * Migration slot. A save whose version doesn't match SAVE_VERSION must go through
 * here rather than being silently treated as current-version data (ticket 09).
 * Each case transforms from exactly that version to the next; a save more than one
 * version behind falls through them in order until it reaches SAVE_VERSION.
 */
export function migrateEnvelope(raw: UnknownSaveEnvelope): SaveEnvelope {
  if (raw.version === SAVE_VERSION) {
    return raw as SaveEnvelope;
  }
  switch (raw.version) {
    case 1: {
      // v1 -> v2: RunSaveState gained cycleProgressTicks. A v1 save has no
      // in-flight cycle progress to preserve — every Tier defaults to 0.
      const run = raw.run as Omit<RunSaveState, "cycleProgressTicks">;
      return migrateEnvelope({
        version: 2,
        run: { ...run, cycleProgressTicks: [0, 0, 0, 0, 0, 0] },
        meta: raw.meta,
      });
    }
    case 2: {
      // v2 -> v3: generatorsOwned renamed to modulesOwned (straight rename, same
      // array); dockedTierNumber/highestPlanetUnlocked are new. No prior save has a
      // notion of "Docked," so every migrated save restarts at Planet 1's dock —
      // a one-time reset of position, not of owned progress (spec.md §2).
      const { generatorsOwned, ...rest } = raw.run as Omit<RunSaveState, "modulesOwned" | "dockedTierNumber" | "highestPlanetUnlocked"> & {
        generatorsOwned: RunSaveState["modulesOwned"];
      };
      return migrateEnvelope({
        version: 3,
        run: { ...rest, modulesOwned: generatorsOwned, dockedTierNumber: 1, highestPlanetUnlocked: 1 },
        meta: raw.meta,
      });
    }
    case 3: {
      // v3 -> v4: armedTiers is new. Grandfather rule (plan decision, not in the
      // original review): a v3 save's already-owned Tiers (modulesOwned[i] >= 1)
      // are armed on migration — existing players don't lose production they
      // already have. An owned-but-zero Tier is unarmed either way.
      const run = raw.run as Omit<RunSaveState, "armedTiers">;
      const armedTiers = run.modulesOwned.map((owned) => owned >= 1) as RunSaveState["armedTiers"];
      return migrateEnvelope({
        version: 4,
        run: { ...run, armedTiers },
        meta: raw.meta,
      });
    }
    case 4: {
      // v4 -> v5: planetResourcesOwned is new. No prior save has gathered any
      // resource, so every Planet defaults to 0 — nothing to grandfather here.
      const run = raw.run as Omit<RunSaveState, "planetResourcesOwned">;
      return migrateEnvelope({
        version: 5,
        run: { ...run, planetResourcesOwned: [0, 0, 0, 0, 0, 0] },
        meta: raw.meta,
      });
    }
    default:
      throw new Error(`No migration path from save version ${raw.version} to ${SAVE_VERSION}`);
  }
}
