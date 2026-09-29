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
    generatorsOwned: [0, 0, 0, 0, 0, 0],
    upgradesOwned: [],
    lastTickAtMs: nowMs,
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
 * No transform exists yet — there's only ever been version 1 — so any mismatch is
 * an unhandled version for now. Add a `case N:` per new version once one exists.
 */
export function migrateEnvelope(raw: UnknownSaveEnvelope): SaveEnvelope {
  if (raw.version === SAVE_VERSION) {
    return raw as SaveEnvelope;
  }
  switch (raw.version) {
    default:
      throw new Error(`No migration path from save version ${raw.version} to ${SAVE_VERSION}`);
  }
}
