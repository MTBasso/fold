import { useState, type KeyboardEvent } from "react";
import { PLANET_RESOURCES, UPGRADE_ROSTER } from "../sim/data";
import { canPurchaseUpgrade } from "../sim/upgrades";
import type { RunSaveState } from "../sim/types";
import { fmt } from "./format";
import { isTierUnlocked, TIER_ICONS, TIER_NAMES } from "./tierFlavor";
import { UPGRADE_FLAVOR } from "./upgradeFlavor";

const styles = {
  sidebar: {
    width: 210,
    flexShrink: 0,
    background: "var(--panel-alt)",
    borderRight: "1px solid var(--border)",
    display: "flex",
    flexDirection: "column" as const,
  },
  tabs: { display: "flex", borderBottom: "1px solid var(--border)" },
  tab: (active: boolean) => ({
    flex: 1,
    padding: "10px 0",
    textAlign: "center" as const,
    fontSize: 12,
    fontWeight: 600,
    color: active ? "var(--text)" : "var(--text-dim)",
    background: active ? "var(--panel)" : "transparent",
    borderBottom: active ? "2px solid var(--cyan)" : "2px solid transparent",
    cursor: "pointer",
  }),
  list: { overflowY: "auto" as const, padding: "12px 0" },
  row: {
    padding: "10px 14px",
    display: "flex",
    flexDirection: "column" as const,
    gap: 6,
    borderTop: "1px solid var(--border)",
  },
  head: { display: "flex", alignItems: "center", gap: 8 },
  dockedBadge: { marginLeft: "auto", fontSize: 9, fontWeight: 700, letterSpacing: "0.04em", color: "var(--cyan)" },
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
  detailRow: { display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-dim)" },
  cycleWrap: { position: "relative" as const, paddingTop: 12 },
  cycleTrack: {
    height: 4,
    borderRadius: 2,
    background: "var(--panel)",
    overflow: "hidden" as const,
  },
  cycleTrackIdle: { height: 4, borderRadius: 2, border: "1px solid var(--border)" },
  cycleFill: { height: "100%", background: "var(--cyan)", transition: "width 150ms linear" },
  cycleFillAutomated: { height: "100%", background: "var(--magenta)", transition: "width 150ms linear" },
  autoLabel: {
    position: "absolute" as const,
    left: 0,
    top: 0,
    fontSize: 9,
    fontWeight: 700,
    letterSpacing: "0.04em",
    color: "var(--magenta)",
  },
  buy: {
    background: "var(--cyan)",
    color: "#04211c",
    border: "none",
    borderRadius: 6,
    padding: "6px 8px",
    fontWeight: 600,
    fontSize: 12,
  },
  buyMagenta: {
    background: "none",
    border: "1px solid var(--magenta)",
    color: "var(--magenta)",
    borderRadius: 6,
    padding: "4px 8px",
    fontSize: 11,
  },
  buyDisabled: { background: "var(--panel)", color: "var(--text-dim)" },
  buyDisabledMagenta: { borderColor: "var(--border)", color: "var(--text-dim)" },
  owned: { fontSize: 11, color: "var(--cyan)" },
  locked: { fontSize: 11, color: "var(--text-dim)", fontStyle: "italic" as const },
};

export interface ModuleRow {
  tierNumber: number;
  owned: number;
  nextCost: number;
  contribution: number;
  cycleProgress: number;
  cycleLengthTicks: number;
  isDocked: boolean;
  affordable: boolean;
  /** Whether this Tier has been armed by a click — see types.ts's armedTiers doc. */
  armed: boolean;
  /** Owns this Tier's `autoProduce` Upgrade (step 2) — never needs (re-)arming. */
  automated: boolean;
  /** owned > 0 && (armed || automated) — a Tier only earns Credits while this is true (F1b/F3b). */
  producing: boolean;
}

interface SidebarProps {
  run: RunSaveState;
  moduleRows: readonly ModuleRow[];
  onBuyModule: (tierNumber: number) => void;
  onArmTier: (tierNumber: number) => void;
  onBuyUpgrade: (upgradeId: string) => void;
}

