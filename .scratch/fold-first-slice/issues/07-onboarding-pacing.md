Type: grilling
Status: resolved
Blocked by: 01, 02

## Question

Decide the intended pacing to the first Fold: target wall-clock playtime for a
new player to reach a Fold worth doing (the research doc flags "first Fold
reachable within a single sitting" as a hard onboarding requirement no
reference game skips), what if any tutorial/onboarding beats guide the player
there (e.g. is Fold itself explained before it's available, or discovered), and
whether the Sector's Tier count/curve (ticket 01) and the Fold formula's K
(ticket 02) actually deliver that target pace once combined — or need
re-tuning.

## Answer

Locked via grilling. This ticket also fixes the one number every prior ticket had
deferred: Tier 1's absolute Yield, which is what actually connects the Tier curve
and Fold formula to real wall-clock pacing.

- **Target pacing confirmed**: ~15–20 minutes of active play to a worthwhile first
  Fold, as set in ticket 01 — no reason surfaced to revise it.
- **Tier 1 base Yield: 0.5 Credits/Tick** (i.e. 0.5 Credits/second, since ticket 04
  fixed 1 Tick = 1 second). Derived by simulating a greedy-optimal buyer (always
  buys whichever affordable unit has the best Yield-per-Credit ratio) against
  ticket 01's exact cost/Yield curve: at 0.5 Credits/Tick, that simulated player
  reaches ~480,000 lifetime Credits by 18 minutes and ~695,000 by 20 minutes —
  inside the ~500,000-Credit / 15–20-minute target from tickets 01–02. A real
  first-time player will likely take somewhat longer than the simulated optimal
  buyer, which is a safety margin in the right direction. Per ticket 01's own
  hand-tuning flag, this is a starting value for the spec to carry, to be validated
  against real playtesting once the sim is built — not treated as final without
  that check.
- **Fold is explained upfront, but inert until affordable**: the Fold control (per
  ticket 06's dedicated-Fold-screen launcher) is visible and labeled from the start
  of the Run, with a one-line description of what it does, but disabled/greyed with
  a "Shards if you Fold now: 0" preview — avoiding both a hidden-mechanic surprise
  and a false sense that Folding is available immediately.
- **No additional guided-tutorial beats**: the first Tier 1 purchase needs no
  highlighted prompt — ticket 06's Bay-style card with a live, labeled "Buy for 10"
  button, affordable immediately with the 50 starting Credits, is self-explanatory
  without a guided-tour overlay.

**Curve/K sanity check, as the ticket asked**: yes, the Tier cost/Yield curve
(ticket 01) and Fold formula/K (ticket 02) do deliver the target pace, but only once
this ticket's 0.5 Credits/Tick base Yield is added — neither prior ticket could
confirm this alone since neither fixed an absolute Yield value.

Domain-modeling check: Credits, Tick, Yield, Tier, Fold, Singularity Shards, and Run
are all used consistently with their existing `CONTEXT.md` definitions — no new
terms introduced, `CONTEXT.md` left untouched.

## Amendment (post-implementation, after ticket 10 existed)

Tier 1's base Yield retuned from 0.5 to **0.25 Credits/Tick**. The `scripts/
pacing-probe.ts` script (ticket 09) — built after the Upgrade roster (ticket 10)
existed, which this ticket's original greedy-buyer simulation did not — showed
the original 0.5 value reaching 500,000 lifetime Credits in 13m4s, pulled forward
by the 5 yield Upgrades' strong Yield-per-Credit ratio (an option this ticket's
simulation never had). Re-running the probe at 0.25 lands the same 500,000-Credit
target at 15m25s, restoring the 15-20 minute window without touching the Fold
threshold or K (ticket 02) at all. See spec.md §7/§11 for the full record,
including a residual felt-experience nuance (Tier 5 isn't owned yet at that
point) flagged for playtesting rather than treated as a blocker.
