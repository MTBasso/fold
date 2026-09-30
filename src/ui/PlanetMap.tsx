import { Fragment, type CSSProperties } from "react";
import { PLANET_RESOURCES, SECTOR_ALPHA_TIERS } from "../sim/data";
import type { RunSaveState } from "../sim/types";
import { fmt } from "./format";
import { PLANET_FLAVOR } from "./planetFlavor";
import { PLANET_ICONS, TIER_NAMES } from "./tierFlavor";

// Position of each body as a percentage of the field's own bounding box, so the layout
// reflows with the container instead of clustering or clipping at fixed pixel offsets.
const SUN_POSITION = { left: 8, top: 50 };
const PLANET_POSITIONS = [
  { left: 20, top: 35 },
  { left: 36, top: 68 },
  { left: 52, top: 28 },
  { left: 66, top: 72 },
  { left: 80, top: 24 },
  { left: 92, top: 76 },
];

const styles = {
  field: {
    position: "relative" as const,
    flex: 1,
    minHeight: 0,
    overflow: "hidden",
  },
  sun: (): CSSProperties => ({
    position: "absolute",
    left: `${SUN_POSITION.left}%`,
    top: `${SUN_POSITION.top}%`,
    transform: "translate(-50%, -50%)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    fontSize: 28,
  }),
  orbit: (i: number): CSSProperties => {
    const position = PLANET_POSITIONS[i]!;
    return {
      position: "absolute",
      left: `${position.left}%`,
      top: `${position.top}%`,
      transform: "translate(-50%, -50%)",
    };
  },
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
  dockedStrip: {
    display: "flex",
    flexWrap: "wrap" as const,
    alignItems: "center",
    gap: 12,
    padding: "10px 20px",
    borderTop: "1px solid var(--border)",
    background: "var(--panel)",
  },
  dockedName: { fontSize: 13, fontWeight: 700, flexShrink: 0 },
  dockedDescription: { fontSize: 11, color: "var(--text-dim)", flex: "1 1 200px", minWidth: 0 },
  dockedRate: { fontSize: 11, flexShrink: 0 },
};

interface PlanetMapProps {
  dockedTierNumber: number;
  highestPlanetUnlocked: number;
  planetResourcesOwned: RunSaveState["planetResourcesOwned"];
  onDock: (planetNumber: number) => void;
}

export function PlanetMap({ dockedTierNumber, highestPlanetUnlocked, planetResourcesOwned, onDock }: PlanetMapProps) {
  const dockedIndex = dockedTierNumber - 1;
  const dockedResource = PLANET_RESOURCES[dockedIndex];
  const dockedFlavor = dockedResource && PLANET_FLAVOR[dockedResource.id];

  return (
    <Fragment>
      <div style={styles.field}>
        <div style={styles.sun()} title="Sector Alpha">
          ☀️
        </div>
        {SECTOR_ALPHA_TIERS.map((_tier, i) => {
          const planetNumber = i + 1;
          const locked = planetNumber > highestPlanetUnlocked;
          const docked = planetNumber === dockedTierNumber;
          const resource = PLANET_RESOURCES[i];
          const flavor = resource && PLANET_FLAVOR[resource.id];
          return (
            <div key={planetNumber} style={styles.orbit(i)}>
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
      {dockedResource && dockedFlavor && (
        <div className="mono" style={styles.dockedStrip}>
          <span style={styles.dockedName}>{dockedFlavor.name}</span>
          <span style={styles.dockedDescription}>{dockedFlavor.description}</span>
          <span style={styles.dockedRate} className="rate-figure">
            +{fmt(dockedResource.gatherPerTick)} {dockedResource.name}/s
          </span>
        </div>
      )}
    </Fragment>
  );
}
