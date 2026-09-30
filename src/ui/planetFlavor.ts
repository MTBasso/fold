// Cosmetic flavor only — names/descriptions, not mechanics. Mirrors upgradeFlavor.ts's
// convention: PlanetResourceConfig in src/sim/types.ts stays untouched. Keyed by
// PLANET_RESOURCES' id (data.ts) rather than Tier number — the plan's Q1/Q3
// decouple a Planet's identity from "the Tier it happens to sit under."
export const PLANET_FLAVOR: Record<string, { name: string; description: string }> = {
  "alpha-ore": {
    name: "Kessel's Reach",
    description: "A cratered ore world, first stop for any Drone fleet worth the name.",
  },
  "beta-crystal": {
    name: "Vesper Belt",
    description: "A crystal-studded asteroid field that shreds Mining Rig drill heads if you linger too long.",
  },
  "gamma-gas": {
    name: "Nimbus Expanse",
    description: "A gas giant wreathed in refinable vapor, skimmed rather than mined.",
  },
  "delta-alloy": {
    name: "Cindermoor",
    description: "A volcanic forge-world whose alloy veins run molten near the surface.",
  },
  "epsilon-isotope": {
    name: "Halcyon Drift",
    description: "A derelict orbital field leaking rare isotopes from its wreckage.",
  },
  "zeta-core": {
    name: "The Umbral Core",
    description: "A collapsed stellar remnant at the edge of Sector Alpha, barely holding itself together.",
  },
};
