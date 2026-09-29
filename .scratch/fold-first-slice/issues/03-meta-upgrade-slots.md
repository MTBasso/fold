Type: grilling
Status: resolved

## Question

Decide how deep the Meta-Upgrade system goes in the first slice. The research doc
(Trimps' Heirlooms, Antimatter Dimensions' Glyphs) argues prestige rewards land
harder as a build with tradeoffs than as an undifferentiated multiplier pool, and
recommends a simple slot system (e.g. 3 slots, more unlocking with later Folds) as
a cheap way to get that.

For this slice specifically: how many Meta-Upgrades exist at launch, are they
slotted or just an unlocked list, what do they modify (flat Yield multiplier per
Tier? cost reduction? something else?), and is slot expansion even reachable within
the first slice's intended playtime — or is "slots" itself Not yet specified /
fog until a later Fold-count is designed.

## Answer

Locked via grilling, anchored to ticket 02's finding that the first Fold pays out
exactly 3 Singularity Shards:

- **Pool size**: 3 Meta-Upgrades at launch — sized to match the first Fold's 3-Shard
  payout so that Fold produces a real "which one first" decision immediately.
- **Slotted**: yes, 3 fixed slots (one per Meta-Upgrade in the launch pool). Even
  though the early economy likely only lets a player afford one on their very first
  Fold, fixing slots now (rather than an unlimited list) sets up the "build with
  tradeoffs" shape the research doc argues for, at no extra spec cost for this size
  of pool.
- **Effects** (three distinct axes, not three copies of one lever):
  1. **+10% Yield**, all Tiers, all Generators.
  2. **-10% cost**, all Tiers (applies to the base cost, not the 1.15× per-unit
     multiplier).
  3. **+20 starting Credits** (2× Tier 1's base cost, per ticket 01) at the
     start of every future Run. *(Magnitude pinned during spec assembly —
     the original grilling session locked the effect's existence and cost
     but left the number open; see spec.md §11.)*
- **Cost**: 1 Singularity Shard each (3 total to own all three) — matches the first
  Fold's 3-Shard payout exactly: afford your first pick on Fold #1, own all three by
  Fold #3.
- **Slot expansion beyond 3**: explicitly out of reach for this slice and left as
  fog, not a decision made here — a player can't even fill 3 slots within this
  slice's scope (it ends at the first Fold), let alone reach a point where more slots
  would matter. Moved to the map's **Not yet specified** section for a future effort
  once further-Fold pacing is designed.

Domain-modeling check: Meta-Upgrade, Singularity Shards, Yield, Tier, Credits, and
Run are all used consistently with their existing `CONTEXT.md` definitions — no new
terms introduced, `CONTEXT.md` left untouched.
