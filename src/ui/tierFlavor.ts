// Cosmetic flavor only — names/icons, not mechanics. Carried forward from the
// accepted prototype (ticket 06); no ticket locks these, CONTEXT.md's vocabulary
// only defines "Tier" generically.
export const TIER_NAMES = ["Drone", "Mining Rig", "Refinery", "Smelter", "Orbital Array", "Singularity Forge"];
export const TIER_ICONS = ["🛰️", "⛏️", "🏭", "🔥", "🛰️", "🌀"];

/**
 * Planet identities for the orbit map — distinct from TIER_ICONS, which are the
 * Module icons shown in the Sidebar/card list. One planet per Tier, same order.
 */
export const PLANET_ICONS = ["🌑", "🪨", "🟠", "🌋", "🪐", "🌌"];

/**
 * Tier N (N>1) shows as locked in the sidebar/card list until ≥1 unit of Tier N-1
 * is owned. No ticket ever pinned this exact reveal rule for the UI — the
 * prototype used an explicitly-flagged rough placeholder — so this reuses spec
 * §3's already-locked Upgrade unlock gate (≥1-owned of the relevant Tier) rather
 * than inventing a new threshold.
 */
export function isTierUnlocked(tierNumber: number, modulesOwned: readonly number[]): boolean {
  if (tierNumber === 1) return true;
  return (modulesOwned[tierNumber - 2] ?? 0) >= 1;
}
