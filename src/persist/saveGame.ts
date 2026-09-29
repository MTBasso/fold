import { get, set } from "idb-keyval";
import { createDefaultMetaState, createDefaultRunState, createSaveEnvelope, migrateEnvelope } from "../sim/save";
import type { MetaSaveState, RunSaveState, SaveEnvelope } from "../sim/types";

/**
 * Persistence for Fold's save — idb-keyval, same mechanism as increMon's
 * src/persist/seasonSave.ts, but deliberately not the same shape: increMon only
 * ever persists its Fold-equivalent cross-season half and discards RunState on
 * reload. Fold's Run-scoped half has to survive too (offline progress depends on
 * it), so both halves are saved together in one envelope. See
 * .scratch/fold-first-slice/issues/05-save-format-research.md.
 */
const KEY = "fold.save.v1";

export async function saveGame(run: RunSaveState, meta: MetaSaveState): Promise<void> {
  const envelope = createSaveEnvelope(run, meta);
  await set(KEY, envelope);
}

/**
 * Falls back to a fresh Run/Meta on anything unreadable or unmigratable — a
 * corrupt or unrecognized-version save shouldn't block starting the game. This is
 * the one point where migrateEnvelope's current "no migration path" throw (there's
 * only ever been version 1 — sim/save.ts's migration slot has nothing to migrate
 * from yet) gets caught rather than propagated.
 */
export async function loadGame(nowMs: number): Promise<{ run: RunSaveState; meta: MetaSaveState }> {
  try {
    const raw = await get<SaveEnvelope>(KEY);
    if (!raw) return freshSave(nowMs);
    const envelope = migrateEnvelope(raw);
    return { run: envelope.run, meta: envelope.meta };
  } catch {
    return freshSave(nowMs);
  }
}

function freshSave(nowMs: number): { run: RunSaveState; meta: MetaSaveState } {
  return { run: createDefaultRunState(nowMs), meta: createDefaultMetaState() };
}
