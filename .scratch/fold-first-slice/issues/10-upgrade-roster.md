Type: grilling
Status: open

## Question

Design the actual Run-scoped Upgrade content for the first Sector — the same kind
of decision ticket 03 made for Meta-Upgrades, but for plain Upgrades (one-time,
Run-scoped, lost on Fold, per `CONTEXT.md`'s Upgrade definition). Surfaced as a gap
while resolving [08-typescript-data-model](08-typescript-data-model.md): the
destination names Upgrades as in-scope, and ticket 08 locked a generic
`UpgradeConfig` type shape (`{ id, costCredits, effect }`), but no ticket has
decided how many Upgrades exist, what each one costs in Credits, or what each one's
`effect` actually is.

Decide: how many Upgrades exist in this slice, their Credit costs (presumably
priced against the Tier cost curve from ticket 01, since they're bought with the
same currency during the same Run), and what each modifies (yield multiplier for a
given Tier vs. all Tiers, cost reduction, or something else) — and whether any
Upgrade should specifically target the "Tier 6 feels like a brick wall" hand-tune
risk flagged in ticket 01.
