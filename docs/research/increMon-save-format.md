# increMon's save/persistence approach

Research into `~/Code/increMon`'s actual save code, done to inform Fold's own
persistence design (issue
[05-save-format-research](../../.scratch/fold-first-slice/issues/05-save-format-research.md)).
Vocabulary maps to [CONTEXT.md](../../CONTEXT.md): Credits, Generator, Tier,
Yield, Tick, Upgrade, Run, Fold, Singularity Shards, Meta-Upgrade, Sector.

## The purity rule, and what it implies for saves

`increMon/README.md` and `increMon/CLAUDE.md` state the one architectural rule:
`src/sim` is pure — no React, no DOM, no clock, no `Math.random`. Saves aren't
mentioned in `CLAUDE.md` directly, but the rule has a direct consequence for
persistence: because sim state is plain, seeded-RNG data with no closures or
class instances, it is trivially structured-cloneable/JSON-serializable with no
special encode/decode step. That's what makes the save code below as small as
it is — there's no custom (de)serializer anywhere in the persistence path.

## Correcting an assumption going in: it is not `JSON.stringify` to `localStorage`

The originating ticket's question text assumed a `JSON.stringify` /
`localStorage` mechanism. That's **not what the code does**, and is worth
flagging before recommending anything:

- `increMon/src/persist/seasonSave.ts:1` imports `get, set` from `idb-keyval` —
  a thin wrapper around **IndexedDB**, not `localStorage`.
- There is no `JSON.stringify`/`JSON.parse` call anywhere in the persistence
  path (confirmed by grep across `src/`) — `idb-keyval`'s `set`/`get` store the
  JS object directly via the structured-clone algorithm IndexedDB uses
  natively. The "plain, serializable sim state" property from the purity rule
  is what makes this safe without an explicit stringify step.
- The file comment itself documents the lineage: `seasonSave.ts:6-10` says
  this is "the old game's `src/persist/save.ts` pattern (IndexedDB via
  idb-keyval), kept as its own envelope/key so the two games' saves never
  collide." That old `save.ts` no longer exists in the tree — deleted in
  commit `01e3293` ("Delete the old league-manager game, keep only the season
  redesign") — but its IndexedDB-via-idb-keyval approach is what was carried
  forward.

## What actually gets persisted — and what doesn't

This is the load-bearing finding for Fold. **increMon does not persist the
in-progress run at all.** Only the cross-season meta-progression object,
`Career`, is saved:

- `increMon/src/persist/seasonSave.ts:13` — storage key is the string constant
  `"incremon.season.career.v1"` (an IndexedDB key via idb-keyval, not a
  `localStorage` key).
- `increMon/src/persist/seasonSave.ts:16-19` — the stored value is an envelope
  `{ version: number; career: Career }`, not the raw `Career` object.
- `increMon/src/persist/seasonSave.ts:21-24` (`saveCareer`) — writes the
  envelope with `CAREER_VERSION = 1` (`seasonSave.ts:14`).
- `increMon/src/ui/season/store.ts:90-92` (`persistCareer`) — a fire-and-forget
  wrapper (`void saveCareer(career)`) called after every `Career` mutation:
  `store.ts:216`, `223`, `296`, `388`, `461` (mentor induction, Pokédex
  `seenSpecies` recording, etc.).
- `increMon/src/sim/season/career.ts:3-4` — the comment states the scope
  directly: *"Nothing persists between seasons except Mentors; there's no PC
  Box, no carried-over party."* `REDESIGN.md:32` and `:65` say the same thing
  as a settled design decision, not an oversight.

`RunState` — the current season's party, battle, Antes, growth offers — lives
only in the Zustand store (`store.ts`) in memory. There is no
`persist`/`persist middleware` usage anywhere in `store.ts` (grepped for
`persist(` and zustand middleware imports — absent), and no `beforeunload`
handler or interval that writes `run` anywhere in the repo. A page reload mid-season
loses the run; only the Career (Mentors + `seenSpecies`) survives. This is
confirmed by the rehydration code itself:

- `increMon/src/ui/season/SeasonApp.tsx:26-41` — the mount effect calls
  `loadCareer()` and merges the result into the store, then, if the store's
  `run.status` is `"draft"` and `offer.length === 0` (i.e. a genuinely fresh
  store — never "was there a run in progress"), calls `state.newRun()` to
  start over. There is no branch that ever reconstructs a previously
  in-progress `RunState`.
- `increMon/src/ui/season/store.ts:269-286` (`newRun`) always builds a fresh
  `RunState` via `createRun(seed)` — it has no path that reads a persisted run.

So: increMon does have a two-lifetime split in principle (season-scoped
`RunState` vs. career-scoped `Career`), matching Fold's Run vs.
Shards/Meta-Upgrade split conceptually — **but it resolves that split by simply
not persisting the short-lived side at all.** Confirmed, not assumed: grepping
`src/` for `run` + `(save|persist|idb|localStorage)` together turns up nothing;
the only persistence call sites are the five `persistCareer` call sites listed
above, all of which pass `Career`, never `RunState` or any subset of it.

## Versioning / migration: a version field exists, but there's no migration framework

- `increMon/src/persist/seasonSave.ts:13-14` defines `CAREER_VERSION = 1` and
  stores it in the envelope.
- `increMon/src/persist/seasonSave.ts:27-37` (`loadCareer`): if the envelope is
  missing *or* `raw.version !== CAREER_VERSION`, it silently returns
  `createCareer()` — a fresh, empty Career. There is no upgrade path from an
  older version to a newer one; a version bump is a full wipe for anyone on
  the old version.
- The one real shape change that has happened (`seenSpecies` added after the
  first shape of `Career` shipped) was **not** handled by bumping
  `CAREER_VERSION`. Instead `loadCareer` backfills it inline:
  `{ ...raw.career, seenSpecies: raw.career.seenSpecies ?? [] }`
  (`seasonSave.ts:33`), with a comment explaining why (`seasonSave.ts:31-32`):
  *"seenSpecies was added after the first shape of this save — backfill rather
  than reject, since only one version has ever shipped."* That comment is
  explicit that this is a one-off judgment call for a single field addition,
  not a general pattern — the codebase does not have a migration chain, a
  version-to-version upgrade function, or handling for more than one prior
  shape.
- `loadCareer` also wraps everything in try/catch and falls back to
  `createCareer()` on any thrown error (`seasonSave.ts:34-36`) — corruption and
  version mismatch are handled identically, by discarding and starting fresh.

In short: **versioning exists as a field, but "migration" in this codebase
means either (a) an ad hoc optional-chaining backfill for one known field
addition, or (b) silently discarding the save.** There is no generalized
migration strategy to copy.

## Recommendation for Fold

**Adapt the pattern, don't copy it wholesale** — for two separable reasons.

**1. What to keep as-is: the mechanism.**
Fold's sim state (Generators, Tiers, Upgrades, Singularity Shards,
Meta-Upgrades — all plain numbers/records, no class instances, no closures) is
exactly the kind of structurally-cloneable state that made increMon's
IndexedDB-via-idb-keyval approach so thin. There's no reason to introduce
`JSON.stringify`/`localStorage` when idb-keyval gives structured-clone storage
for free and sidesteps stringify/parse edge cases (e.g. it does not need
special handling for anything beyond what structured clone already supports).
Recommend: use the same `idb-keyval` dependency and the same
envelope-with-version shape (`{ version, state }`) increMon uses, with its own
namespaced key (e.g. `"fold.save.v1"`) so a Fold save can never collide with
any other project's save the way `seasonSave.ts:8-10`'s comment explicitly
calls out doing for increMon vs. the old league-manager game.

