Type: research
Status: claimed

## Question

Investigate `~/Code/increMon`'s save/persistence approach (its pure `src/sim`
module, how state is serialized via `JSON.stringify`, where the save lives
(localStorage key, versioning if any), and how it reloads/rehydrates on startup)
closely enough to recommend whether Fold should copy the same pattern directly or
adapt it, given Fold's own state shape (Generators, Tiers, Upgrades, Run,
Singularity Shards, Meta-Upgrades).

Report: the concrete mechanism increMon uses, any migration/versioning strategy
(or lack of one) for save-format changes, and a recommendation for Fold.
