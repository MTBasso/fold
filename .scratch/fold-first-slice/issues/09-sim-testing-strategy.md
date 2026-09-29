Type: grilling
Status: resolved
Blocked by: 08

## Question

Decide what Vitest coverage the spec should require for `src/sim`, mirroring
`~/Code/increMon`'s pure-sim test approach. At minimum, decide whether the spec
requires: unit tests for the Tier cost/Yield curve formulas
([01](01-tier-cost-yield-curve.md)), the Fold/Shards formula and its K constant
([02](02-fold-formula-and-k.md)), the closed-form offline-progress calculation
([04](04-tick-cadence-and-offline-progress.md)), and save/load round-tripping
against the versioned envelope ([05](05-save-format-research.md)) — including a
migration-path test once the migration slot exists.

Also decide whether balance/pacing itself (e.g. "does a greedy buyer reach 500,000
Credits within 15-20 minutes") should be a repeatable automated probe (a `for` loop
over the pure sim, per `~/Code/increMon`'s balance-probe pattern) that the spec
requires as a checked-in test, or a manual playtesting step outside the test suite.

## Answer

Locked via grilling, grounded in `~/Code/increMon/CLAUDE.md`'s "test the
mechanism, not the tuning" rule and its throwaway-probe-script convention:

- **Tier cost/Yield curve** ([01](01-tier-cost-yield-curve.md)): required Vitest
  test, asserting the formula generically over whatever `SECTOR_ALPHA_TIERS`
  currently holds (`nextUnitCost = baseCost × 1.15^owned` for every Tier config,
  `Yield` scales 6× per Tier) — never hardcoded expected numbers, since ticket 01
  flagged Tier 6's cost as a likely hand-tune target and a value-pinned test would
  fail for tuning reasons unrelated to correctness.
- **Fold/Shards formula** ([02](02-fold-formula-and-k.md)): required, two tests —
  (a) a generic formula-shape test reading `K` from config (floors correctly,
  monotonic in lifetime Credits, respects the 1-Shard minimum), and (b) one pinned
  regression test for the documented case (500,000 Credits, K=18,500 → 3 Shards),
  since that specific number is a locked decision, not a hand-tune target.
- **Offline-progress closed-form** ([04](04-tick-cadence-and-offline-progress.md)):
  required — a cross-check test asserting the closed-form output equals a naive
  Tick-by-Tick replay over the same starting state, at representative durations
  (~1hr, exactly at the 8h cap, past the cap). Testing the closed-form in
  isolation can't catch a derivation bug; only a replay comparison can, which is
  the actual point of "closed-form, not replayed."
- **Save/load round-trip** ([05](05-save-format-research.md)): required now — a
  round-trip test (`RunSaveState`/`MetaSaveState` → serialize → deserialize →
  deep-equal) against the versioned envelope. **Migration-path test**: required
  only as a structural test that an unrecognized/older `version` number routes
  into the migration slot rather than silently loading as current-version data —
  a real transform-correctness test can't exist until a second schema version
  exists to migrate from; defer that to whenever version 2 is designed.
- **Balance/pacing probe** (greedy buyer reaches 500,000 Credits in 15-20min, per
  [07-onboarding-pacing](07-onboarding-pacing.md)): **not** a Vitest assertion —
  a checked-in, manually-run probe script (`npx tsx scripts/pacing-probe.ts`)
  matching increMon's `scripts/switch-probe.ts` pattern: prints the result, no
  pass/fail, since the 15-20min target is itself a hand-tune anchor that will
  move as the curve is retuned. Checked in (not purely manual playtesting) so
  re-checking pacing after any curve change is a one-line command.

Domain-modeling check: only existing `CONTEXT.md` terms used (Credits, Tier,
Yield, Generator, Fold, Singularity Shards, Run) — no new vocabulary, `CONTEXT.md`
left untouched.