**2. What *not* to copy: "don't persist the short-lived half."**
increMon gets away with never saving `RunState` because losing an in-progress
season on refresh is an acceptable (indeed, arguably desirable — "randomness
of each draft/run is the fun," `REDESIGN.md:65`) property of that game's
design. Fold's Run-scoped state (Generators, Tiers, Upgrades) is different in
kind: it's the moment-to-moment idle-game progress a player expects to survive
a tab close, and this slice's own destination explicitly includes **offline
progress** (`map.md`: "the first Fold ... and offline progress"), which is
meaningless if the Run isn't persisted at all — you can't compute offline
Yield accrual against state that was thrown away on close.

So Fold needs **both** halves of the split actually saved, in one envelope,
not one persisted and one discarded:
- Run-scoped: Generators, Tiers, Upgrades, current Credits, elapsed-time
  bookkeeping for offline-progress calculation.
- Fold-persistent: Singularity Shards, Meta-Upgrades, lifetime stats feeding
  the Fold formula.

Recommend a single envelope `{ version, run: RunSaveState, meta: MetaSaveState }`
saved as one idb-keyval entry (one write, one read, one version number) rather
than two separate keys — a single Fold "save" is one artifact from the
player's perspective (there's no equivalent of increMon's "two games sharing a
machine" reason to split keys), and a single version number avoids the two
halves drifting out of sync with each other across a schema change.

On versioning/migration specifically: increMon's "bump version → wipe" is too
blunt for Fold. Losing an in-progress Career in increMon costs a few Mentors;
losing a Fold save costs a player's entire Run *and* their accumulated
Singularity Shards / Meta-Upgrades, which is a much worse failure mode for an
idle game whose whole premise is that progress persists. Recommend Fold's save
module include (from the first version, even if `CURRENT_VERSION = 1` and
there's nothing yet to migrate from) an explicit per-version migration
function slot (e.g. `migrations: Record<number, (old: unknown) => unknown>`)
that `loadSave` walks forward through before falling back to a fresh save —
so that the first real shape change doesn't force a choice between an
increMon-style silent wipe and an increMon-style ad hoc inline backfill
comment, for state that costs a lot more to lose.

## Sources

All citations above are to files in `~/Code/increMon` at the current
`research/save-format-increMon` branch checkout:

- `src/persist/seasonSave.ts` (whole file, 38 lines)
- `src/ui/season/store.ts:1-92`, `:216`, `:223`, `:269-296`, `:388`, `461`
- `src/ui/season/SeasonApp.tsx:1-41`
- `src/sim/season/career.ts:1-40`
- `increMon/CLAUDE.md`, `increMon/REDESIGN.md:32`, `:65`
- git log: commit `01e3293` ("Delete the old league-manager game, keep only
  the season redesign")
