Type: grilling
Status: resolved

## Question

Lock the Tier cost/Yield curve for the first Sector's Generators: how many
Generator Tiers does the first Sector have, what's the base Credit cost of Tier 1,
what per-unit cost multiplier applies as a Generator is bought repeatedly, how much
more expensive is each successive Tier's base cost, and how much more Yield does
each successive Tier produce per unit.

Ground this in the research doc's Cookie Clicker findings (flat ~1.15x per-unit
cost multiplier, ~10x base cost per Tier, ~5-10x Yield per Tier) but don't just
copy the numbers — pick values that fit this Sector's intended pacing, and flag
where AdVenture Capitalist's "hand-tune, don't trust the raw exponential" lesson
should apply (e.g. right before the first Fold becomes reachable).

Use `/domain-modeling` to confirm the resulting numbers/formulas are recorded
against the existing Tier/Yield/Generator vocabulary in CONTEXT.md, not new terms.

## Answer

Locked via grilling, grounded in `docs/research/idle-game-design-patterns.md`'s
Cookie Clicker synthesis but hand-adjusted for a 6-Tier (not dozens-of-tiers) Sector:

- **Tier count**: 6 Generator Tiers in the first Sector.
- **Tier 1 base Credit cost**: 10.
- **Per-unit cost multiplier**: flat 1.15× per unit owned, all Tiers (copied directly
  from Cookie Clicker — no reason found to deviate from the genre's most legible
  value).
- **Per-Tier base-cost multiplier**: 8× each successive Tier's base (0-owned) cost
  vs. the previous Tier — gentler than Cookie Clicker's ~10× because 6 Tiers is far
  fewer than Cookie Clicker's building count, and 10× compounded over only 6 Tiers
  would put Tier 6's raw base cost near 10 million Credits.
  - T1 = 10, T2 = 80, T3 = 640, T4 = 5,120, T5 = 40,960, T6 ≈ 327,680 (raw, pre
    hand-tuning — see below).
- **Per-Tier Yield multiplier**: 6× — one unit of Tier N+1 produces 6× the Yield of
  one unit of Tier N. Inside the researched 5–10× range.
- **Absolute Tier-1 Yield is intentionally NOT set here** — it depends on Tick
  cadence (ticket 04-tick-cadence-and-offline-progress.md, still open); the ratios
  above are what's locked, not the Credits/Tick number.
- **Pacing anchor**: a first-time player should reach a worthwhile first Fold within
  ~15–20 minutes of active play. This is the target the two hand-tune breakpoints
  below are tuned against.
- **Hand-tune breakpoints flagged** (per AdVenture Capitalist's "don't trust the raw
  exponential" lesson):
  1. Tier 6's base cost — nudge down from the raw 8× formula output if it brick-walls
     progress right before the first Fold becomes reachable.
  2. The Credit threshold at which the first Fold is "worth it" — a hand-picked
     number tied to the ~15–20 minute pacing target, not derived from the Tier
     formula at all.

Domain-modeling check: Credits, Generator, Tier, and Yield are all used consistently
with their existing `CONTEXT.md` definitions above — no new terms introduced, and
`CONTEXT.md` is left untouched since these are concrete numbers, not vocabulary
(CONTEXT.md stays glossary-only per the domain-modeling skill's rule).
