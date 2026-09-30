# Planets & Upgrades UI — plan

- From: docs/reviews/planets-upgrades-2026-09-30.html
- Decided: 2026-09-30

## What and why

Rebrand the Planet map and the Upgrade UI to read as landing a mothership on a planet to mine it, not a
generic list of numbers. Two problems drove this: (1) Upgrades and Meta-Upgrades render their raw internal ids
("tier1-yield", "meta-yield-all") straight to the player — there is no name/flavor data to rebrand into
mothership language at all; (2) the Planet map reuses each Tier's Module icon as its planet icon, so the map
reads as another equipment list instead of a solar system. Fixing both, plus the layout/consistency issues the
review surfaced along the way, is this plan.

## Decisions

Settled on the review page (docs/reviews/planets-upgrades-2026-09-30.html) and in the grilling round that
followed it — not re-derived here:
- Upgrade and Meta-Upgrade flavor (name + description) live in one new file, `src/ui/upgradeFlavor.ts`, keyed
  by id — `UpgradeConfig`/`MetaUpgradeConfig` in `src/sim/types.ts` stay untouched (F1c).
- Run Upgrades relocate out of `GeneratorCard` into a renamed Sidebar "Mothership Upgrades" panel, with equal
  visual weight per row (icon, name, magenta accent) — `GeneratorCard` goes back to only handling Module
  purchases (F3 note + F4b, reconciled: "Only Run Upgrades move").
- Meta-Upgrades stay exactly where they are today — inside the Fold overlay, purchase still gated behind
  opening Fold — just named/described via the same `upgradeFlavor.ts`, phrased as permanent mothership refits
  (F5b; the "always purchasable outside Fold" alternative was raised and explicitly rejected during grilling).
- The Sidebar's old per-Tier duplicate list (icon+name+owned count, scroll-to-card) is removed entirely; its
  only job going forward is the Upgrades panel above (F3 note).
- `PlanetMap.tsx`'s flat icon-chip strip becomes an orbit layout — a sun anchor plus planets placed at
  increasing distance — same 6-Tier/6-Planet model, and each planet gets its own icon/color identity instead
  of reusing its Module's icon (F2c).
- Clicking an unlocked, non-Docked planet in the orbit view docks immediately — same one-click behavior as
  today, orbit is a visual change only (grilling).
- Locked planets show a dimmed/silhouetted Module icon instead of a blank 🔒, plus a hover tooltip naming the
  specific preceding Tier's Module required to unlock (e.g. "Own 1+ Mining Rig to reveal"), computed from
  `tierFlavor.ts`'s `isTierUnlocked` rule rather than invented copy (F6 note + grilling).
- The Docked planet drops the "🚀 docked" text badge in favor of showing its live production rate; the
  cyan border + panel-alt background stay as the only other docked cue (F7b).
- 2026-09-30, mid-step-3: `GeneratorCard.tsx` and the card grid are removed entirely, not just their Buy
  button — the vertical space they occupied is what step 4's orbit map (F2c) expands into. The Sidebar
  becomes tabbed: a "Modules" tab (per-Tier icon, name, owned, next cost, contribution, cycle progress, Buy
  button — everything `GeneratorCard` did, unlocked Tiers only) alongside the "Upgrades" tab already built in
  step 3. Module purchases move from `GeneratorCard`'s `onBuy` into the Modules tab, wired the same way
  Upgrades already are.

## Status

1. Upgrade/Meta-Upgrade flavor data: merged
2. GeneratorCard drops its upgrade row: merged
3. Sidebar becomes the Mothership Upgrades panel: built on ui-planets-upgrades/step-3-sidebar-upgrades
4. PlanetMap orbit layout: not started
5. Fold overlay Meta-Upgrade naming: not started

## Steps

1. **Upgrade/Meta-Upgrade flavor data**: branch `ui-planets-upgrades/step-1-flavor-data`. Needs: none. Touches:
   new `src/ui/upgradeFlavor.ts`. Done when: it exports `UPGRADE_FLAVOR` and `META_UPGRADE_FLAVOR`
   (`Record<string, { name: string; description: string }>`) with an entry for every id in `UPGRADE_ROSTER` and
   `META_UPGRADE_ROSTER` (`src/sim/data.ts`); Run-Upgrade names read as mothership subsystem installs,
   Meta-Upgrade names read as permanent refits; file carries a short comment marking it cosmetic-only, mirroring
   `tierFlavor.ts`'s convention; `UpgradeConfig`/`MetaUpgradeConfig` in `src/sim/types.ts` are unchanged.
   Checked by: `npx tsc --noEmit`.

