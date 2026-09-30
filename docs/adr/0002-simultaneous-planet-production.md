# 0002: Mothership production is simultaneous across every owned Planet

Status: accepted

Supersedes [ADR 0001](0001-exclusive-docked-production.md).

ADR 0001 made production exclusive to the Docked Planet so choosing a Planet
would be a real decision. In practice this meant every non-Docked Tier a
player owned sat idle, and the Sidebar's own "Contribution" figure and cycle
bar already computed a non-zero rate for those Tiers (`Sidebar.tsx`) while
silently zeroing it out and showing "idle — Dock here to produce" — the UI
and the sim disagreed about what a Module was doing. Reported directly by
Matheus: "all of the modules should generate income at the same time... our
modules are working not as intended."

This reverses the exclusivity: every owned Tier accrues its own production
cycle every Tick, same as the pre-ADR-0001 model. Docking is kept meaningful
by a multiplier instead of an on/off switch:

- `TierConfig.productionMultiplier` (`src/sim/types.ts`, `src/sim/data.ts`):
  a per-Planet base multiplier, applied to every Tier regardless of Docked
  state. Set to a neutral `1` on all six Planets for this initial pass —
  the field exists so individual Planets can be tuned later without another
  signature change; no such tuning has happened yet.
- `DOCKED_PRODUCTION_BONUS` (`src/sim/economy.ts`, currently `3`): an extra
  multiplier applied only to whichever Planet is currently Docked, on top of
  its own `productionMultiplier`.

## Consequences

- `economy.ts:advanceCycles` iterates every owned Tier again (was: reads only
  `dockedTierNumber`) — a real behavioral change, not additive. Every test
  that asserted "only the Docked Tier pays out / advances" was rewritten to
  assert the opposite (`economy.test.ts`, `tickEngine.test.ts`,
  `offlineProgress.test.ts`).
- The existing cost/Yield curve (`SECTOR_ALPHA_TIERS`, tuned for ADR 0001's
  single-Tier-at-a-time pacing via `scripts/pacing-probe.ts`) was no longer
  balanced once this landed — total earn rate jumped sharply now that every
  owned Tier contributes instead of one (20m32s to the 500k-Credit target at
  the neutral-1 `productionMultiplier` baseline, vs. the ~15-20min target).
  Re-measured and retuned immediately after: `productionMultiplier` set
  uniformly to `1.05` on every Planet brought it to 19m34s, back in range.
  `scripts/pacing-probe.ts` itself still models a single-Tier-at-a-time buyer
  (per its own doc comment) — its purchase strategy is unaffected by this ADR
  since Module purchases were never Docked-gated, so it remains a reasonable,
  if not perfectly optimal, proxy for pacing under simultaneous production.
- `App.tsx`'s TopBar rate now sums every owned Tier (`economy.ts:totalRatePerSecond`),
  not just the Docked one; a second, Docked-only rate is threaded separately
  to `PlanetMap`'s per-planet badge.
- `Sidebar.tsx`'s Modules tab shows every row's real Contribution and cycle
  bar (no more "idle — Dock here to produce"), plus a small "DOCKED
  ×`DOCKED_PRODUCTION_BONUS`" badge so the still-real docking bonus is visible.
- Module purchases were already not Docked-gated (ADR 0001's own note); that
  is unchanged.
