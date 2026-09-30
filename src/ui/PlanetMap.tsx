import type { CSSProperties } from "react";
import { PLANET_RESOURCES, SECTOR_ALPHA_TIERS } from "../sim/data";
import type { RunSaveState } from "../sim/types";
import { fmt } from "./format";
import { PLANET_FLAVOR } from "./planetFlavor";
import { PLANET_ICONS, TIER_NAMES } from "./tierFlavor";

const styles = {
  map: {
    display: "flex",
    alignItems: "flex-end",
    gap: 10,
    padding: "16px 20px",
    borderBottom: "1px solid var(--border)",
    overflowX: "auto" as const,
  },
  sun: {
    flexShrink: 0,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    fontSize: 28,
  },
  orbit: (distance: number): CSSProperties => ({
    flexShrink: 0,
    marginLeft: distance,
  }),
  planet: (locked: boolean, docked: boolean): CSSProperties => ({
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    width: 88,
    padding: "8px 6px",
    borderRadius: 10,
    border: docked ? "1px solid var(--cyan)" : "1px solid var(--border)",
    background: docked ? "var(--panel-alt)" : "var(--panel)",
    opacity: locked ? 0.35 : 1,
    filter: locked ? "grayscale(1)" : "none",
    cursor: locked || docked ? "default" : "pointer",
  }),
  icon: { fontSize: 20 },
  name: { fontSize: 11, textAlign: "center" as const },
  rate: { fontSize: 10 },
};

interface PlanetMapProps {
  dockedTierNumber: number;
  highestPlanetUnlocked: number;
  planetResourcesOwned: RunSaveState["planetResourcesOwned"];
  onDock: (planetNumber: number) => void;
}

export function PlanetMap({ dockedTierNumber, highestPlanetUnlocked, planetResourcesOwned, onDock }: PlanetMapProps) {
  return (
    <div style={styles.map}>
      <div style={styles.sun} title="Sector Alpha">
        ☀️
      </div>
      {SECTOR_ALPHA_TIERS.map((_tier, i) => {
        const planetNumber = i + 1;
        const locked = planetNumber > highestPlanetUnlocked;
        const docked = planetNumber === dockedTierNumber;
        const resource = PLANET_RESOURCES[i];
        const flavor = resource && PLANET_FLAVOR[resource.id];
        return (
          <div key={planetNumber} style={styles.orbit(i * 10)}>
            <div
              className="mono"
              style={styles.planet(locked, docked)}
              title={locked ? `Own 1+ ${TIER_NAMES[i - 1]} to reveal` : flavor?.description}
              onClick={!locked && !docked ? () => onDock(planetNumber) : undefined}
            >
              <div style={styles.icon}>{PLANET_ICONS[i]}</div>
              <div style={styles.name}>{locked ? "???" : (flavor?.name ?? TIER_NAMES[i])}</div>
              {!locked && resource && (
                <div style={styles.rate} className="rate-figure">
                  {fmt(planetResourcesOwned[i] ?? 0)} {resource.name}
                  {docked && ` (+${fmt(resource.gatherPerTick)}/s)`}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
