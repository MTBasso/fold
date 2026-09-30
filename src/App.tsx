import { useEffect, useState } from "react";
import { SECTOR_ALPHA_TIERS } from "./sim/data";
import { shardsIfFoldNow, canFold } from "./sim/fold";
import { nextUnitCostFor, useFoldStore } from "./store";
import { collectActiveEffects, cycleSpeedMultiplier, effectiveCycleLength, effectivePlanetMultiplier, effectiveUnitYield, totalRatePerSecond } from "./sim/economy";
import { Sidebar, type ModuleRow } from "./ui/Sidebar";
import { PlanetMap } from "./ui/PlanetMap";
import { TopBar } from "./ui/TopBar";
import { FoldOverlay } from "./ui/FoldOverlay";

const styles = {
  root: {
    display: "flex",
    flexDirection: "column" as const,
    height: "100vh",
  },
  body: {
    flex: 1,
    display: "flex",
    minHeight: 0,
  },
  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    minWidth: 0,
  },
  notice: { background: "var(--panel-alt)", border: "1px solid var(--cyan)", padding: "8px 20px", fontSize: 13 },
};

export default function App() {
  const {
    run,
    meta,
    loaded,
    offlineProgressNotice,
    loadFromDisk,
    dismissOfflineProgressNotice,
    saveNow,
    startEngine,
    stopEngine,
    buyModule,
    armTier,
    buyUpgrade,
    dock,
    buyMetaUpgrade,
    fold,
  } = useFoldStore();

  const [foldOpen, setFoldOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadFromDisk().then(() => {
      if (!cancelled) startEngine();
    });
    return () => {
      cancelled = true;
      stopEngine();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handler = () => void saveNow();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saveNow]);

  if (!loaded) {
    return <p style={{ fontFamily: "var(--font-body)", padding: 16, color: "var(--text)" }}>Loading save…</p>;
  }

  const activeEffects = collectActiveEffects(run.upgradesOwned, meta.metaUpgradesOwned);
  const dockedTier = SECTOR_ALPHA_TIERS[run.dockedTierNumber - 1];
  const ratePerSecond = totalRatePerSecond(run.modulesOwned, run.dockedTierNumber, activeEffects, run.armedTiers);
  const dockedRatePerSecond =
    dockedTier && run.armedTiers[run.dockedTierNumber - 1]
      ? (run.modulesOwned[run.dockedTierNumber - 1] ?? 0) *
        effectiveUnitYield(run.dockedTierNumber, dockedTier.unitYield, activeEffects) *
        effectivePlanetMultiplier(dockedTier, true)
      : 0;

  const handleConfirmFold = () => {
    fold();
    setFoldOpen(false);
  };

  const moduleRows: ModuleRow[] = SECTOR_ALPHA_TIERS.map((tier, i) => {
    const tierNumber = i + 1;
    const owned = run.modulesOwned[i] ?? 0;
    const armed = run.armedTiers[i] ?? false;
    const producing = owned > 0 && armed;
    const nextCost = nextUnitCostFor(run, tierNumber, activeEffects);
    const isDocked = tierNumber === run.dockedTierNumber;
    const cycleLengthTicks = effectiveCycleLength(tier.cycleLengthTicks, owned);
    return {
      tierNumber,
      owned,
      nextCost,
      contribution: producing
        ? owned * effectiveUnitYield(tierNumber, tier.unitYield, activeEffects) * effectivePlanetMultiplier(tier, isDocked) * cycleSpeedMultiplier(owned)
        : 0,
      cycleProgress: (run.cycleProgressTicks[i] ?? 0) / cycleLengthTicks,
      cycleLengthTicks,
      isDocked,
      affordable: run.credits >= nextCost,
      armed,
      producing,
    };
  });

  return (
    <div style={styles.root}>
      <TopBar credits={run.credits} ratePerSecond={ratePerSecond} onOpenFold={() => setFoldOpen(true)} />

      {offlineProgressNotice && (
        <div style={styles.notice}>
          While you were away ({offlineProgressNotice.elapsedTicks}s): +{offlineProgressNotice.creditsEarned.toFixed(1)} Credits{" "}
          <button onClick={dismissOfflineProgressNotice} style={{ marginLeft: 8 }}>
            dismiss
          </button>
        </div>
      )}

      <div style={styles.body}>
        <Sidebar run={run} moduleRows={moduleRows} onBuyModule={buyModule} onArmTier={armTier} onBuyUpgrade={buyUpgrade} />
        <div style={styles.main}>
          <PlanetMap
            dockedTierNumber={run.dockedTierNumber}
            highestPlanetUnlocked={run.highestPlanetUnlocked}
            dockedRatePerSecond={dockedRatePerSecond}
            onDock={dock}
          />
        </div>
      </div>

      {foldOpen && (
        <FoldOverlay
          shardsIfFoldNow={shardsIfFoldNow(run)}
          canFold={canFold(run)}
          meta={meta}
          onConfirm={handleConfirmFold}
          onCancel={() => setFoldOpen(false)}
          onBuyMetaUpgrade={buyMetaUpgrade}
        />
      )}
    </div>
  );
}
