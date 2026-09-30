import { META_UPGRADE_ROSTER } from "../sim/data";
import { canPurchaseMetaUpgrade } from "../sim/metaUpgrades";
import type { MetaSaveState } from "../sim/types";
import { META_UPGRADE_FLAVOR } from "./upgradeFlavor";

const styles = {
  overlay: {
    position: "fixed" as const,
    inset: 16,
    background: "var(--bg)",
    border: "1px solid var(--magenta)",
    borderRadius: 14,
    padding: 32,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    textAlign: "center" as const,
    zIndex: 20,
  },
  shardBig: { fontSize: 48, color: "var(--magenta)" },
  confirm: {
    background: "var(--magenta)",
    color: "#180a24",
    border: "none",
    borderRadius: 8,
    padding: "12px 24px",
    fontFamily: "var(--font-display)",
    fontSize: 13,
    letterSpacing: "0.08em",
  },
  cancel: {
    background: "none",
    border: "1px solid var(--border)",
    color: "var(--text-dim)",
    borderRadius: 8,
    padding: "10px 20px",
  },
  metaList: { display: "flex", flexDirection: "column" as const, gap: 8, minWidth: 280 },
  metaRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    background: "var(--panel)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    padding: "8px 12px",
    fontSize: 13,
  },
  metaText: { display: "flex", flexDirection: "column" as const, gap: 2, textAlign: "left" as const },
  metaName: { fontFamily: "var(--font-display)", fontSize: 12, letterSpacing: "0.04em" },
  metaDescription: { fontSize: 11, color: "var(--text-dim)" },
  metaBuy: {
    background: "none",
    border: "1px solid var(--magenta)",
    color: "var(--magenta)",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 11,
  },
};

interface FoldOverlayProps {
  shardsIfFoldNow: number;
  canFold: boolean;
  meta: MetaSaveState;
  onConfirm: () => void;
  onCancel: () => void;
  onBuyMetaUpgrade: (id: string) => void;
}

export function FoldOverlay({ shardsIfFoldNow, canFold, meta, onConfirm, onCancel, onBuyMetaUpgrade }: FoldOverlayProps) {
  return (
    <div style={styles.overlay}>
      <div className="display">FOLD SPACE — RESET RUN</div>
      <div>
        <div style={{ fontSize: 12, color: "var(--text-dim)" }}>SINGULARITY SHARDS EARNED</div>
        <div className="mono" style={styles.shardBig}>
          {shardsIfFoldNow}
        </div>
      </div>

      <div style={styles.metaList}>
        <div style={{ fontSize: 11, color: "var(--text-dim)", textAlign: "left" }}>
          Owned Shards: {meta.singularityShards} — spend on Meta-Upgrades (permanent, survive every future Fold)
        </div>
        {META_UPGRADE_ROSTER.map((upgrade) => {
          const flavor = META_UPGRADE_FLAVOR[upgrade.id];
          const owned = meta.metaUpgradesOwned.includes(upgrade.id);
          const error = canPurchaseMetaUpgrade(meta, upgrade.id);
          return (
            <div key={upgrade.id} style={styles.metaRow}>
              <div style={styles.metaText}>
                <div style={styles.metaName}>
                  {flavor?.name ?? upgrade.id} ({upgrade.costShards} Shard)
                </div>
                <div style={styles.metaDescription}>{flavor?.description}</div>
              </div>
              {owned ? (
                <span style={{ color: "var(--cyan)" }}>owned</span>
              ) : (
                <button style={styles.metaBuy} disabled={error !== null} onClick={() => onBuyMetaUpgrade(upgrade.id)}>
                  Buy
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 12 }}>
        <button style={styles.cancel} onClick={onCancel}>
          Cancel
        </button>
        <button style={styles.confirm} disabled={!canFold} onClick={onConfirm}>
          Confirm Fold
        </button>
      </div>
    </div>
  );
}
