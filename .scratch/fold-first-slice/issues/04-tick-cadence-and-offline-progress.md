Type: grilling
Status: open

## Question

Lock the Tick engine mechanics: what real-world interval does one Tick correspond
to (e.g. 100ms, 1s), does the UI interpolate between Ticks or just re-render on
Tick, and how is offline progress computed — on load, is elapsed wall-clock time
since the last save converted into an equivalent number of Ticks and simulated in
a batch, or approximated some other way?

Also decide: is offline progress capped (e.g. max 8 hours accrued) or uncapped, and
what does the player see when they return (a silent catch-up, or a "while you were
away" summary)?
