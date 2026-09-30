# Spec: Mothership — Planet map & exclusive-docked production

Status: ready to build. Assembled from the grilling session on
[map.md](map.md) — no open mechanical decisions remain. New vocabulary
(Mothership, Module, Planet, Docked) is fixed in
[CONTEXT.md](../../CONTEXT.md); `Generator` is retired there in favor of
`Module`. The exclusivity decision is recorded in
[ADR 0001](../../docs/adr/0001-exclusive-docked-production.md).

**Before starting**: the working tree already has uncommitted changes for a
separate, unrelated feature (`cycleProgressTicks`/production-cycle lockstep,
`SAVE_VERSION` 2) that this spec's diffs build on top of. Commit that work
first if possible, so it doesn't get tangled with the Mothership changes in
history/blame.

## 1. Scope

Sector Alpha's existing 6 Tiers become 6 Planets on a map, one per Tier. The
Mothership — a single, Run-scoped ship — is Docked at exactly one Planet at a
time; only the Docked Planet's Tier produces Credits (ADR 0001). Module
purchases (the existing repeatable owned-count buy) are **not** dock-gated —
you can buy Modules for any unlocked Tier regardless of where the Mothership
currently is. Planets unlock sequentially: Planet N+1 unlocks the moment the
Mothership is Docked at Planet N *and* owns ≥1 of Tier N's Module (reusing
the existing ownership-based unlock rule, `tierFlavor.ts:isTierUnlocked`,
rather than inventing a Credits-threshold gate).

**Out of scope for this slice** (see map.md for the full list — these are
explicitly deferred to their own later tickets, not decided against):
- Lifting the 3-Meta-Upgrade cap.
- Full economy rebalance for the exclusivity-driven earn-rate drop (ADR 0001).
- New resource types beyond Tier-specific Credits.
- Fixed, per-Planet rigs (a second, dock-gated-purchase entity distinct from
  Modules) and their own Upgrades.