export function Sidebar({ run, moduleRows, onBuyModule, onArmTier, onBuyUpgrade }: SidebarProps) {
  const [tab, setTab] = useState<"modules" | "upgrades">("modules");

  return (
    <div style={styles.sidebar}>
      <div style={styles.tabs}>
        <div style={styles.tab(tab === "modules")} onClick={() => setTab("modules")}>
          Modules
        </div>
        <div style={styles.tab(tab === "upgrades")} onClick={() => setTab("upgrades")}>
          Upgrades
        </div>
      </div>
      <div style={styles.list}>
        {tab === "modules"
          ? moduleRows.map((row) => {
              const i = row.tierNumber - 1;
              if (!isTierUnlocked(row.tierNumber, run.modulesOwned)) return null;
              const idleInteractive = row.owned > 0 && !row.armed && !row.automated;
              const handleArmKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onArmTier(row.tierNumber);
                }
              };
              return (
                <div
                  key={row.tierNumber}
                  style={styles.row}
                  className={idleInteractive ? "tier-row-idle" : undefined}
                  role={idleInteractive ? "button" : undefined}
                  tabIndex={idleInteractive ? 0 : undefined}
                  onClick={idleInteractive ? () => onArmTier(row.tierNumber) : undefined}
                  onKeyDown={idleInteractive ? handleArmKeyDown : undefined}
                >
                  <div style={styles.head}>
                    <div style={styles.icon}>{TIER_ICONS[i]}</div>
                    <div style={styles.name}>{TIER_NAMES[i]}</div>
                    {row.isDocked && <div style={styles.dockedBadge}>DOCKED</div>}
                  </div>
                  <div className="mono" style={styles.detailRow}>
                    <span>Owned</span>
                    <span>{row.owned}</span>
                  </div>
                  <div className="mono" style={styles.detailRow}>
                    <span>Next unit</span>
                    <span>{fmt(row.nextCost)} CR</span>
                  </div>
                  <div className="mono rate-figure" style={styles.detailRow}>
                    <span>Contribution</span>
                    <span>{fmt(row.contribution)}/s</span>
                  </div>
                  {row.owned > 0 && row.producing && (
                    <div style={row.automated ? styles.cycleWrap : undefined}>
                      {row.automated && <span style={styles.autoLabel}>AUTO</span>}
                      <div style={styles.cycleTrack}>
                        {row.automated && row.cycleLengthTicks === 1 ? (
                          <div className="cycle-fill-stripe" />
                        ) : (
                          <div
                            style={{
                              ...(row.automated ? styles.cycleFillAutomated : styles.cycleFill),
                              width: `${Math.min(1, row.cycleProgress) * 100}%`,
                            }}
                          />
                        )}
                      </div>
                    </div>
                  )}
                  {row.owned > 0 && !row.producing && <div style={styles.cycleTrackIdle} />}
                  <button
                    style={row.affordable ? styles.buy : { ...styles.buy, ...styles.buyDisabled }}
                    disabled={!row.affordable}
                    onClick={(e) => {
                      e.stopPropagation();
                      onBuyModule(row.tierNumber);
                    }}
                  >
                    Buy for {fmt(row.nextCost)}
                  </button>
                </div>
              );
            })
          : UPGRADE_ROSTER.map((upgrade) => {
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
                      style={buyable ? styles.buyMagenta : { ...styles.buyMagenta, ...styles.buyDisabledMagenta }}
                      disabled={!buyable}
                      onClick={() => onBuyUpgrade(upgrade.id)}
                    >
                      {upgrade.cost.kind === "planetResource"
                        ? `Install for ${upgrade.cost.amount} ${PLANET_RESOURCES[upgrade.cost.tierScope - 1]?.name ?? "resource"}`
                        : `Install for ${upgrade.cost.amount} CR`}
                    </button>
                  )}
                </div>
              );
            })}
      </div>
    </div>
  );
}
