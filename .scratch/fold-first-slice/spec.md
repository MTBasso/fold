# Spec: Fold — first playable slice

Status: ready to build. Assembled from every resolved ticket on
[map.md](map.md) — no open decisions remain. Domain vocabulary (Credits,
Generator, Tier, Yield, Tick, Upgrade, Run, Fold, Singularity Shards,
Meta-Upgrade, Sector) is fixed in [CONTEXT.md](../../CONTEXT.md) and used
as-is throughout; this document introduces no new terms.

## 1. Scope

One Sector ("Sector Alpha"), 6 Generator Tiers, one Fold. React + TypeScript
+ Zustand, with a pure `src/sim` module mirroring `~/Code/increMon`'s
sim/UI split (no React, DOM, clock, or `Math.random` inside `src/sim`). Free
web game, no monetization in this slice, but nothing here forecloses adding
it later.

**Out of scope for this slice** (see map.md for the full list):
- A second Sector / rule-changing mechanic.
- Meta-Upgrade slot growth across later Folds (fog, not yet designed).

## 2. Sector Alpha: Generators & Tiers

6 Tiers, static config (`SECTOR_ALPHA_TIERS: readonly TierConfig[]`), never
part of the save — Tier balance is a code-level concern.

| Tier | Base cost (0 owned) | Unit Yield (Credits/Tick) |
|---|---|---|
| 1 | 10 | 0.25 (⚠ retuned, see §11) |
| 2 | 80 | 3 |
| 3 | 640 | 18 |
| 4 | 5,120 | 108 |
| 5 | 40,960 | 648 |
| 6 | ~327,680 (⚠ hand-tune target, see §8) | 3,888 |

- **Per-unit cost multiplier**: flat **1.15×** per unit owned, uniform across
  all Tiers. `nextUnitCost(tier, owned) = tier.baseCost × 1.15^owned` — always
  derived, never stored.
- **Per-Tier base-cost multiplier**: 8× the previous Tier's base cost.
- **Per-Tier Yield multiplier**: 6× the previous Tier's unit Yield.
- **Starting Credits**: 50 (enough to afford the first Tier-1 unit
  immediately, per the onboarding-pacing ticket).
- **Tick**: 1 real second per Tick. State changes only on-Tick; the UI
  smoothly animates the Credits counter between Ticks.

## 3. Upgrades (Run-scoped, lost on Fold)

One per Tier, 6 total. Purchasable once the player owns ≥1 unit of that
Tier. Priced at 2× that Tier's base cost.

