Type: grilling
Status: open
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
