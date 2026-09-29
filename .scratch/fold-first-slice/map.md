# Map: Fold — first playable slice spec

## Destination

A build-ready spec (design doc, no code) for the first playable slice of Fold: one
Sector's worth of Generators/Tiers, Upgrades, the first Fold (prestige) with
Singularity Shards and Meta-Upgrades, and offline progress. Targets React + TS +
Zustand with a pure-sim/UI split like `~/Code/increMon`. Free web game, no
monetization in this slice but the spec shouldn't foreclose adding it later.

## Notes

- Domain vocabulary is fixed in [CONTEXT.md](../../CONTEXT.md) — Credits, Generator,
  Tier, Yield, Tick, Upgrade, Run, Fold, Singularity Shards, Meta-Upgrade, Sector.
  Don't invent synonyms; use `domain-modeling` if a new term is needed and add it there.
- Research grounding: [docs/research/idle-game-design-patterns.md](../../docs/research/idle-game-design-patterns.md)
  (Cookie Clicker cost curve, Trimps/Antimatter Dimensions prestige-of-prestige,
  Universal Paperclips phase changes, AdVenture Capitalist hand-tuning lesson).
- `~/Code/increMon/CLAUDE.md` is the architectural reference for the pure-sim rule
  (`src/sim` has no React/DOM/clock/`Math.random`) and its save-as-`JSON.stringify`
  approach — consult it, don't re-derive from scratch.
- Every decision ticket should use `/grilling` + `/domain-modeling` unless the
  ticket type says otherwise.
- This map does not cover implementation — resolving every ticket here should leave
  nothing left to decide before someone writes the actual spec document and code.

## Decisions so far

- [Chartering](map.md) — destination fixed to a first-playable-slice spec (one Sector, one Fold), React+TS+Zustand with increMon's pure-sim split, free web with room for later monetization, offline progress included, no second Sector in this slice.
- [Save format research](issues/05-save-format-research.md) — reuse increMon's idb-keyval/versioned-envelope mechanism, but unlike increMon persist both the Run-scoped and Fold-persistent halves together (increMon only saves its meta layer) and add a real per-version migration slot from day one.
- [Tier cost/Yield curve](issues/01-tier-cost-yield-curve.md) — 6 Tiers, base cost 10 × 8^(Tier-1), flat 1.15× per-unit multiplier, 6× Yield per Tier, ~15-20min pacing anchor to first Fold, with Tier 6's cost and the first-Fold threshold flagged for hand-tuning.
- [Fold formula and K](issues/02-fold-formula-and-k.md) — confirmed `Shards = floor((lifetime Credits / K)^(1/3))` with K=18,500 (500,000 Credits → 3 Shards at first Fold), 1-Shard minimum to Fold, always-visible "Shards if you Fold now" preview.
- [Tick cadence and offline progress](issues/04-tick-cadence-and-offline-progress.md) — 1 Tick = 1s with UI interpolation, offline progress via closed-form calc (not replayed), capped at 8h, shown as an explicit "while you were away" summary.
- [Meta-Upgrade slots](issues/03-meta-upgrade-slots.md) — 3 slotted Meta-Upgrades at launch (+10% Yield / -10% cost / +starting Credits), 1 Shard each, matching the first Fold's 3-Shard payout; slot expansion beyond 3 pushed to fog.
- [UI direction prototype](issues/06-ui-direction-prototype.md) — hybrid of the Bay and Console prototype variants: Console's sidebar Tier list (locked Tiers collapsed), Bay's per-Generator cards for density, Console's dedicated Fold overlay screen. Prototype kept on throwaway branch `prototype/fold-ui-direction`.
- [Onboarding pacing](issues/07-onboarding-pacing.md) — confirmed ~15-20min target, locked Tier 1 base Yield at 0.5 Credits/Tick (derived via greedy-buyer simulation against the ticket 01 curve), Fold control visible-but-inert from Run start, no guided-tutorial beats needed.
- [TypeScript data model](issues/08-typescript-data-model.md) — static Tier configs, derived (not stored) unit cost, fixed 6-tuple for owned Generators, `RunSaveState`/`MetaSaveState` shapes, and a generic `UpgradeConfig` type. Surfaced a gap: Run-scoped Upgrade content was never designed, spun off as ticket 10.
- [Sim testing strategy](issues/09-sim-testing-strategy.md) — required Vitest coverage for the cost/Yield curve, Fold/Shards formula, offline-progress closed-form-vs-replay cross-check, and save round-trip (migration test deferred to when v2 exists); the 15-20min pacing target stays a manual-run, checked-in probe script (not a CI assertion), per increMon's "test the mechanism, not the tuning" rule.
- [Upgrade roster](issues/10-upgrade-roster.md) — 6 Upgrades, one per Tier, per-Tier ladder gated at ≥1-owned, priced at 2× that Tier's base cost; Tiers 1-5 give +50% Yield to that Tier, Tier 6 gives -20% cost to that Tier as the dedicated brick-wall lever.

## Not yet specified

- How the Meta-Upgrade slot count grows across later Folds (beyond this slice's
  fixed 3) — depends on a further-Fold pacing design that's out of this slice's
  scope until multiple Folds are being designed.

## Out of scope

- A second Sector introducing a rule-changing mechanic (Antimatter Dimensions/
  Universal Paperclips style phase change) — ruled out of this slice; the
  destination is proving the one-Sector loop first. Revisit as a fresh effort once
  this slice ships.
