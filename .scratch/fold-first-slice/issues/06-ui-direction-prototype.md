Type: prototype
Status: resolved

## Question

Raise the fidelity of the discussion on how the first slice should look and feel:
build a rough, throwaway UI prototype (via the `/prototype` skill) of the core
screen — the Generator list with buy buttons, the Credits/Rate readout, and the
Fold action/preview — carrying Fold's sci-fi space-colonization skin (per
CONTEXT.md's Generator/Tier/Sector vocabulary).

Use it to settle: information density (how much per-Generator detail is shown at
once), whether Tiers are a flat list or grouped/collapsed, and how the Fold action
is surfaced (a persistent button vs. a dedicated screen).

## Answer

Built a 3-variant playable HTML prototype (Ledger, Bay, Console) using the locked
Tier curve (ticket 01), Fold formula (ticket 02), and Meta-Upgrade pool (ticket 03),
and had the user react to it directly.

**Winning direction — a hybrid of Bay and Console:**
- **Tier grouping**: keep Console's left sidebar Tier list — locked/future Tiers
  collapse to `🔒 ???` with no numbers shown until unlocked, rather than a flat
  always-visible list (Bay's and Ledger's approach).
- **Per-Generator information density**: use Bay's card treatment for the
  Generator's own detail — owned count, next-unit cost, unit Yield, contribution —
  in the main area, rather than Console's stat-grid detail panel.
- **Fold surfacing**: keep Console's dedicated Fold screen — a launcher button opens
  a full overlay showing the Shards-earned preview and a Confirm/Cancel choice —
  rather than a persistent always-visible Fold bar (Ledger's and Bay's approach).

If forced to pick one variant wholesale rather than the hybrid, the user's fallback
was Console.

**Prototype disposition**: the full 3-variant prototype (`06-ui-direction.html`) is
kept as a primary source on the throwaway branch `prototype/fold-ui-direction`
(commit `aa0af90`), not on `master` — this ticket's answer is what carries forward
into the eventual spec.
