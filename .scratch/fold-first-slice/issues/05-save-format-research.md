Type: research
Status: resolved

## Question

Investigate `~/Code/increMon`'s save/persistence approach (its pure `src/sim`
module, how state is serialized via `JSON.stringify`, where the save lives
(localStorage key, versioning if any), and how it reloads/rehydrates on startup)
closely enough to recommend whether Fold should copy the same pattern directly or
adapt it, given Fold's own state shape (Generators, Tiers, Upgrades, Run,
Singularity Shards, Meta-Upgrades).

Report: the concrete mechanism increMon uses, any migration/versioning strategy
(or lack of one) for save-format changes, and a recommendation for Fold.

## Answer

The originating assumption was wrong on the mechanism: increMon persists via
`idb-keyval` (IndexedDB), not `JSON.stringify`/`localStorage`
(`src/persist/seasonSave.ts:1`). More importantly, increMon only ever
persists its cross-season `Career` (Mentors, Pokédex) — the in-progress
`RunState` is never saved and is lost on reload (`SeasonApp.tsx:26-41`,
`store.ts:269-286`); its "versioning" is a version field that triggers a
silent full wipe on mismatch, plus one ad hoc inline backfill for a single
known field addition, not a real migration framework
(`seasonSave.ts:13-37`). Recommendation for Fold: reuse the mechanism
(idb-keyval, single versioned envelope) but not the "don't persist the
short-lived half" choice — Fold's Run-scoped state has to be saved too
(the slice includes offline progress, which requires it), so the envelope
should hold both `run` and `meta` halves together with one version number,
and the save module should have a real per-version migration slot from day
one rather than increMon's wipe-or-inline-patch approach. Full writeup:
[docs/research/increMon-save-format.md](../../../docs/research/increMon-save-format.md).
