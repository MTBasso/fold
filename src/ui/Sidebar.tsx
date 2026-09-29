import type { CSSProperties } from "react";
import { SECTOR_ALPHA_TIERS } from "../sim/data";
import type { RunSaveState } from "../sim/types";
import { isTierUnlocked, TIER_ICONS, TIER_NAMES } from "./tierFlavor";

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
  row: (locked: boolean): CSSProperties => ({
    padding: "10px 14px",
    cursor: locked ? "default" : "pointer",
    display: "flex",
    justifyContent: "space-between",
    fontSize: 13,
    color: locked ? "var(--text-dim)" : "var(--text)",
    opacity: locked ? 0.5 : 1,
  }),
};

interface SidebarProps {
  generatorsOwned: RunSaveState["generatorsOwned"];
  onSelectTier: (tierNumber: number) => void;
}

export function Sidebar({ generatorsOwned, onSelectTier }: SidebarProps) {
  return (
    <div style={styles.sidebar}>
      <div style={styles.sectorLabel}>Sector Alpha</div>
      {SECTOR_ALPHA_TIERS.map((_tier, i) => {
        const tierNumber = i + 1;
        const unlocked = isTierUnlocked(tierNumber, generatorsOwned);
        return (
          <div
            key={tierNumber}
            className="mono"
            style={styles.row(!unlocked)}
            onClick={unlocked ? () => onSelectTier(tierNumber) : undefined}
          >
            <span>{unlocked ? `${TIER_ICONS[i]} ${TIER_NAMES[i]}` : "🔒 ???"}</span>
            <span style={{ color: "var(--text-dim)" }}>{unlocked ? generatorsOwned[i] : ""}</span>
          </div>
        );
      })}
    </div>
  );
}
