# Fold — Project Outlook

Generated 2026-09-30. Regenerated on each `/project-outlook` run — treat as a snapshot, not a log.

## What this is

**Fold** (repo `fold`, public at `github.com/MTBasso/fold`, deploying to GitHub Pages) is a browser idle/incremental
game with a sci-fi space-colonization skin: automate ore extraction across escalating Generator Tiers within a Run,
then Fold (prestige-reset) for permanent Singularity Shards. React 19 + Zustand + Vite, TypeScript strict. Domain
vocabulary is fixed in [`CONTEXT.md`](CONTEXT.md) (Credits, Generator, Tier, Yield, Tick, Upgrade, Run, Fold,
Singularity Shards, Meta-Upgrade, Sector) — use it as-is in any writing about this project.

## Architecture (entry points an agent needs)

- **`src/sim/`** — the pure core (no React/DOM/clock/`Math.random`, mirroring `~/Code/increMon`'s rule). Cost/Yield
  curve and effect application in `economy.ts`, `upgrades.ts`, `metaUpgrades.ts`; the Fold formula in `fold.ts`;
  closed-form offline progress in `offlineProgress.ts`; the live Tick engine in `tickEngine.ts`; static config/types
  in `data.ts`/`types.ts`; the versioned save envelope in `save.ts`. Each has a paired `*.test.ts`.
- **`src/store.ts`** — the impure engine layer: a Zustand store driving `advanceTicks` off a real clock
  (`setInterval`, `ENGINE_LOOP_MS=200`), autosave (`AUTOSAVE_MS=5000`), and on-load offline catch-up via
  `applyOfflineProgress`.
- **`src/persist/saveGame.ts`** — `idb-keyval` wrapper persisting both Run and Meta halves (unlike increMon, which
  only persists its meta layer — spec.md §9, ticket 05).
- **`src/ui/`** — Bay/Console hybrid UI selected via a throwaway prototype branch: `Sidebar.tsx` (collapsed-locked
  Tier list), `GeneratorCard.tsx` (per-Generator cards), `FoldOverlay.tsx` (dedicated Fold screen), `TopBar.tsx`.
- **`.scratch/fold-first-slice/`** — the project's design process: `map.md` (wayfinder map) → `issues/01`–`10`
  (resolved tickets) → `spec.md` (assembled, build-ready spec). This *is* the source of truth for why any current
  constant or shape is what it is — read it before re-deriving a decision from scratch.
- **`.github/workflows/deploy.yml`** — tests + typecheck (`npm run build` = `tsc --noEmit && vite build`) then
  publishes `dist/` to Pages on every push to `master`.

## Health signals

- **13 commits total**, all in the last 30 days — this is a young, actively-developed project, not a mature one.
- **Tests**: `npm test` → 53/53 passing across 6 suites (`offlineProgress`, `save`, `upgrades`, `tickEngine`,
  `fold`, `metaUpgrades`). `npx tsc --noEmit` → clean, no errors.
- **TODO/FIXME/XXX**: zero in `src/`. Open work is tracked as `⚠` hand-tune flags in `spec.md` §11 and as
  `.scratch/fold-first-slice/map.md`'s "Not yet specified" section, not inline comments.
- **CI**: `deploy.yml` runs on every push to `master` (build includes tsc + vite build; `npm test` is not in the
  workflow — see Findings).
- **Working tree is dirty**: `src/sim/{data,save,tickEngine,tickEngine.test,types}.ts` are modified but uncommitted.
  This is a real, substantial in-flight feature (see below), not stray edits.

## What's mid-flight right now

The five uncommitted files implement a **per-Tier production-cycle mechanic**: instead of paying Credits
continuously every Tick, each Tier now accumulates `cycleProgressTicks` and pays out `owned × yield × cycleLength`
only when a full cycle completes (`tickEngine.ts:42-65`, new `TierConfig.cycleLengthTicks` in `types.ts`/`data.ts`,
new `RunSaveState.cycleProgressTicks` in `save.ts`). The in-code comments call this "wayfinder map #1, ticket #2"
and flag `offlineProgress.ts` reconciliation as "ticket #4, blocked on this one" — **but no such map or tickets
exist anywhere in this repo** (`.scratch/` only has `fold-first-slice/`). Either that design process happened
outside this repo, or it was never actually run and the comments are aspirational — either way, the constants
(`cycleLengthTicks: 1/2/4/6/10/15`) are explicitly marked "placeholder pending the dedicated tuning ticket" with no
recorded rationale, unlike every other constant in `data.ts`.

## Findings

Reviewed with `code-review` (medium effort) against `git diff HEAD` — the five uncommitted `src/sim` files above,
the only non-trivial diff in the repo right now (no meaningful separate window for `security-review`: this is a
client-side sim/UI game with no network I/O, no `eval`/`innerHTML`/`fetch` in `src/`, so a security pass surfaced
nothing to scope a review around).

1. **HIGH — double-payout on return from offline** (`src/sim/offlineProgress.ts:49`, `src/sim/tickEngine.ts:42-57`).
   `applyOfflineProgress` pays the correct *total* Credits for the offline gap but never advances
   `cycleProgressTicks`. If a Tier was mid-cycle when the player left, that stale progress is still sitting there
   on return, and the very next live Tick can complete a cycle that was already implicitly paid for during the
   offline window — concretely, a Tier 2 (`cycleLengthTicks=2`, owned=5, unitYield=3) at `cycleProgressTicks[1]=1`
   before a 2-second offline gap earns 30 Credits offline (correct), then another 30 Credits on the very next live
   Tick (stale residual completing early) — 60 Credits for ~3 ticks' worth instead of ~45.
2. **HIGH — save migration gap** (`src/sim/save.ts:52-59`, `src/sim/tickEngine.ts:42`). `SAVE_VERSION` is still `1`
   and `migrateEnvelope` only transforms when the version differs. An existing on-disk v1 save (from before this
   change) has no `cycleProgressTicks`; `loadFromDisk` → the first `advanceTicks` call spreads
   `[...run.cycleProgressTicks]` against `undefined`, throwing immediately. Anyone with a save from the currently
   deployed build would hit a hard crash the moment this ships, unless the version is bumped and a migration added.
3. **MEDIUM — no test covers the offline→live-tick sequence.** All 53 tests pass despite finding #1, because
   `offlineProgress.test.ts` and `tickEngine.test.ts` each test their function in isolation, never chained.
4. **MEDIUM (heuristic) — no UI surface for the new cycle mechanic yet.** `grep` across `src/ui/` for
   `cycleProgressTicks`/`creditsPerTick`/`Rate` returns nothing; once this lands, Credits will visibly jump in
   per-Tier chunks with no progress indicator, at odds with spec.md §8's "contribution to total Rate" card intent.
5. **LOW (heuristic) — `npm test` is not part of `deploy.yml`.** The workflow's `npm run build` only runs
   `tsc --noEmit && vite build`; a failing Vitest suite would not block a deploy to Pages. Worth confirming this is
   intentional (fast solo-dev deploys) rather than an oversight.

## Feature ideas

1. **Sector Beta (the second unlockable Sector).** `CONTEXT.md` already defines "Sector" as "an unlockable content
   gate that reveals a new set of Generator Tiers" — the vocabulary exists, the mechanic doesn't yet.
   `.scratch/fold-first-slice/map.md`'s "Out of scope" section explicitly deferred this ("a second Sector...
   ruled out of this slice... Revisit as a fresh effort once this slice ships") — the first-playable slice has now
   shipped (`8fcad45` + the `0dd98c5` deploy workflow), so this is the natural next wayfinder effort, not a reopened
   decision.
2. **Meta-Upgrade slot growth across later Folds.** `map.md`'s "Not yet specified" section names this directly:
   the first Fold ships exactly 3 slots (matching its 3-Shard payout, per ticket 03), with no rule yet for slot 4+.
   This is the one open thread the project's own map already flags as needing a fresh ticket set once multiple
   Folds are in play.
3. **Cycle-mechanic UI surface.** Tied to finding #4 above: once the in-flight production-cycle sim change lands
   (and findings #1/#2 are fixed), `GeneratorCard.tsx` needs a per-Tier progress bar or countdown so chunked
   payouts read as intentional rhythm rather than a stutter — a concrete, scoped follow-up to work already in
   progress.
4. **A real wayfinder ticket set for the cycle mechanic.** The uncommitted diff's own comments reference "map #1"
   and tickets #2/#4 that don't exist in `.scratch/`, and every `cycleLengthTicks` value is flagged as an
   unrationalized placeholder. Running the same map → tickets → spec process used for `fold-first-slice` (e.g.
   `.scratch/fold-cycles/`) would give the per-Tier cycle lengths the same documented rationale every other balance
   constant in `data.ts` has, and would give finding #1's offline-reconciliation problem (already self-flagged as
   "ticket #4, blocked on this one") an actual place to be resolved.
