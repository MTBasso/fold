# UI: idle / manual-producing / auto-producing bar states — handout for judge-ui

Raised by Matheus 2026-09-30 while picking options on
`docs/reviews/module-click-mechanic-2026-09-30.md` (F6 — "how does the UI show why a
Tier isn't producing"). Not resolved there on purpose: F6 was picked as a custom
variant, not a/b/c, and the exact visual belongs to `judge-ui`, not `judge-mechanics`.
`docs/plans/mechanics-module-click-automation.md` (all 4 steps merged 2026-09-30) is
the plan that built the data this session designs against — it deliberately left the
visuals out of scope, see its "Left out on purpose" section.

## The gap

A Tier's Sidebar row (`src/ui/Sidebar.tsx`) currently has exactly one producing-bar
look, plus a text fallback for the idle case — no visual distinction between "you
clicked it and it's running" and "it's automated and running on its own," and the
idle case isn't a bar state at all, it's a different element:

- `src/ui/Sidebar.tsx:154-158` — the cycle-progress bar (`styles.cycleTrack` /
  `styles.cycleFill`, defined at `Sidebar.tsx:56-57`) renders whenever
  `row.owned > 0 && row.producing`, identically whether `row.armed` or
  `row.automated` is what's making it true. A fast-cycling automated Tier (e.g.
  Tier 1's `cycleLengthTicks: 1`) just flickers — nothing marks it as "running
  itself" versus a manually-armed Tier mid-cycle.
- `src/ui/Sidebar.tsx:159-164` — the idle case isn't a muted bar, it's `row.producing`
  being false entirely: an italic "idle — not producing" text plus an Arm button
  (`styles.unarmed` / `styles.arm`, `Sidebar.tsx:85` / `Sidebar.tsx:78-79`), with no
  progress bar shown at all.
- There's already an `AUTOMATED` text badge next to the Tier name
  (`Sidebar.tsx:139`, `styles.automatedBadge` at `Sidebar.tsx:40`, color
  `var(--magenta)`) — that's a separate element from the bar itself; whether the bar
  redesign keeps, replaces, or folds this badge in is part of what this session
  decides.

## The three states to design

1. **Idle** — owned, `armed === false`, `automated === false`. Currently: no bar,
   text + Arm button. Needs a "muted/idle progress-bar state" per the original ask,
   not necessarily the current text-only treatment — judge-ui decides whether the
   Arm button stays, moves, or the whole row affordance changes.
2. **Manual-producing** — owned, `armed === true`, `automated === false`. Currently:
   the one existing bar look (`cycleTrack`/`cyan` fill).
3. **Auto-producing** — owned, `automated === true` (implies producing regardless of
   `armed`). Currently: same bar look as #2, distinguished only by the separate
   `AUTOMATED` text badge. Needs its own visually distinct treatment, especially
   legible at 1-tick cycle speeds where the bar itself just flickers.

## Data already available — no new sim work needed

Per Tier row, from `src/App.tsx:80-105` (`ModuleRow`, typed at `Sidebar.tsx:100-105`):

- `armed: boolean` — this Tier was clicked and hasn't completed its cycle yet.
- `automated: boolean` — owns this Tier's `autoProduce` Upgrade; never needs
  (re-)arming (`src/sim/economy.ts:76`, `hasAutoProduce`).
- `producing: boolean` — `owned > 0 && (armed || automated)`; the bar's current
  single on/off gate.
- `cycleProgress: number` (0-1) and `cycleLengthTicks: number` — already what
  `cycleFill`'s width is computed from.

All three booleans are already plumbed to the Sidebar; this is a pure
`src/ui/Sidebar.tsx` (and maybe `App.tsx`'s style helpers) presentation task, per
`CLAUDE.md`'s "`src/sim` stays pure" boundary — nothing here should need a sim
change.

## Style tokens on hand

CSS vars already in use in `Sidebar.tsx`'s `styles` object: `--cyan` (current bar
fill, also the `DOCKED` badge and Arm button), `--magenta` (the `AUTOMATED` badge,
also the primary Buy button), `--panel` / `--panel-alt` (track backgrounds),
`--border`, `--text` / `--text-dim`. Check `src/ui/theme.css` for the full palette
and whether a fourth accent color is available for the idle state before inventing a
new one.

## One flag while you're in there

`CONTEXT.md`'s **Docked** entry is stale — it still describes
`DOCKED_PRODUCTION_BONUS` as a live Credits multiplier, which plan step 2 retired
(Q2: Docking now only gathers Planet resources, Credits production is uniform
regardless of Docked Planet). None of steps 1-3 updated `CONTEXT.md` with `armed`,
`automated`/`autoProduce`, or Planet-resource vocabulary either. Worth a pass — either
as part of this session if the bar-state naming introduces new player-facing terms
("idle", "automated", etc. may already be close enough to not need new entries), or
as its own follow-up.
