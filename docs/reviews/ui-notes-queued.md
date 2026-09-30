# UI notes queued for the next judge-ui session

Raised by Matheus 2026-09-30 while picking options on
`docs/reviews/module-click-mechanic-2026-09-30.md` (F6 — "how does the UI show why a
Tier isn't producing"). Not resolved there on purpose: F6 was picked as a custom
variant, not a/b/c, and the exact visual belongs to `judge-ui`, not `judge-mechanics`.

- A Tier that is owned but not yet armed/clicked (see F1b/F6b in the mechanics review)
  needs a **muted/idle progress-bar state** distinct from its normal producing state.
- A Tier that is owned, automated (bought the automation Upgrade — F3b), and producing
  very fast needs its **own third bar state**, visually distinct from both the idle
  state above and today's normal manual/producing bar — fast-cycling Tiers (e.g. a
  1-tick `cycleLengthTicks`) currently just look like a flicker, not "running itself."
- Underlying data note (not a UI decision, just what the UI will need once built): the
  mechanics plan exposes a `producing: boolean` per Tier row (F6b) plus whatever
  automated flag F3b adds — the next judge-ui session can design the three visual
  states (idle / manual-producing / auto-producing) off those two booleans without
  needing new sim data.
