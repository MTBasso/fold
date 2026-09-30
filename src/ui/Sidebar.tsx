import { UPGRADE_ROSTER } from "../sim/data";
import { canPurchaseUpgrade } from "../sim/upgrades";
import type { RunSaveState } from "../sim/types";
import { TIER_ICONS } from "./tierFlavor";
import { UPGRADE_FLAVOR } from "./upgradeFlavor";

const styles = {
  sidebar: {
    width: 210,
    flexShrink: 0,
    background: "var(--panel-alt)",
    borderRight: "1px solid var(--border)",
    padding: "12px 0",
    overflowY: "auto" as const,
  },
  sectorLabel: {
    padding: "0 14px 10px",
    fontSize: 11,
    color: "var(--text-dim)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.08em",
  },
  row: {
    padding: "10px 14px",
    display: "flex",
    flexDirection: "column" as const,
    gap: 6,
    borderTop: "1px solid var(--border)",
  },
  head: { display: "flex", alignItems: "center", gap: 8 },
  icon: {
    width: 26,
    height: 26,
    borderRadius: 6,
    background: "var(--panel)",
    border: "1px solid var(--border)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
    flexShrink: 0,
  },
  name: { fontSize: 13, fontWeight: 600, color: "var(--text)" },
  description: { fontSize: 11, color: "var(--text-dim)" },
  buy: {
    background: "none",
    border: "1px solid var(--magenta)",
    color: "var(--magenta)",
    borderRadius: 6,
    padding: "4px 8px",
    fontSize: 11,
  },
  buyDisabled: { borderColor: "var(--border)", color: "var(--text-dim)" },
  owned: { fontSize: 11, color: "var(--cyan)" },
  locked: { fontSize: 11, color: "var(--text-dim)", fontStyle: "italic" as const },
};

interface SidebarProps {
  run: RunSaveState;
  onBuyUpgrade: (upgradeId: string) => void;
}

export function Sidebar({ run, onBuyUpgrade }: SidebarProps) {
  return (
    <div style={styles.sidebar}>
      <div style={styles.sectorLabel}>Mothership Upgrades</div>
      {UPGRADE_ROSTER.map((upgrade) => {
        const flavor = UPGRADE_FLAVOR[upgrade.id];
        const owned = run.upgradesOwned.includes(upgrade.id);
        const error = canPurchaseUpgrade(run, upgrade.id);
        const buyable = !owned && error === null;
        const locked = !owned && error === "locked";
        const effect = upgrade.effect;
        const icon = effect.kind !== "startingCredits" && effect.tierScope !== "all" ? TIER_ICONS[effect.tierScope - 1] : "🛠️";

        return (
          <div key={upgrade.id} style={styles.row}>
            <div style={styles.head}>
              <div style={styles.icon}>{icon}</div>
              <div style={styles.name}>{flavor?.name ?? upgrade.id}</div>
            </div>
            <div style={styles.description}>{flavor?.description}</div>
            {owned ? (
              <span style={styles.owned}>installed</span>
            ) : locked ? (
              <span style={styles.locked}>locked</span>
            ) : (
              <button
                style={buyable ? styles.buy : { ...styles.buy, ...styles.buyDisabled }}
                disabled={!buyable}
                onClick={() => onBuyUpgrade(upgrade.id)}
              >
                Install for {upgrade.costCredits} CR
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
