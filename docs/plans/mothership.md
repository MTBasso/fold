# Mothership — plan

- From: .scratch/solar-system-placement/spec.md
- Decided: 2026-09-30

## What and why

Sector Alpha's 6 Tiers become 6 Planets on a map. A single, Run-scoped Mothership replaces per-Tier Generator
ownership as the thing the player upgrades; it Docks at exactly one Planet at a time, and only the Docked
Planet's Tier produces Credits. Planets unlock sequentially — Planet N+1 only becomes reachable once the
Mothership is Docked at Planet N and owns ≥1 of its Module. This gives placement real mechanical weight (not a
cosmetic skin over the existing list) and opens new surface for future Meta-Upgrades to target. Full rationale,
domain vocabulary, and every settled/deferred decision: spec.md and CONTEXT.md.

## Decisions

Settled during the `mattpocock-skills:grilling` + `domain-modeling` session that produced spec.md — see that
file for the full list. Not re-derived here:
- Exclusive Docked-only production — [ADR 0001](../adr/0001-exclusive-docked-production.md).
- `Generator` retired in favor of `Module`; `Mothership`, `Planet`, `Docked` added — CONTEXT.md.
- Module purchases are **not** Docked-gated (only production is) — spec.md §1.
- Planet unlock reuses the existing ≥1-owned rule (`tierFlavor.ts:isTierUnlocked`), not a new Credits threshold
  — spec.md §1/§4.
- Mothership progression (Modules, Upgrades) is Run-scoped, resets on Fold, same as today's Upgrades — no data
  model change beyond the rename.
- 2026-09-30, step 1: the pre-existing uncommitted cycle-length-production changes (spec.md's "Before
  starting" note) were committed to `master` as their own commit before branching, per Matheus's call.
  `scripts/pacing-probe.ts` also needed the mechanical field rename (it wasn't in step 1's Touches list, but
  "every reference to the old field name is gone" required it) — its behavioral adaptation to Docked-exclusive
  production stays step 5's job, per spec.md §6.

## Status

1. Data model & save migration: merged
2. Exclusive Docked production: built on `mothership/step-2-exclusive-production`
3. Docking (`planets.ts` + store wiring): not started
4. Planet map UI: not started
5. Pacing-probe adaptation: not started

## Steps

1. **Data model & save migration**: branch `mothership/step-1-data-model`. Needs: none. Touches:
   `src/sim/types.ts`, `src/sim/data.ts`, `src/sim/save.ts`, `src/sim/save.test.ts`, and a mechanical
   `generatorsOwned` → `modulesOwned` rename (no logic change) across `src/sim/economy.ts`,
   `src/sim/tickEngine.ts`, `src/sim/offlineProgress.ts`, `src/store.ts`, `src/App.tsx`,
   `src/ui/GeneratorCard.tsx`, `src/ui/Sidebar.tsx`, `src/ui/tierFlavor.ts`. Done when: `RunSaveState` has
   `modulesOwned`, `dockedTierNumber`, `highestPlanetUnlocked` (spec.md §2); `SAVE_VERSION` is 3 with a working
   v2→v3 migration; every reference to the old field name is gone; behavior is otherwise unchanged. Checked by:
   `npm test`, `npx tsc --noEmit`.

2. **Exclusive Docked production**: branch `mothership/step-2-exclusive-production`. Needs: 1. Touches:
   `src/sim/economy.ts`, new `src/sim/economy.test.ts`, `src/sim/tickEngine.ts`, `src/sim/tickEngine.test.ts`,
   `src/sim/offlineProgress.ts`, `src/sim/offlineProgress.test.ts`. Done when: `advanceCycles` takes
   `dockedTierNumber` and only that Tier's `cycleProgressTicks` advances — every other Tier is left untouched,
   not reset (spec.md §3); `tickEngine`/`offlineProgress` thread `run.dockedTierNumber` through with no other
   behavior change. Checked by: `npm test` (new case asserting non-Docked Tiers freeze; existing tests updated
   for the new parameter), `npx tsc --noEmit`.

3. **Docking**: branch `mothership/step-3-docking`. Needs: 1. Touches: new `src/sim/planets.ts`, new
   `src/sim/planets.test.ts`, `src/store.ts`. Done when: `canDock`/`dockAt`/`recomputeHighestPlanetUnlocked`
   exist per spec.md §4 (reject unknown/locked Planet; unlock advances by exactly one Planet at a time, never
   regresses); `store.ts` gains a `dock(planetNumber)` action and renames `buyGenerator` to `buyModule`,
   calling `recomputeHighestPlanetUnlocked` after both. Checked by: `npm test`, `npx tsc --noEmit`.

4. **Planet map UI**: branch `mothership/step-4-ui`. Needs: 2, 3. Touches: new `src/ui/PlanetMap.tsx`,
   `src/ui/GeneratorCard.tsx`, `src/ui/Sidebar.tsx`, `src/App.tsx`. Done when: all 6 Planets render every time
   (locked ones grayed/🔒, per spec.md §5); the Docked Planet is visually marked; clicking an unlocked,
   non-Docked Planet calls `dock`; a Tier card that isn't Docked shows an idle state instead of a live
   cycle-progress bar; `App.tsx`'s `ratePerSecond` reflects only the Docked Tier's contribution. Checked by:
   `npx tsc --noEmit`, `live` — needs the dev server (`npm run dev`) and a real click-through: unlock
   progression, dock switching, idle-state rendering.

5. **Pacing-probe adaptation**: branch `mothership/step-5-pacing-probe`. Needs: 2, 3, 4. Touches:
   `scripts/pacing-probe.ts`. Done when: the script runs to completion against the Docked-exclusive model
   (a simple single-Tier-at-a-time buyer heuristic is enough) and prints a result — no pass/fail, and no
   retuned target numbers; full economy rebalancing is its own later, unplanned ticket per ADR 0001. Checked
   by: `npx tsx scripts/pacing-probe.ts` runs clean and prints output — Matheus's to read and judge whether the
   numbers look sane enough to leave for the rebalance ticket.

## Left out on purpose

Per spec.md §1 — real future work, not rejected, just not this plan:
- Lifting the 3-Meta-Upgrade cap.
- Full economy rebalance for the exclusivity-driven earn-rate drop.
- New resource types beyond Tier-specific Credits.
- Fixed, per-Planet rigs (dock-gated, unlike Modules) and their own Upgrades.
- New map-targeting Meta-Upgrades (the roster stays today's 3 for this plan).
