import type { CSSProperties } from "react";
import { fmt } from "./format";
import { TIER_ICONS, TIER_NAMES } from "./tierFlavor";
import type { UpgradeConfig } from "../sim/types";

const styles: Record<string, CSSProperties> = {
  card: {
    background: "var(--panel)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: 14,
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  head: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    background: "var(--panel-alt)",
    border: "1px solid var(--border)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 16,
  },
  owned: { fontSize: 22, fontWeight: 700 },
  detailRow: { display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-dim)" },
  buy: {
    background: "var(--cyan)",
    color: "#04211c",
    border: "none",
    borderRadius: 8,
    padding: 8,
    fontWeight: 600,
    fontSize: 13,
  },
  buyDisabled: { background: "var(--panel-alt)", color: "var(--text-dim)" },
  upgradeRow: {
    marginTop: 4,
    paddingTop: 8,
    borderTop: "1px solid var(--panel-alt)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 12,
  },
  cycleTrack: {
    height: 4,
    borderRadius: 2,
    background: "var(--panel-alt)",
    overflow: "hidden",
  },
  cycleFill: {
    height: "100%",
    background: "var(--cyan)",
    transition: "width 150ms linear",
  },
  idle: { fontSize: 12, color: "var(--text-dim)", fontStyle: "italic" },
  upgradeBuy: {
    background: "none",
    border: "1px solid var(--magenta)",
    color: "var(--magenta)",
    borderRadius: 6,
    padding: "4px 8px",
    fontSize: 11,
  },
};

interface GeneratorCardProps {
  tierNumber: number;
  owned: number;
  nextCost: number;
  contribution: number;
  /** This Tier's production-cycle progress, 0 (just started) to 1 (about to pay out). */
  cycleProgress: number;
  /** This Tier's production-cycle length in Ticks (seconds), for the "Xs" label. */
  cycleLengthTicks: number;
  /** Whether the Mothership is currently Docked here — only the Docked Tier's cycle runs (spec.md §3). */
  isDocked: boolean;
  affordable: boolean;
  onBuy: () => void;
  upgrade?: UpgradeConfig | undefined;
  upgradeOwned: boolean;
  upgradeBuyable: boolean;
  onBuyUpgrade: () => void;
}

export function GeneratorCard({
  tierNumber,
  owned,
  nextCost,
  contribution,
  cycleProgress,
  cycleLengthTicks,
  isDocked,
  affordable,
  onBuy,
  upgrade,
  upgradeOwned,
  upgradeBuyable,
  onBuyUpgrade,
}: GeneratorCardProps) {
  const i = tierNumber - 1;
  return (
    <div style={styles.card}>
      <div style={styles.head}>
        <div style={styles.icon}>{TIER_ICONS[i]}</div>
        <div className="mono" style={styles.owned}>
          {owned}
        </div>
      </div>
      <div style={{ fontWeight: 600 }}>{TIER_NAMES[i]}</div>
      <div style={styles.detailRow}>
        <span>Next unit</span>
        <span className="mono">{fmt(nextCost)} CR</span>
      </div>
      <div style={styles.detailRow}>
        <span>Contribution</span>
        <span className="mono rate-figure">{fmt(isDocked ? contribution : 0)}/s</span>
      </div>
      {owned > 0 &&
        (isDocked ? (
          <>
            <div style={styles.cycleTrack}>
              <div style={{ ...styles.cycleFill, width: `${Math.min(1, cycleProgress) * 100}%` }} />
            </div>
            <div style={styles.detailRow}>
              <span>Cycle</span>
              <span className="mono">{cycleLengthTicks}s</span>
            </div>
          </>
        ) : (
          <div style={styles.idle}>idle — Dock here to produce</div>
        ))}
      <button style={affordable ? styles.buy : { ...styles.buy, ...styles.buyDisabled }} disabled={!affordable} onClick={onBuy}>
        Buy for {fmt(nextCost)}
      </button>

      {upgrade && (
        <div style={styles.upgradeRow}>
          <span>
            {upgrade.id} ({upgrade.costCredits} Cr)
          </span>
          {upgradeOwned ? (
            <span style={{ color: "var(--cyan)" }}>owned</span>
          ) : (
            <button style={styles.upgradeBuy} disabled={!upgradeBuyable} onClick={onBuyUpgrade}>
              Buy
            </button>
          )}
        </div>
      )}
    </div>
  );
}
