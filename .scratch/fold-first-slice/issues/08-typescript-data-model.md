Type: grilling
Status: open

## Question

Lock the exact TypeScript data model for the first slice's sim state, following
`~/Code/increMon`'s pure-sim/save-as-plain-data pattern (per
[05-save-format-research](05-save-format-research.md)): types for a Generator
(tier index + owned count), the 6 Tier configs (base cost, unit Yield — per
[01-tier-cost-yield-curve](01-tier-cost-yield-curve.md)), Upgrades, Meta-Upgrades
(per [03-meta-upgrade-slots](03-meta-upgrade-slots.md)), the Run-scoped vs.
Fold-persistent state split, and the versioned save envelope (`{ version, run, meta
}`) recommended by the save-format research.

Decide: are Tier configs static data (a constant array/lookup, not part of saved
state) or part of the save envelope; how a Generator's owned count and next-unit
cost are represented (stored cost vs. derived from a pure formula); and the exact
shape of `RunSaveState` / `MetaSaveState` referenced by the save-format research.
