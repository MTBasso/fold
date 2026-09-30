// The engine layer: owns the clock and drives src/sim's pure functions. Nothing in
// here is pure — Date.now()/setInterval/idb-keyval belong here specifically because
// src/sim is not allowed to have them (see tickEngine.ts's header comment).

import { create } from "zustand";
import { loadGame, saveGame } from "./persist/saveGame";
import { SECTOR_ALPHA_TIERS } from "./sim/data";
import { collectActiveEffects, effectiveBaseCost, nextUnitCost } from "./sim/economy";
import { applyFold, canFold } from "./sim/fold";
import { canPurchaseMetaUpgrade, purchaseMetaUpgrade } from "./sim/metaUpgrades";
import { applyOfflineProgress, type OfflineProgressResult } from "./sim/offlineProgress";
import { dockAt, recomputeHighestPlanetUnlocked } from "./sim/planets";
import { createDefaultMetaState, createDefaultRunState } from "./sim/save";
import { advanceTicks } from "./sim/tickEngine";
import { canPurchaseUpgrade, purchaseUpgrade } from "./sim/upgrades";
import type { MetaSaveState, RunSaveState, UpgradeEffect } from "./sim/types";

/** How often the engine loop fires. Independent of the 1s Tick — advanceTicks carries any sub-Tick remainder forward. */
const ENGINE_LOOP_MS = 200;
/** How often the in-memory state is flushed to idb-keyval. Ticks every 1s but don't need saving that often. */
const AUTOSAVE_MS = 5_000;

export function nextUnitCostFor(run: RunSaveState, tierNumber: number, activeEffects: readonly UpgradeEffect[]): number {
  const tier = SECTOR_ALPHA_TIERS[tierNumber - 1];
  if (!tier) throw new Error(`Unknown Tier ${tierNumber}`);
  const effectiveBase = effectiveBaseCost(tierNumber, tier.baseCost, activeEffects);
  return nextUnitCost(effectiveBase, run.modulesOwned[tierNumber - 1] ?? 0);
}

interface FoldStore {
  run: RunSaveState;
  meta: MetaSaveState;
  engineRunning: boolean;
  loaded: boolean;
  /** Set once, right after load, if there was real offline progress to report — spec §6's "while you were away" summary. Cleared by dismissOfflineProgressNotice. */
  offlineProgressNotice: OfflineProgressResult | null;

  loadFromDisk: () => Promise<void>;
  dismissOfflineProgressNotice: () => void;
  saveNow: () => Promise<void>;

  startEngine: () => void;
  stopEngine: () => void;

  buyModule: (tierNumber: number) => void;
  armTier: (tierNumber: number) => void;
  dock: (planetNumber: number) => void;
  buyUpgrade: (upgradeId: string) => void;
  buyMetaUpgrade: (upgradeId: string) => void;
  fold: () => void;
}

let tickIntervalId: ReturnType<typeof setInterval> | null = null;
let autosaveIntervalId: ReturnType<typeof setInterval> | null = null;

export const useFoldStore = create<FoldStore>((set, get) => ({
  run: createDefaultRunState(Date.now()),
  meta: createDefaultMetaState(),
  engineRunning: false,
  loaded: false,
  offlineProgressNotice: null,

  loadFromDisk: async () => {
    const nowMs = Date.now();
    const { run: loadedRun, meta: loadedMeta } = await loadGame(nowMs);
    const activeEffects = collectActiveEffects(loadedRun.upgradesOwned, loadedMeta.metaUpgradesOwned);
    const { run, result } = applyOfflineProgress(loadedRun, activeEffects, nowMs);
    set({
      run,
      meta: loadedMeta,
      loaded: true,
      offlineProgressNotice: result.elapsedTicks > 0 ? result : null,
    });
  },

  dismissOfflineProgressNotice: () => set({ offlineProgressNotice: null }),

  saveNow: async () => {
    const { run, meta } = get();
    await saveGame(run, meta);
  },

  startEngine: () => {
    if (tickIntervalId === null) {
      tickIntervalId = setInterval(() => {
        const { run, meta } = get();
        const activeEffects = collectActiveEffects(run.upgradesOwned, meta.metaUpgradesOwned);
        const { run: nextRun } = advanceTicks(run, activeEffects, Date.now());
        if (nextRun !== run) set({ run: nextRun });
      }, ENGINE_LOOP_MS);
    }
    if (autosaveIntervalId === null) {
      autosaveIntervalId = setInterval(() => {
        const { run, meta } = get();
        void saveGame(run, meta);
      }, AUTOSAVE_MS);
    }
    set({ engineRunning: true });
  },

  stopEngine: () => {
    if (tickIntervalId !== null) {
      clearInterval(tickIntervalId);
      tickIntervalId = null;
    }
    if (autosaveIntervalId !== null) {
      clearInterval(autosaveIntervalId);
      autosaveIntervalId = null;
    }
    set({ engineRunning: false });
  },

  buyModule: (tierNumber) => {
    const { run, meta } = get();
    const tierIndex = tierNumber - 1;
    const owned = run.modulesOwned[tierIndex] ?? 0;
    const activeEffects = collectActiveEffects(run.upgradesOwned, meta.metaUpgradesOwned);
    const cost = nextUnitCostFor(run, tierNumber, activeEffects);
    if (run.credits < cost) return;
    const modulesOwned = [...run.modulesOwned] as RunSaveState["modulesOwned"];
    modulesOwned[tierIndex] = owned + 1;
    const nextRun = { ...run, credits: run.credits - cost, modulesOwned };
    set({ run: { ...nextRun, highestPlanetUnlocked: recomputeHighestPlanetUnlocked(nextRun) } });
  },

  /** One click arms an owned Tier for its next production cycle (single-use — see types.ts's armedTiers doc) — a no-op if already armed or not owned. */
  armTier: (tierNumber) => {
    const { run } = get();
    const tierIndex = tierNumber - 1;
    if ((run.modulesOwned[tierIndex] ?? 0) === 0 || run.armedTiers[tierIndex]) return;
    const armedTiers = [...run.armedTiers] as RunSaveState["armedTiers"];
    armedTiers[tierIndex] = true;
    set({ run: { ...run, armedTiers } });
  },

  dock: (planetNumber) => {
    const { run } = get();
    set({ run: dockAt(run, planetNumber) });
  },

  buyUpgrade: (upgradeId) => {
    const { run } = get();
    if (canPurchaseUpgrade(run, upgradeId) !== null) return;
    set({ run: purchaseUpgrade(run, upgradeId) });
  },

  buyMetaUpgrade: (upgradeId) => {
    const { meta } = get();
    if (canPurchaseMetaUpgrade(meta, upgradeId) !== null) return;
    set({ meta: purchaseMetaUpgrade(meta, upgradeId) });
  },

  fold: () => {
    const { run, meta } = get();
    if (!canFold(run)) return;
    const result = applyFold(run, meta, Date.now());
    set({ run: result.run, meta: result.meta });
    void saveGame(result.run, result.meta); // Folding is a big enough moment to save immediately, not wait for the next autosave tick.
  },
}));
