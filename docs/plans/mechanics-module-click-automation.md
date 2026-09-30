# Module click-to-produce, automation, and Planet resources — plan

- From: docs/reviews/module-click-mechanic-2026-09-30.md
- Decided: 2026-09-30

## What and why

Move Modules from pure-idle (always producing, no input) toward an Adventure-Capitalist
shape: a Tier only produces once armed by a click, an automation Upgrade removes the
need to keep clicking it, and Planets stop being a 1:1 reskin of Tiers — each Planet
gets its own name/identity and yields a unique resource, which is what pays for that
Tier's automation. This is the connection Matheus asked for directly: you manually run
a Tier long enough at its Planet to bank the resource, automate it, and move on —
bounded visits instead of permanent residency.

## Decisions

Settled on the review page (docs/reviews/module-click-mechanic-2026-09-30.md) and the
grilling round that followed — not re-derived here:
- A Tier only produces while "armed"; one click arms it and it stays armed until Fold
  (F1b). Clicking/arming works on any owned Tier regardless of which Planet the
  Mothership is at (F5b) — dock-gating clicking was explicitly rejected as reopening
  the idle-Tier bug ADR 0002 fixed.
- An unarmed Tier earns nothing while offline; an automated Tier still gets full
  offline catch-up, same math as today (F2b).
- **Migration rule** (new, not in the review): a v3 save's already-owned Tiers
  (`modulesOwned[i] >= 1`) are grandfathered in as armed on migration — existing
  players don't lose production they already have. Only a Tier's *first-ever* unit
  purchase from this point forward initializes that Tier unarmed, forcing the new
  click-to-start flow. Owned-but-zero Tiers are irrelevant either way.
- "Runs itself" is a new `autoProduce` `UpgradeEffect` kind, checked directly by the
  production-gating code rather than folded into the multiplier accumulators (F3b).
- A Tier's `autoProduce` Upgrade is priced in that Tier's Planet's unique resource, not
  Credits (F4b) — the mechanical link between Planets and Modules.
