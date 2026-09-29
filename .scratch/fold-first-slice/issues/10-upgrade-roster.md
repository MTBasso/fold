Type: grilling
Status: resolved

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

## Answer

Locked via grilling, in two rounds:

- **Organizing principle**: a per-Tier ladder, not a flat pool — one Upgrade tied to
  each of the 6 Tiers, using the `tierScope: number` half of ticket 08's
  `UpgradeConfig.effect` type (a flat pool would only ever have needed
  `tierScope: "all"`). Chosen over a Meta-Upgrade-style flat pool because a
  15-20min Run visiting 6 Tiers wants a purchase decision near each Tier
  transition, not a handful of upgrades bought once and ignored.
- **Tier 6 brick-wall risk**: given an Upgrade-side lever, not left solely to
  ticket 01's hand-tuning — a cost-reduction Upgrade scoped to Tier 6.
- **Unlock gate**: simple ≥1-owned of that Tier, uniformly across all 6 — no
  ownership-milestone thresholds (e.g. own 10/25). Keeps the spec legible and
  avoids another hand-tuned number this slice doesn't need.
- **Count**: exactly 6, one per Tier — matches the fixed 6-tuple Tier-indexed data
  shapes ticket 08 already locked.
- **Pricing**: each Tier's Upgrade costs 2× that Tier's base cost from ticket 01's
  curve. The ≥1-owned gate means the player already has that base cost in hand
  almost immediately, so 2× makes it a real but quick follow-up purchase rather
  than a freebie or a distant goal competing with buying the next Tier.
- **Tiers 1-5 effect**: `{ kind: "yieldMultiplier", tierScope: N, magnitude: 1.5 }`
  — flat +50% Yield to that Tier only, uniform across all five. A bigger lever
  than the permanent Meta-Upgrades' +10% (ticket 03), appropriate since Upgrades
  are temporary/Run-scoped and meant to matter within one Run rather than compound
  across many Folds.
- **Tier 6 effect**: `{ kind: "costMultiplier", tierScope: 6, magnitude: 0.8 }` —
  -20% on Tier 6's base cost, double Meta-Upgrade #2's -10% (ticket 03) and scoped
  to one Tier instead of all, since this is the dedicated brick-wall lever on top
  of whatever hand-tuning ticket 01's raw base cost still needs.

**Full roster**:

| Tier | Unlock gate | Cost | Effect |
|---|---|---|---|
| 1 | own ≥1 Tier 1 | 20 Cr | +50% Yield, Tier 1 only |
| 2 | own ≥1 Tier 2 | 160 Cr | +50% Yield, Tier 2 only |
| 3 | own ≥1 Tier 3 | 1,280 Cr | +50% Yield, Tier 3 only |
| 4 | own ≥1 Tier 4 | 10,240 Cr | +50% Yield, Tier 4 only |
| 5 | own ≥1 Tier 5 | 81,920 Cr | +50% Yield, Tier 5 only |
| 6 | own ≥1 Tier 6 | ~655,360 Cr | -20% base cost, Tier 6 only |

(Tier 6's Credit figures are pre-hand-tuning, same caveat as ticket 01's raw ~327,680
base cost — both move together if that Tier's base cost is nudged down.)

Domain-modeling check: Upgrade, Tier, Yield, Credits, Generator, Run, and Fold are
all used consistently with their existing `CONTEXT.md` definitions — no new terms
introduced, `CONTEXT.md` left untouched.