| Tier | Unlock | Cost | Effect |
|---|---|---|---|
| 1 | own ≥1 Tier 1 | 20 Cr | `{ kind: "yieldMultiplier", tierScope: 1, magnitude: 1.5 }` |
| 2 | own ≥1 Tier 2 | 160 Cr | `{ kind: "yieldMultiplier", tierScope: 2, magnitude: 1.5 }` |
| 3 | own ≥1 Tier 3 | 1,280 Cr | `{ kind: "yieldMultiplier", tierScope: 3, magnitude: 1.5 }` |
| 4 | own ≥1 Tier 4 | 10,240 Cr | `{ kind: "yieldMultiplier", tierScope: 4, magnitude: 1.5 }` |
| 5 | own ≥1 Tier 5 | 81,920 Cr | `{ kind: "yieldMultiplier", tierScope: 5, magnitude: 1.5 }` |
| 6 | own ≥1 Tier 6 | ~655,360 Cr (⚠ moves with Tier 6's base cost) | `{ kind: "costMultiplier", tierScope: 6, magnitude: 0.8 }` |

Tier 6's Upgrade is the dedicated lever against the "Tier 6 feels like a
brick wall" risk: -20% on Tier 6's base cost, on top of whatever hand-tuning
§8 applies to the raw curve.

## 4. Fold & Singularity Shards

- **Formula**: `Singularity Shards = floor((lifetimeCreditsThisRun / K) ^ (1/3))`,
  `K = 18,500`.
- **Reference point**: 500,000 lifetime Credits → 3 Shards.
- **Minimum payout to Fold**: 1 Shard. Folding is disabled below that —
  a 0-Shard Fold is pure downside and must not be triggerable.
- **UI**: a live "Shards if you Fold now" preview is always visible (not
  hidden until commit), computed from current `lifetimeCreditsThisRun`.
- **Effect of Folding**: `credits` and `generatorsOwned` and `upgradesOwned`
  reset to their Run-start defaults; `singularityShards` increases by the
  computed payout; `foldCount` increments.

## 5. Meta-Upgrades (Fold-persistent)

3 fixed slots, matching the first Fold's 3-Shard payout. Slot expansion
beyond 3 is out of scope for this slice (fog — depends on future-Fold pacing
not yet designed).

| # | Cost | Effect |
|---|---|---|
| 1 | 1 Shard | +10% Yield, all Tiers, all Generators |
| 2 | 1 Shard | -10% cost, all Tiers (applies to base cost, not the 1.15× per-unit multiplier) |
| 3 | 1 Shard | +20 starting Credits every future Run (2× Tier 1's base cost) |

## 6. Tick engine & offline progress

- **Tick interval**: 1 second.
- **Offline progress**: computed on load as a single closed-form calculation,
  `elapsedCredits = Σ(ownedUnits[tier] × effectiveYield[tier]) × elapsedTicks`
  — never a Tick-by-Tick replay (no formula changes while away).
- **Cap**: 8 hours of accrual maximum.
- **Return experience**: an explicit "while you were away" summary (elapsed
  time + Credits earned), shown once on load — not a silent catch-up.

## 7. Onboarding & pacing

- **Target**: a first-time player reaches a worthwhile first Fold (≥1 Shard,
  reference point 500,000 Credits) within **~15-20 minutes** of active play.
- **Retuned once the Upgrade roster existed** (§3): the pacing-probe script
  (§10) showed the original 0.5 Credits/Tick Tier-1 Yield — calibrated before
  Upgrades were designed — let a greedy buyer reach 500,000 Credits in
  13m4s, pulled forward by the 5 yield Upgrades' strong Yield-per-Credit
  ratio. Tier 1's base Yield is now **0.25 Credits/Tick**, which lands the
  same 500,000-Credit target at **15m25s** — back inside the 15-20min window
  without needing to change the threshold or K (§4) at all.
- **Residual nuance**: at the 500,000-Credit/15m25s mark, Tier 5 isn't owned
  yet (Tier 4 at ~9 units) — ticket 02's original qualitative picture ("Tier 5
  affordable, Tier 6 in view") no longer quite holds at that exact point,
  since Upgrades now compete with Tier purchases for early spend. The primary,
  actually-locked requirement — worthwhile Fold within 15-20 min — is met;
  this is a felt-experience detail to revisit in playtesting, not a blocker.
- Real players will likely take longer than the simulated greedy-optimal
  buyer — a safety margin in the right direction. Treat 0.25 as a starting
  value to reconfirm by playtesting once built.
- **Fold control**: visible and labeled from Run start, with a one-line
  explanation, but disabled/greyed with "Shards if you Fold now: 0" until
  affordable — no hidden mechanics, no false availability.
- **No guided-tutorial overlay** — the first Tier-1 purchase (affordable
  immediately with the 50 starting Credits) is self-explanatory.

## 8. UI direction

Hybrid of the Bay and Console prototype variants (full 3-variant prototype
on throwaway branch `prototype/fold-ui-direction`, commit `aa0af90`):

- **Tier list**: Console's left sidebar. Locked/future Tiers collapse to
  `🔒 ???` — no numbers shown until unlocked.
- **Per-Generator detail**: Bay's card treatment in the main area — owned
  count, next-unit cost, unit Yield, contribution to total Rate.
- **Fold surfacing**: Console's dedicated Fold screen — a launcher button
  opens a full overlay with the Shards-earned preview and a Confirm/Cancel
  choice, not a persistent always-visible Fold bar.

## 9. Data model & persistence

Reuses increMon's persistence mechanism (`idb-keyval`, single versioned
envelope), adapted: unlike increMon, Fold's Run-scoped half **is** persisted
(required for offline progress), and a real per-version migration slot
exists from day one.

```ts
interface TierConfig {
  baseCost: number;
  unitYield: number;
}
// const SECTOR_ALPHA_TIERS: readonly TierConfig[] — static, never saved

type UpgradeEffect =
  | { kind: "yieldMultiplier"; tierScope: "all" | number; magnitude: number }
  | { kind: "costMultiplier"; tierScope: "all" | number; magnitude: number }
  | { kind: "startingCredits"; magnitude: number }; // flat bonus, no tierScope

interface UpgradeConfig {
  id: string;
  costCredits: number; // Run-scoped Upgrades are priced in Credits
  effect: UpgradeEffect;
}

// Added while wiring up purchase logic: Meta-Upgrades are priced in Singularity
// Shards, not Credits — reusing UpgradeConfig's `costCredits` field for them was
// a latent bug (ticket 08 never actually designed a Meta-Upgrade type).
interface MetaUpgradeConfig {
  id: string;
  costShards: number;
  effect: UpgradeEffect;
}

interface RunSaveState {
  credits: number;
  lifetimeCreditsThisRun: number; // feeds the Fold formula
  generatorsOwned: [number, number, number, number, number, number]; // indexed by Tier
  upgradesOwned: string[]; // Upgrade ids purchased this Run
  lastTickAtMs: number; // epoch ms, for offline-progress calc on load
}

interface MetaSaveState {
  singularityShards: number;
  metaUpgradesOwned: string[]; // subset of the 3 ids from §5, max length 3
  foldCount: number;
}

interface SaveEnvelope {
  version: number;
  run: RunSaveState;
  meta: MetaSaveState;
}
```

- Generator cost is always derived (`nextUnitCost`), never stored.
- **Upgrade/Meta-Upgrade effect application** *(decided during scaffolding)*:
  yield/cost multipliers from owned Upgrades and Meta-Upgrades are combined live on
  every formula evaluation (`economy.ts:collectActiveEffects`/`effectiveUnitYield`/
  `effectiveBaseCost`), never baked into stored state — extends ticket 08's
  "Generator cost is always derived" rule so saved state can't drift from the
  roster that defines it. The one exception: a Meta-Upgrade's "+starting Credits"
  bonus is a one-time Run-creation event, not an ongoing multiplier, so it's applied
  once, inside `createDefaultRunState` (called on new-save and on Fold).
- `lifetimeCreditsThisRun` is tracked separately from `credits` because
  Folding zeroes `credits` but the Shard formula needs the lifetime total.
- `foldCount` isn't read by any locked mechanic yet, but is tracked from day
  one for future UI/stats.

## 10. Testing strategy (Vitest, `src/sim`)

Per increMon's "test the mechanism, not the tuning" rule:

- **Cost/Yield curve**: generic formula assertions over whatever
  `SECTOR_ALPHA_TIERS` currently holds — never hardcoded expected numbers
  (Tier 6's cost is a hand-tune target; a value-pinned test would break for
  the wrong reason).
- **Fold/Shards formula**: (a) generic shape test reading `K` from config —
  floors correctly, monotonic in lifetime Credits, respects the 1-Shard
  minimum; (b) one pinned regression test for the documented case
  (500,000 Credits, K=18,500 → 3 Shards).
- **Offline-progress closed-form**: cross-check test asserting the
  closed-form output equals a naive Tick-by-Tick replay over the same
  starting state, at ~1hr, exactly at the 8h cap, and past the cap.
- **Save/load round-trip**: `RunSaveState`/`MetaSaveState` →
  serialize → deserialize → deep-equal, against the versioned envelope.
  Migration-path test: structural only for now (an unrecognized/older
  `version` routes into the migration slot) — a real transform-correctness
  test waits until a version 2 schema exists.
- **Balance/pacing probe**: **not** a Vitest assertion. A checked-in,
  manually-run script (`npx tsx scripts/pacing-probe.ts`, mirroring
  increMon's `scripts/switch-probe.ts`) that prints the greedy-buyer result
  with no pass/fail — the 15-20 min target is a hand-tune anchor that will
  move as the curve is retuned, so re-checking it is a one-line command, not
  a CI gate.

## 11. Known hand-tune parameters (flagged, not yet finalized)

Carried forward from tickets 01 and 10 — these are starting values for the
spec to build against, to be revisited once the sim is playtestable:

1. **Tier 6's base cost** (~327,680 raw) — nudge down if it brick-walls
   progress right before the first Fold becomes reachable. Tier 6's Upgrade
   cost (§3) and cost-reduction effect move together with it.
2. **The 500,000-Credit "Fold is worth it" threshold** (§4/§7) — hand-picked
   against the 15-20 min pacing target, not derived from the Tier formula.
   Held steady through the §7 retune (Tier 1's Yield moved instead), but still
   a candidate to revisit once real playtesting exists.
3. ~~Tier 1's base Yield~~ — retuned from 0.5 to 0.25 Credits/Tick (§7) after
   the pacing-probe script caught the original value drifting out of the
   15-20min target once the Upgrade roster (§3) existed. Re-confirm again by
   playtesting once the sim is built, same as before.
