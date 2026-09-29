Type: grilling
Status: resolved

## Question

Lock the Tick engine mechanics: what real-world interval does one Tick correspond
to (e.g. 100ms, 1s), does the UI interpolate between Ticks or just re-render on
Tick, and how is offline progress computed — on load, is elapsed wall-clock time
since the last save converted into an equivalent number of Ticks and simulated in
a batch, or approximated some other way?

Also decide: is offline progress capped (e.g. max 8 hours accrued) or uncapped, and
what does the player see when they return (a silent catch-up, or a "while you were
away" summary)?

## Answer

Locked via grilling, informed by `docs/research/increMon-save-format.md`'s finding
that offline-progress bookkeeping requires Run-scoped state to actually be
persisted (unlike increMon, which discards `RunState` entirely):

- **Tick interval**: 1 second per Tick. Collapses `CONTEXT.md`'s Yield-per-Tick vs.
  Rate-per-second distinction to the simplest case for this slice (numerically
  identical at baseline) with no loss of future headroom for a finer-grained Tick.
- **UI interpolation**: the UI smoothly animates Credits counting up between Ticks;
  actual state only changes on-Tick, exactly as `CONTEXT.md`'s existing Tick
  definition already anticipates.
- **Offline progress computation**: a single closed-form calculation on load —
  `elapsed Credits = sum(ownedUnits × Yield per Tier) × elapsedTicks` — not a
  Tick-by-Tick replay loop, since no formula changes while the player is away.
- **Offline cap**: 8 hours maximum accrued. Prevents a long absence from blowing
  through the hand-tuned Tier 6 / first-Fold breakpoints from tickets 01 and 02
  without the player ever engaging with the loop.
- **Return experience**: an explicit "while you were away" summary (elapsed time +
  Credits earned) shown once on load, not a silent catch-up.

Domain-modeling check: Tick, Yield, Credits, and Rate are all used consistently with
their existing `CONTEXT.md` definitions — no new terms introduced, `CONTEXT.md` left
untouched.
