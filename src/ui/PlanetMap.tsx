import type { CSSProperties } from "react";
import { SECTOR_ALPHA_TIERS } from "../sim/data";
import { TIER_ICONS, TIER_NAMES } from "./tierFlavor";

const styles = {
  map: {
    display: "flex",
    gap: 10,
    padding: "12px 20px",
    borderBottom: "1px solid var(--border)",
    overflowX: "auto" as const,
  },
  planet: (locked: boolean, docked: boolean): CSSProperties => ({
    flexShrink: 0,
    width: 88,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    padding: "8px 6px",
    borderRadius: 10,
    border: docked ? "1px solid var(--cyan)" : "1px solid var(--border)",
    background: docked ? "var(--panel-alt)" : "var(--panel)",
    opacity: locked ? 0.5 : 1,
    cursor: locked || docked ? "default" : "pointer",
  }),
  icon: { fontSize: 20 },
  name: { fontSize: 11, textAlign: "center" as const },
  badge: { fontSize: 10, color: "var(--cyan)" },
};

interface PlanetMapProps {
  dockedTierNumber: number;
  highestPlanetUnlocked: number;
  onDock: (planetNumber: number) => void;
}

export function PlanetMap({ dockedTierNumber, highestPlanetUnlocked, onDock }: PlanetMapProps) {
  return (
    <div style={styles.map}>
      {SECTOR_ALPHA_TIERS.map((_tier, i) => {
        const planetNumber = i + 1;
        const locked = planetNumber > highestPlanetUnlocked;
        const docked = planetNumber === dockedTierNumber;
        return (
          <div
            key={planetNumber}
            className="mono"
            style={styles.planet(locked, docked)}
            onClick={!locked && !docked ? () => onDock(planetNumber) : undefined}
          >
            <div style={styles.icon}>{locked ? "🔒" : TIER_ICONS[i]}</div>
            <div style={styles.name}>{locked ? "???" : TIER_NAMES[i]}</div>
            {docked && <div style={styles.badge}>🚀 docked</div>}
          </div>
        );
      })}
    </div>
  );
}
