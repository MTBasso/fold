import { useEffect, useState } from "react";
import { SECTOR_ALPHA_TIERS, UPGRADE_ROSTER } from "./sim/data";
import { canPurchaseUpgrade } from "./sim/upgrades";
import { shardsIfFoldNow, canFold } from "./sim/fold";
import { nextUnitCostFor, useFoldStore } from "./store";
import { collectActiveEffects, effectiveUnitYield } from "./sim/economy";
import { Sidebar } from "./ui/Sidebar";
import { GeneratorCard } from "./ui/GeneratorCard";
import { TopBar } from "./ui/TopBar";
import { FoldOverlay } from "./ui/FoldOverlay";
import { isTierUnlocked } from "./ui/tierFlavor";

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
  cards: {
    flex: 1,
    overflowY: "auto" as const,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
    gap: 12,
    padding: 20,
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
    buyGenerator,
    buyUpgrade,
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
  const ratePerSecond = run.generatorsOwned.reduce((sum, owned, i) => {
    const tier = SECTOR_ALPHA_TIERS[i];
    if (!tier) return sum;
    return sum + owned * effectiveUnitYield(i + 1, tier.unitYield, activeEffects);
  }, 0);

  const handleSelectTier = (tierNumber: number) => {
    document.getElementById(`tier-card-${tierNumber}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleConfirmFold = () => {
    fold();
    setFoldOpen(false);
  };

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
        <Sidebar generatorsOwned={run.generatorsOwned} onSelectTier={handleSelectTier} />
        <div style={styles.main}>
          <div style={styles.cards}>
            {SECTOR_ALPHA_TIERS.map((tier, i) => {
              const tierNumber = i + 1;
              if (!isTierUnlocked(tierNumber, run.generatorsOwned)) return null;

              const owned = run.generatorsOwned[i] ?? 0;
              const nextCost = nextUnitCostFor(run, tierNumber, activeEffects);
              const contribution = owned * effectiveUnitYield(tierNumber, tier.unitYield, activeEffects);
              const cycleProgress = (run.cycleProgressTicks[i] ?? 0) / tier.cycleLengthTicks;
              const upgrade = UPGRADE_ROSTER.find((u) => u.effect.kind !== "startingCredits" && u.effect.tierScope === tierNumber);

              return (
                <div key={tierNumber} id={`tier-card-${tierNumber}`}>
                  <GeneratorCard
                    tierNumber={tierNumber}
                    owned={owned}
                    nextCost={nextCost}
                    contribution={contribution}
                    cycleProgress={cycleProgress}
                    cycleLengthTicks={tier.cycleLengthTicks}
                    affordable={run.credits >= nextCost}
                    onBuy={() => buyGenerator(tierNumber)}
                    upgrade={upgrade}
                    upgradeOwned={upgrade ? run.upgradesOwned.includes(upgrade.id) : false}
                    upgradeBuyable={upgrade ? canPurchaseUpgrade(run, upgrade.id) === null : false}
                    onBuyUpgrade={() => upgrade && buyUpgrade(upgrade.id)}
                  />
                </div>
              );
            })}
          </div>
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