- Designing the actual new map-targeting Meta-Upgrades (Q3's "prestige
  surface" — the roster stays as today's 3 for now).

## 2. Data model & persistence

`SAVE_VERSION` bumps from 2 to 3.

```ts
interface RunSaveState {
  credits: number;
  lifetimeCreditsThisRun: number;
  modulesOwned: [number, number, number, number, number, number]; // renamed from generatorsOwned
  cycleProgressTicks: [number, number, number, number, number, number]; // unchanged shape; frozen for non-Docked Tiers
  upgradesOwned: string[];
  lastTickAtMs: number;
  dockedTierNumber: number; // 1-indexed, which Planet the Mothership currently occupies. New.
  highestPlanetUnlocked: number; // 1-indexed, sequential — new Planets are never hidden again once reached. New.
}
```

`MetaSaveState`/`SaveEnvelope` are unchanged for this slice.

**Migration (v2 → v3)**: `generatorsOwned` → `modulesOwned` (straight
rename, same array), `dockedTierNumber` defaults to `1`, `highestPlanetUnlocked`
defaults to `1` — an existing save's owned Tiers are preserved, but since no
prior save has a notion of "Docked," everyone starts back at Planet 1's dock
on migration. This is a one-time, acceptable reset of *position*, not of
owned progress.

## 3. Production: exclusive to the Docked Tier

`economy.ts:advanceCycles` changes signature to take `dockedTierNumber`
instead of iterating every Tier:

```ts
export function advanceCycles(
  modulesOwned: RunSaveState["modulesOwned"],
  cycleProgressTicks: RunSaveState["cycleProgressTicks"],
  activeEffects: readonly UpgradeEffect[],
  elapsedTicks: number,
  dockedTierNumber: number, // new
): CycleAdvanceResult
```

Only index `dockedTierNumber - 1` accrues `elapsedTicks`; every other Tier's
`cycleProgressTicks` entry is left untouched (frozen, not reset — redocking
later resumes exactly where that Tier's cycle left off). `tickEngine.ts` and
`offlineProgress.ts` both thread `run.dockedTierNumber` through to this call;
no other change needed in either, since both already delegate the actual
math to `advanceCycles`.

**Consequence for offline progress**: a returning player only earns Credits
for whichever Planet the Mothership was Docked at when they left — not all
owned Tiers. This is a direct, correct consequence of exclusivity, not a bug
to special-case.

## 4. Docking

New module `src/sim/planets.ts` (pure, mirrors `upgrades.ts`'s shape):

```ts
export type DockError = "unknown-planet" | "locked" | "already-docked";

export function canDock(run: RunSaveState, planetNumber: number): DockError | null;

/** Docks at planetNumber, then re-checks whether that unblocks the next Planet's unlock. */
export function dockAt(run: RunSaveState, planetNumber: number): RunSaveState;

/** True once modulesOwned[planetNumber - 1] >= 1 — the existing ≥1-owned unlock rule, reused. */
function planetThresholdMet(modulesOwned: RunSaveState["modulesOwned"], planetNumber: number): boolean;

/** highestPlanetUnlocked, advanced by exactly one Planet if the Docked Tier's threshold is now met. Never skips ahead by more than one — sequential by construction. */
export function recomputeHighestPlanetUnlocked(run: RunSaveState): number;
```

`recomputeHighestPlanetUnlocked` is called from two places: after `dockAt`
(docking at Planet N might already satisfy N's threshold if Modules were
bought earlier while docked elsewhere — not possible before N is reachable,
but cheap to make the check unconditional rather than order-dependent), and
after `buyModule` (buying the Docked Tier's Module while standing there is
the common case that actually triggers an unlock).

`store.ts` gains a `dock(planetNumber)` action alongside the renamed
`buyModule` (was `buyGenerator`); both call `recomputeHighestPlanetUnlocked`
and update `highestPlanetUnlocked` in the same `set()` as the rest of their
state change.

## 5. UI

A new `PlanetMap` screen (own file under `src/ui/`) sits **alongside** the
existing Tier list (`Sidebar.tsx` + `GeneratorCard.tsx`), not replacing it —
e.g. a tab or a second panel. Static clickable hotspots, no travel
animation:

- All 6 Planets render every time, reusing `tierFlavor.ts`'s `TIER_NAMES`/
  `TIER_ICONS` for Planet flavor (Planet = Tier 1:1, per §1).
- A Planet beyond `highestPlanetUnlocked` renders locked (grayed, 🔒, no
  numbers) — visible but unclickable, same convention as the existing
  Sidebar's locked-Tier treatment.
- The Docked Planet is visually distinguished (e.g. a Mothership icon on it).
- Clicking an unlocked, non-Docked Planet calls `dock(planetNumber)`.

Existing `GeneratorCard`/`Sidebar` changes:
- Props renamed `generatorsOwned` → `modulesOwned` throughout.
- A card for a Tier that isn't currently Docked shows its owned Module count
  and buy button as today (purchases aren't dock-gated, §1), but its
  "Contribution" figure reads 0 and its cycle-progress bar is replaced with
  an inert "idle — Dock here to produce" state, since that Tier's cycle is
  frozen (§3).
- `App.tsx`'s `ratePerSecond` calculation (currently summing every Tier)
  must change to reflect only `run.dockedTierNumber`'s contribution — the
  TopBar's rate figure would otherwise silently overstate actual income.

## 6. Testing

Per the existing "test the mechanism, not the tuning" convention:

- `planets.ts`: `canDock`/`dockAt` reject an unknown or still-locked Planet;
  `recomputeHighestPlanetUnlocked` never advances more than one Planet at a
  time and never regresses; a generic property test that unlocking is
  monotonic across arbitrary buy/dock sequences (not pinned to specific
  Tier numbers).
- `economy.ts`: existing `advanceCycles` tests updated to pass a
  `dockedTierNumber` and assert non-Docked Tiers' `cycleProgressTicks` are
  unchanged after `elapsedTicks` pass — this is the one behavior genuinely
  new to the function, worth its own explicit case.
- `tickEngine.ts`/`offlineProgress.ts`: existing tests updated to thread
  `dockedTierNumber` through; add one case confirming offline progress only
  credits the Docked Tier, not whichever Tiers happen to be owned.
- `save.ts`: migration test for v2 → v3 (rename + new-field defaults),
  alongside the existing v1 → v2 case.
- `scripts/pacing-probe.ts`: needs adapting to a single-Tier-at-a-time buyer
  before it's runnable again — full retuned numbers are ADR 0001's deferred
  rebalance ticket, but the probe should at least execute without crashing
  once this lands, so the tool isn't silently broken for the next tuning
  pass.
