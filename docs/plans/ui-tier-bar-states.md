# Sidebar Tier-row bar states — plan

- From: docs/reviews/tier-bar-states-2026-09-30.html
- Decided: 2026-09-30

## What and why

Give a Tier's Sidebar row three visually distinct bar states — idle, manual-producing,
auto-producing — instead of today's single cycle-bar look plus a text-only idle
fallback. This is the visual half of `docs/plans/mechanics-module-click-automation.md`
(all 4 steps merged 2026-09-30), which deliberately left the exact bar treatment for
this session.

## Decisions

Settled on the review page (docs/reviews/tier-bar-states-2026-09-30.html) and the
grilling round that followed:

- **Idle (F1, F5)**: no separate Arm button and no "idle — not producing" text. The
  whole Tier-row card becomes the click-to-arm target — anywhere except the Buy
  button — with an empty/border-toned track (F3b: no new color; `--amber` stays
  reserved for Credits figures, `--red` stays unused rather than implying idle is an
  error state).
  - Hover/focus only apply while idle (`!armed && !automated`): border brightens to
    `--cyan` on hover; once armed/automated the row reverts to `cursor: default`
    with no hover change, since clicking it then is a no-op.
  - Keyboard reach: the row gets `role="button"`, `tabIndex={0}`, and an `onKeyDown`
    handler for Enter/Space, with the same `--cyan` treatment as the focus ring —
    replacing the keyboard access a real `<button>` gave Arm for free.
- **Manual vs. auto-producing (F2, F4)**: automated Tiers get a magenta
  (`--magenta`) fill instead of cyan, reusing the AUTOMATED badge's existing color
  mapping. The AUTOMATED badge itself moves onto the bar (F4c) rather than staying a
  separate head-row element.
  - Once a Tier's `cycleLengthTicks` (already `effectiveCycleLength`-scaled per row,
    `src/App.tsx:90`) hits its floor of `1` — the fastest any Tier can ever cycle,
    per `src/sim/economy.ts:106`'s `Math.max(1, ...)` — the bar switches from an
    animating width-based fill to a full-width (`width: 100%`) static-pattern
    magenta stripe, since a 1-Tick (1-second) cycle just flickers as a normal fill.
    Threshold: `row.automated && row.cycleLengthTicks === 1`.
  - That striped fill gets a slow, continuous `background-position` scroll
    (~2-3s per loop, CSS `@keyframes`, no JS) so it still reads as "running," not
    frozen — distinct from the flicker it replaces since it never resets or snaps.

## Status
1. Idle row: click-to-arm, hover/focus, empty track: not started
2. Automated bar: magenta fill, fast-cycle stripe, badge-on-bar: built on ui/automated-bar-treatment

## Steps

1. **Idle row: click-to-arm, hover/focus, empty track.** Branch `ui/idle-row-click-to-arm`.
   Needs: none. Touches: `src/ui/Sidebar.tsx`. Replaces the `styles.unarmed` text +
   `styles.arm` button block (`Sidebar.tsx:159-166`) with: an empty/border-toned
   `cycleTrack` rendered whenever `row.owned > 0 && !row.producing` (no fill, just the
   `--border`-toned outline); the row's outer `<div style={styles.row}>` becomes the
   click target for `onArmTier(row.tierNumber)` when idle, with `role="button"`,
   `tabIndex={0}`, an `onKeyDown` handler for Enter/Space, `cursor: pointer` and a
   `--cyan` hover/focus border gated to `!row.armed && !row.automated`; the Buy
   button keeps its own `onClick` and must stop propagation so it doesn't also arm
   the Tier. Done when: an owned, idle Tier shows an empty track and no text/button,
   the whole row (not the Buy button) arms it on click or Enter/Space, and a
   producing/automated row has no hover change and isn't keyboard-focusable as a
   button. Checked by: `npx tsc --noEmit`; `live` — click and Tab+Enter an idle row
   in the running dev server, confirm the Buy button still only buys.

2. **Automated bar: magenta fill, fast-cycle stripe, badge-on-bar.** Branch
   `ui/automated-bar-treatment`. Needs: none (independent of step 1 — different
   conditional branch of the same row, no shared state). Touches: `src/ui/Sidebar.tsx`,
   `src/ui/theme.css`. Changes `styles.cycleFill` (`Sidebar.tsx:57`) to branch on
   `row.automated`: cyan fill for manual-producing (unchanged), magenta fill for
   automated with `row.cycleLengthTicks > 1`, and a new full-width static-pattern
   magenta stripe (a `theme.css` class with a `repeating-linear-gradient` background
   and a `background-position` `@keyframes` scroll, ~2-3s loop) when
   `row.automated && row.cycleLengthTicks === 1`. Removes `styles.automatedBadge`'s
   head-row render (`Sidebar.tsx:139`) and adds a small `AUTO` label positioned at
   the bar's left edge instead, in `--magenta`, for both automated variants. Done
   when: a normal-speed automated Tier shows an animating magenta fill, a Tier at
   its 1-Tick floor shows the static scrolling stripe instead, and the AUTOMATED
   label sits on the bar rather than next to the Tier name — matching F2b/F4c in
   docs/reviews/tier-bar-states-2026-09-30.html. Checked by: `npx tsc --noEmit`;
   `live` — buy enough of Tier 1 (or wait for a low-owned automated Tier) to confirm
   the switch from animating fill to static stripe happens exactly at
   `cycleLengthTicks === 1`, not before.

## Left out on purpose

- An ADR: none of these are hard-to-reverse — pure CSS/component presentation, easy
  to change again without cost, so the dated Decisions lines above are enough.
- `CONTEXT.md`'s stale **Docked** entry, flagged in the original handout
  (`docs/reviews/ui-notes-queued.md`) — still not touched here; this plan only adds
  "click-to-arm" as new row behavior, no new glossary-worthy player-facing term.