2. **GeneratorCard drops its upgrade row**: branch `ui-planets-upgrades/step-2-card-cleanup`. Needs: none.
   Touches: `src/ui/GeneratorCard.tsx`, `src/App.tsx`. Done when: `GeneratorCardProps` no longer has
   `upgrade`/`upgradeOwned`/`upgradeBuyable`/`onBuyUpgrade`; `App.tsx` stops passing them and stops importing
   `canPurchaseUpgrade`/`UPGRADE_ROSTER` for that purpose; each card only shows Module owned count, next cost,
   contribution, and cycle/idle state. Checked by: `npx tsc --noEmit`, `live`.

3. **Sidebar becomes the Mothership Upgrades panel**: branch `ui-planets-upgrades/step-3-sidebar-upgrades`.
   Needs: 1, 2. Touches: `src/ui/Sidebar.tsx`, `src/App.tsx`, `src/ui/GeneratorCard.tsx` (removed). Done when:
   the old per-Tier list (icon+name+owned, `onSelectTier` scroll-to-card) is gone; Sidebar is tabbed —
   "Upgrades" tab renders `UPGRADE_ROSTER`, one row per Upgrade, each showing its `UPGRADE_FLAVOR` name with
   equal visual weight to the old module-card detail rows (icon, name, magenta accent) per F4b, plus
   owned/locked/buyable state reusing `canPurchaseUpgrade`; "Modules" tab renders one row per unlocked Tier
   (icon, name, owned, next cost, contribution, cycle progress, Buy button) replacing everything
   `GeneratorCard`/the card grid did, per the 2026-09-30 mid-step decision above; `App.tsx` wires `buyUpgrade`
   and `buyModule` into Sidebar, the card grid and `GeneratorCard.tsx` are gone, and the freed vertical space is
   left for step 4's orbit map. Checked by: `npx tsc --noEmit`, `live`.

4. **PlanetMap orbit layout**: branch `ui-planets-upgrades/step-4-orbit-map`. Needs: none. Touches:
   `src/ui/PlanetMap.tsx`, `src/ui/tierFlavor.ts` (new `PLANET_ICONS`, distinct from `TIER_ICONS`), `src/App.tsx`
   (thread each Tier's live rate down for the Docked planet). Done when: planets render as an orbit — a sun
   anchor plus planets at increasing distance — using `PLANET_ICONS` instead of reusing `TIER_ICONS`; clicking
   an unlocked, non-Docked planet calls `dock` immediately; a locked planet shows a dimmed `PLANET_ICONS` glyph
   plus a hover tooltip reading "Own 1+ `{TIER_NAMES[i-1]}` to reveal"; the Docked planet shows its live
   production rate instead of the "🚀 docked" text badge, keeping the cyan border + panel-alt background as the
   only other cue. Checked by: `npx tsc --noEmit`, `live` — click through unlock progression, dock switching,
   locked-planet hover tooltip, and the Docked planet's rate display.

5. **Fold overlay Meta-Upgrade naming**: branch `ui-planets-upgrades/step-5-meta-flavor`. Needs: 1. Touches:
   `src/ui/FoldOverlay.tsx`. Done when: each Meta-Upgrade row shows its `META_UPGRADE_FLAVOR` name and
   description instead of the raw id; purchase flow and location are unchanged — still inside the Fold overlay,
   still gated behind opening Fold. Checked by: `npx tsc --noEmit`, `live`.

## Left out on purpose

- Meta-Upgrades relocating out of the Fold overlay, or becoming purchasable without opening Fold — raised and
  explicitly rejected during grilling; a real option for a later, separate ticket if wanted.
- New per-Planet fixed rigs, new resource types, lifting the 3-Meta-Upgrade cap — already out of scope per
  `docs/plans/mothership.md`'s "Left out on purpose", still out here.
- Any change to Upgrade/Meta-Upgrade costs, effects, or the pacing they were tuned against — this plan is
  visual/data-organization only, no economy changes.
