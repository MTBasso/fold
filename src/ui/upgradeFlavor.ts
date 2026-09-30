// Cosmetic flavor only — names/descriptions, not mechanics. Mirrors tierFlavor.ts's
// convention: UpgradeConfig/MetaUpgradeConfig in src/sim/types.ts stay untouched.
import { TIER_NAMES } from "./tierFlavor";

export const UPGRADE_FLAVOR: Record<string, { name: string; description: string }> = {
  "tier1-yield": {
    name: "Drone Yield Boost",
    description: `Overclocks the ${TIER_NAMES[0]} fleet's extraction rate.`,
  },
  "tier2-yield": {
    name: "Mining Rig Yield Boost",
    description: `Reinforces ${TIER_NAMES[1]} drill heads for a heavier haul.`,
  },
  "tier3-yield": {
    name: "Refinery Yield Boost",
    description: `Tunes the ${TIER_NAMES[2]} catalyst mix for higher throughput.`,
  },
  "tier4-yield": {
    name: "Smelter Yield Boost",
    description: `Raises the ${TIER_NAMES[3]} furnace temperature for richer output.`,
  },
  "tier5-yield": {
    name: "Orbital Array Yield Boost",
    description: `Widens the ${TIER_NAMES[4]}'s collector spread for more intake.`,
  },
  "tier6-cost": {
    name: "Singularity Forge Efficiency",
    description: `Streamlines ${TIER_NAMES[5]} construction, cutting the credits it costs.`,
  },
};

export const META_UPGRADE_FLAVOR: Record<string, { name: string; description: string }> = {
  "meta-yield-all": {
    name: "Fleet-Wide Yield Refit",
    description: "A permanent refit boosting extraction across every module on the mothership.",
  },
  "meta-cost-all": {
    name: "Fleet-Wide Procurement Refit",
    description: "A permanent refit that trims the credits every module costs to build.",
  },
  "meta-starting-credits": {
    name: "Launch Reserves Refit",
    description: "A permanent refit that stocks extra starting credits for each new run.",
  },
};