- Planets decouple from Tiers conceptually: still 6 Planets, still one Planet per Tier
  under the hood (Q1), but a Planet gets its own name/flavor (new `planetFlavor.ts`,
  mirroring `upgradeFlavor.ts`'s existing pattern — Q3) and is never presented as "the
  Tier." Standing at a Planet is what lets you gather its resource; `DOCKED_PRODUCTION_BONUS`
  (the old Credits ×3 multiplier) is retired in favor of that resource-gathering role —
  Credits production is unaffected by which Planet you're at (Q2).
- Exact idle/auto-producing bar visuals are deliberately **not** decided here — queued
  for the next `judge-ui` session (`docs/reviews/ui-notes-queued.md`); this plan only
  wires the underlying `producing`/`autoProduce`-owned booleans a future UI needs.

**2026-09-30, mid-step-1 addendum** (Matheus, direct chat feedback during step 1's
review, not a re-run of grilling — small enough to settle in chat): two changes to
F1b as originally decided above, both implemented as part of step 1 rather than a
separate step since they're inseparable from the armed-state mechanic itself:
- **Arming is single-use, not persistent-until-Fold.** F1b's "stays armed until Fold"
  is superseded: a Tier now completes *at most one* production cycle per click, then
  flips back to unarmed and needs a fresh click — even across a long offline span
  (caps at one cycle's payout, never "however many cycles the elapsed time would
  fit"). This is what actually makes clicking a recurring action instead of a one-time
  toggle per Tier per Run; a Tier's `autoProduce` Upgrade (step 2) is what removes the
  need to keep re-arming, by never letting the Tier go unarmed in the first place —
  without this change, buying that Upgrade would have had no offline-catchup
  advantage over just clicking once early and forgetting about it, since F1b's
  original "stays armed forever" already got you full offline production for free.
- **Cycle speed scales with owned count** (AdCap's own milestone scheme, not
  something F1-F6 considered): every 25 units owned halves a Tier's cycle
  *duration*, stacking, floored at 1 Tick (`cycleSpeedMultiplier`/`effectiveCycleLength`
  in `economy.ts`). The payout per completed cycle stays pinned to the Tier's base
  `cycleLengthTicks` — the milestone shortens the wait, not the reward — so this is a
  genuine throughput increase once a Tier is automated (more fixed-size payouts per
  real second), and mostly a click-cadence improvement while manually re-arming.

## Status

1. Sim: armed state + click-to-produce gating: merged
2. Sim: automation effect + Planet resources: built on mechanics/step-2-automation-resources
3. UI: Planet identity + click/arm affordance: not started
4. Pacing retune pass: not started

## Steps

1. **Sim: armed state + click-to-produce gating.** Branch: `mechanics/step-1-armed-click`.
   Needs: none. Touches: `src/sim/types.ts` (new `armedTiers: [boolean,...6]` on
   `RunSaveState`), `src/sim/data.ts` (`SAVE_VERSION` 3 → 4), `src/sim/save.ts`
   (v3→v4 migration per the grandfathering rule above), `src/sim/economy.ts`
   (`advanceCycles` skips accrual — doesn't even advance `cycleProgressTicks` — for an
   unarmed Tier, mirroring how it already threads `dockedTierNumber`),
   `src/sim/tickEngine.ts`/`offlineProgress.ts` (thread armed state through; unarmed
   stays 0 both live and offline per F2b), `src/store.ts` (new `armTier(tierNumber)`
   action), `src/ui/Sidebar.tsx` (a click-to-arm button/state on an unarmed owned Tier
   row; expose the `producing` boolean so step 3/judge-ui can build on it without
   another sim change). Per the 2026-09-30 mid-step addendum above, also touches:
   arming is single-use (`advanceCycles` caps at one completed cycle per armed
   session, then disarms — live and offline, no "however many cycles fit" for a
   long offline span) and `cycleSpeedMultiplier`/`effectiveCycleLength` (every 25
   owned halves a Tier's cycle duration, floored at 1 Tick; payout size stays
   pinned to the base `cycleLengthTicks`), both in `economy.ts` and threaded through
   `totalRatePerSecond` and `App.tsx`'s Sidebar row calc. Done when: a migrated v3
   save's already-owned Tiers keep producing untouched; a brand-new Tier purchase
   (owned 0→1) starts unarmed and earns nothing, live or offline, until clicked;
   a Tier disarms the instant its cycle completes, requiring a fresh click for the
   next one; a Tier's cycle completes faster once owned crosses a 25-unit
   milestone. Checked by: `npm test` (new cases in `economy.test.ts`,
   `tickEngine.test.ts`, `offlineProgress.test.ts`, `save.test.ts`'s v3→v4
   migration), `npx tsc --noEmit`, `live` click-through in `npm run dev`.

2. **Sim: automation effect + Planet resources.** Branch: `mechanics/step-2-automation-resources`.
   Needs: step 1. Touches: `src/sim/types.ts` (`UpgradeEffect` gains
   `{ kind: "autoProduce"; tierScope: number }`; `RunSaveState` gains
   `planetResourcesOwned: [number,...6]`), `src/sim/data.ts` (`SAVE_VERSION` 4 → 5;
   per-Planet resource id/name/gather-rate config; 6 new `autoProduce` roster entries,
   one per Tier, priced in that Tier's Planet resource instead of `costCredits`),
   `src/sim/economy.ts` (a Tier's `isProducing` becomes `armed || ownsAutoProduce`),
   `src/sim/upgrades.ts` (`canPurchaseUpgrade`/`purchaseUpgrade` branch on cost kind —
   resource vs. Credits), `src/sim/planets.ts` (resource-gathering-while-at-a-Planet
   function, replacing `DOCKED_PRODUCTION_BONUS`'s old Credits-multiplier role per Q2),
   `src/sim/save.ts` (v4→v5 migration, `planetResourcesOwned` defaults to all-zero).
   Done when: owning a Tier's `autoProduce` Upgrade makes it produce regardless of
   `armedTiers`; buying that Upgrade spends its Planet's resource, not Credits; being at
   a Planet accrues its resource over time — matches F3b/F4b/Q2. Checked by: `npm test`
   (new `upgrades.test.ts` resource-cost cases, `economy.test.ts` auto-overrides-armed
   case, new `planets.test.ts` gathering-rate case, `save.test.ts` v4→v5 migration),
   `npx tsc --noEmit`.

3. **UI: Planet identity + click/arm affordance.** Branch: `mechanics/step-3-ui-planet-click`.
   Needs: step 2. Touches: new `src/ui/planetFlavor.ts` (name + description per
   Planet, mirrors `upgradeFlavor.ts`), `src/ui/PlanetMap.tsx` (renders each Planet's
   own name/icon from `planetFlavor.ts` instead of reusing its Tier's Module icon;
   shows resource gathered per Planet instead of a Credits rate), `src/ui/Sidebar.tsx`
   (finish wiring the click-to-arm button from step 1 against the real automation
   state from step 2; the two-vs-three-state bar redesign itself stays out of scope
   here — queued for `judge-ui`, see `docs/reviews/ui-notes-queued.md` — this step only
   makes sure the `producing`/`autoProduce`-owned data the next session needs already
   exists and is correct). Done when: `PlanetMap` shows 6 independently-named Planets
   with their own resource counters; an unarmed owned Tier in the Sidebar has a working
   click-to-arm control; an automated Tier never shows the arm control. Checked by:
   `live` click-through in `npm run dev` (arm a Tier by clicking; buy an `autoProduce`
   Upgrade with the matching Planet's resource; confirm it keeps producing unarmed),
   `npx tsc --noEmit`.

4. **Pacing retune pass.** Branch: `mechanics/step-4-pacing-retune`. Needs: step 3.
   Touches: `scripts/pacing-probe.ts` (adapt its buyer model to the arm/automate split
   if needed), `src/sim/data.ts` (whatever constants the probe flags — same
   measure-before-tuning discipline ADR 0002 used, not a guess). Done when:
   `scripts/pacing-probe.ts` runs clean against the new mechanic and the ~15–20 min
   onboarding target from `.scratch/fold-first-slice/spec.md` §7 is re-measured and
   retuned if it drifted, same precedent as ADR 0002's own retune. Checked by:
   `npx tsx scripts/pacing-probe.ts` output reviewed by Matheus (not pass/fail),
   `npm test` still green.

## Left out on purpose

- F1c (instant manual-tap payout, breaks Tier 6 pacing), F2c (armed persists offline
  forever, makes automation pointless), F3c (separate `AUTOMATOR_ROSTER` file), F4c
  (one-time collectible resource instead of a spendable one), F5c (dock-gated
  clicking, reopens the ADR 0002 idle-Tier bug) — all rejected during the review.
- The precise idle/manual/auto-producing bar visuals — queued for the next `judge-ui`
  session (`docs/reviews/ui-notes-queued.md`), not decided here.
- Lifting the 3-Meta-Upgrade cap, Sector Beta, and the still-open spatial-placement
  questions from `.scratch/solar-system-placement/map.md` (what a solar system *is*
  geometrically, free placement vs. slots) — this plan settles Planet *identity* and
  its resource tie-in, not the spatial-placement layer itself.
