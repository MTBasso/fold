# Map: Solar-system placement for Generators

## Destination

A build-ready spec (design doc, no code) for a spatial-placement layer: instead of
Generators existing only as counters in a list (current `Sidebar.tsx`/`GeneratorCard.tsx`
treatment), the player sets them up within a solar system — origin idea from
Matheus, 2026-09-30, explicitly framed as a foundation meant to expand a lot after
this first version, not a one-shot feature. Nothing about scope, mechanical depth
(cosmetic vs. affecting Yield), or how it relates to the existing Sector/Tier system
is decided yet — that's the point of the tickets below.

## Notes

- Domain vocabulary is fixed in [CONTEXT.md](../../CONTEXT.md) — Credits, Generator,
  Tier, Yield, Tick, Upgrade, Run, Fold, Singularity Shards, Meta-Upgrade, Sector.
  This feature likely needs *new* terms (a placement slot, an orbit, the system
  itself) — don't invent synonyms for existing ones, and use `domain-modeling` to
  pin any new term into CONTEXT.md rather than letting it float undefined the way
  the uncommitted cycle-mechanic work did (see PROJECT_OUTLOOK.md's findings on
  that — self-referencing, unrationalized constants are exactly what this project's
  own process exists to avoid).
- [`fold-first-slice/map.md`](../fold-first-slice/map.md) is the reference for how
  this process runs end to end: charter → tickets (each resolved with `/grilling`,
  and `domain-modeling` whenever new vocabulary is needed) → assembled `spec.md`.
  Follow the same shape here.
- [`PROJECT_OUTLOOK.md`](../../PROJECT_OUTLOOK.md) (2026-09-30 run) has the current
  architecture recap and open findings — read it before assuming what state the
  codebase is in, since it may be stale by the time this map is picked back up.
- Every decision ticket should use `/grilling` + `domain-modeling` unless the
  ticket type says otherwise, same rule as `fold-first-slice`.
- This map does not cover implementation — resolving every ticket here should leave
  nothing left to decide before someone writes the actual spec document and code.

## Decisions so far

- [Chartering](map.md) — destination is a spatial-placement layer for Generators
  within a "solar system," explicitly scoped as a foundation for future expansion
  rather than a closed first-playable-slice. No other decisions made yet.

## Not yet specified

- **What a solar system actually *is*, spatially.** A grid? Discrete orbit slots
  per Tier? Free 2D placement? This is the first ticket to resolve — everything
  else here depends on it.
- **Whether placement is mechanical or cosmetic.** Does where/how a Generator sits
  affect Yield, unlock adjacency bonuses, etc., or is it purely a presentation
  layer over the existing `economy.ts` formulas? Has real implications for how
  much of `src/sim`'s "no React/DOM/clock" purity constraint this touches.
- **Relationship to Sector.** CONTEXT.md already defines Sector as "an unlockable
  content gate that reveals a new set of Generator Tiers." Does the solar system
  *replace* that gating concept, sit alongside it (e.g. one solar system per
  Sector), or is it unrelated? Needs resolving before Sector Beta (already an
  open PROJECT_OUTLOOK.md feature idea) gets designed, since the two could easily
  conflict if done independently.
- **UI direction.** Current UI is the Bay/Console hybrid (`GeneratorCard.tsx` list
  + `Sidebar.tsx`) selected via a throwaway prototype branch for the first slice.
  Does solar-system placement replace that UI, or layer a new view (e.g. a map
  screen) alongside it? May warrant its own prototype-branch ticket, same pattern
  as `fold-first-slice/issues/06-ui-direction-prototype.md`.
- **First-slice scope vs. long-term vision.** The user's framing ("expand a lot
  after this") means the first ticket set should explicitly separate what ships
  first from what's deliberately deferred — mirroring `fold-first-slice`'s own
  "Out of scope" discipline — rather than trying to design the whole eventual
  system in one pass.

## Out of scope

- Nothing ruled out yet — this map hasn't been worked through a single ticket.
