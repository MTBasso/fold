# 0001: Mothership production is exclusive to the Docked Planet

Status: superseded by [ADR 0002](0002-simultaneous-planet-production.md)

The pre-Mothership economy ran all 6 Tiers in parallel every Tick
(`economy.ts:advanceCycles` summed every Tier unconditionally). Introducing
the Mothership/Planet map (`.scratch/solar-system-placement/`) replaces that
with exclusive production — only the Docked Planet's Tier earns Credits,
the other 5 sit idle until redocked — to make choosing a Planet a real
decision instead of a cosmetic skin over the existing list UI.

## Consequences

- The existing cost/Yield curve (`SECTOR_ALPHA_TIERS`, tuned for simultaneous
  6-Tier production and checked via `scripts/pacing-probe.ts`) is no longer
  balanced once this lands — total earn rate drops sharply. Rebalancing is a
  deliberately separate, later ticket: the mechanism ships first, the numbers
  get retuned once it's playable and re-measured.
- `economy.ts:advanceCycles` changes from iterating every Tier to reading a
  single `dockedTierNumber` — a real signature change, not additive.
- Module purchases (the repeatable owned-count buy) are **not** Docked-gated;
  only production is. A future fixed-per-Planet-rig feature (deferred, see
  the map's "Out of scope") is expected to be Docked-gated for its own
  purchases, unlike Modules.
