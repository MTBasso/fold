Type: grilling
Status: resolved
Blocked by: 01

## Question

Lock the Fold reward formula and its tuning constant: confirm (or revise) the
research doc's recommendation of
`Singularity Shards = floor((lifetime Credits this Run / K) ^ (1/3))`, and choose K
such that the first Fold is reachable within a single sitting given the Tier
cost/Yield curve settled in ticket 01.

Also decide: does a Fold require a minimum Shard payout to be worth doing (a floor
below which the game discourages Folding), and is there a UI-visible "Shards if you
Fold now" preview.

## Answer

Locked via grilling, building directly on ticket 01's Tier cost/Yield curve:

- **Formula confirmed as-is**: `Singularity Shards = floor((lifetime Credits this
  Run / K) ^ (1/3))`. No change to the research doc's recommended cube-root shape —
  nothing about Fold's numbers argues for a different exponent.
- **Target lifetime Credits at "Fold is worth it"**: ~500,000 Credits. Chosen against
  ticket 01's cost curve so a first-time player has a meaningful spread of units
  across most Tiers (Tier 5 affordable, Tier 6 in view but not necessarily maxed) by
  the ~15–20 minute pacing anchor, without requiring the ladder fully cleared.
- **First Fold's Shard payout**: 3 Shards at the 500,000-Credit mark — large enough
  to feel like a real reward (affords an early Meta-Upgrade), small enough that the
  second Run still has to earn its own progress.
- **K = 18,500** — derived as `500,000 / 3³ ≈ 18,519`, rounded to a clean 18,500.
- **Minimum-Shard floor**: Folding is disabled below a 1-Shard payout. A 0-Shard Fold
  is pure downside with no reward, so it shouldn't be triggerable, accidentally or
  otherwise.
- **UI preview**: a live "Shards if you Fold now" number is always visible, not
  hidden until commit — every game in the research doc surfaces this, and hiding it
  would make Folding a blind, punish-curiosity decision.

Domain-modeling check: Singularity Shards, Fold, Run, and Credits are all used
consistently with their existing `CONTEXT.md` definitions — no new terms introduced,
`CONTEXT.md` left untouched (concrete numbers belong here, not in the glossary).
