# Module click-to-produce, per-Tier automation, and Planet resources: options

Judged: the mechanical gap between today's pure-idle production model
(`src/sim/tickEngine.ts`, `economy.ts`) and the requested Adventure-Capitalist-style
pivot (manual click to start a Module producing, a per-Module upgrade that automates
it, and unique per-Planet resources that give a reason to move the Mothership) —
against `CONTEXT.md`'s glossary, ADR 0001/0002, and `.scratch/solar-system-placement/map.md`.

**Contract confirmed with the user:** today every owned Module tier produces
automatically every Tick, all 6 Tiers simultaneously (ADR 0002 — reverted away from
exclusive-to-Docked specifically because idle Tiers felt wrong); Docking is free,
instant, and only grants a ×3 multiplier (`DOCKED_PRODUCTION_BONUS`), not a
production gate; `src/sim` must stay pure; per-Planet resources and any
click/automation mechanic are new territory with no existing invariant to preserve,
but also no prior art to reuse — this review is deciding shape, not fixing a bug.

Pick one option per finding (e.g. `F1b, F2a`) and send them back in chat.

---

## F1 · What does a "click" actually do to a Tier's production cycle? `high`

Clicking has no home in the current model: `advanceTicks`/`advanceCycles` are pure
functions of elapsed time and owned count, with no concept of a per-Tier on/off
state. ADR 0002 was written specifically to kill the idea of a Tier sitting idle
("all of the modules should generate income at the same time... not as intended") —
a literal per-click tap model reopens that exact complaint for every un-automated
Tier, so the two options below differ in how much of that regression they reintroduce.

Evidence: `src/sim/tickEngine.ts:31` (`advanceTicks` has no manual-trigger input),
`docs/adr/0002-simultaneous-planet-production.md` (the idle-Tier complaint this
mechanic risks reintroducing).

| Option | What it does | Trade-off | Tier 1 (owned 5, `cycleLengthTicks=1`) | Tier 6 (owned 1, `cycleLengthTicks=15`) |
|---|---|---|---|---|
| **F1a · Now** | Every owned Tier auto-produces every Tick, no input needed | leave as it is | 5 × 0.25 × 1.05 = **1.3125 cr/tick**, forever, unconditionally | 1 × 3888 × 1.05 × 15 = **61,236 cr per 15-tick cycle**, forever, unconditionally |
| **F1b · Click arms the cycle** | A new `armed: boolean` per Tier; the existing cycle math runs only while armed; one click sets it, and it stays armed (until Fold) unless something un-arms it | preserves ADR 0002's pacing/timing exactly once armed — the only change is a one-time "turn it on" gate | 0 cr/tick until clicked once, then identical 1.3125 cr/tick | 0 until clicked once, then identical 61,236 cr/15-tick cycle |
| **F1c · Click is a manual tap payout** | Clicking instantly pays out one cycle's worth of Credits, bypassing the Tick timer entirely for un-automated Tiers | breaks pacing: a player can spam-click Tier 6 for 61,236 cr repeatedly without waiting the 15-tick cycle at all, since there's no cooldown tied to the sim clock | spam-clickable for 1.3125 cr each, indistinguishable from auto since `cycleLengthTicks=1` | spam-clickable for **61,236 cr per click**, no 15-tick wait — trivializes the highest tier's pacing |

Note: F1b is the one that actually matches "click to start producing, then an
upgrade that runs it for us" as stated — F1c is closer to a Cookie-Clicker tap
mechanic, a different genre fit, and is flagged here mainly because it's the
literal reading of "manually click on the modules."

---

## F2 · What happens to an un-automated Tier while the player is offline? `high`

`offlineProgress.ts` computes a closed-form payout from `elapsedTicks` and
`cycleProgressTicks` alone — it has no concept of "was this Tier armed/manual the
whole time." Once F1 introduces a per-Tier on/off state, offline catch-up has to
decide whether un-automated Tiers keep earning while the tab is closed, or that's
exactly the incentive to buy the automation Upgrade.

Evidence: `src/sim/offlineProgress.ts` (closed-form catch-up, no armed/manual
concept today), `PROJECT_OUTLOOK.md` finding #1 (this project has already shipped
one offline-reconciliation bug from a half-modeled Tier state — the same class of
mistake is easy to repeat here).

| Option | What it does | Trade-off | Tier 1, un-automated, 2s offline gap | Tier 6, un-automated, 10 min offline gap |
|---|---|---|---|---|
| **F2a · Now (baseline)** | No armed/automated concept exists; every Tier always earns offline, same as live | leave as it is — but this is the exact behavior an automation Upgrade needs to differentiate itself from | 2 ticks × 1.3125 = **2.625 cr** | 40 completed cycles × 61,236 = **2,449,440 cr** |
| **F2b · Un-automated Tiers earn 0 offline** | Automated Tiers get full offline catch-up (same math as today); un-automated ones accrue nothing until the player returns and clicks again | the clean AdCap read — "buy the manager or your production stops the moment you leave" — but a returning player with several un-automated high Tiers loses everything they would've earned today | **0 cr** (must return and click) | **0 cr** (must return and click) |
| **F2c · "Armed" persists across offline like automated does** | Clicking once arms a Tier forever (until Fold); armed-but-manual and automated behave identically offline | technically simplest, but self-defeating: since arming is free and one-time, there's no ongoing reason to ever buy the automation Upgrade for offline gains — it only would matter for whatever manual-click benefit F1 attaches (e.g. a click-only Yield bonus) | 2.625 cr (identical to automated) | 2,449,440 cr (identical to automated) |

Note: F2c only makes sense paired with F1b *and* a manual-click bonus (e.g. clicking
gives a small Yield spike unavailable to automated Tiers) — otherwise automation
Upgrades have no offline value proposition at all.

---

## F3 · Where does "this Tier runs itself" live in the data model? `medium`

`UpgradeEffect` (`types.ts:23-26`) is a closed union of three numeric-multiplier
kinds, and every consumer (`ownedEffects`, `effectiveUnitYield`,
`effectiveBaseCost`) assumes an effect is something to fold into a multiplier.
"Automate this Tier" isn't a multiplier — it's a lifecycle switch — so it can't be
expressed in the existing union without changing what every consumer of
`UpgradeEffect` has to handle.

Evidence: `src/sim/types.ts:23-26` (closed `UpgradeEffect` union), `src/sim/economy.ts:14-22`
(`ownedEffects` assumes every roster entry resolves to a foldable multiplier effect).

| Option | What it does | Trade-off |
|---|---|---|
| **F3a · Now** | No way to express "auto-produce" at all — `UpgradeEffect` has no relevant variant | leave as it is; F1/F2 can't be built without picking b or c here |
| **F3b · New `autoProduce` UpgradeEffect kind, checked directly** | Add `{ kind: "autoProduce"; tierScope: number }` to the union; the click/production-gating code checks `run.upgradesOwned` for it directly rather than through `effectiveUnitYield`'s multiplier fold | reuses `upgrades.ts`'s existing purchase flow (`canPurchaseUpgrade`/`purchaseUpgrade`) and `UPGRADE_ROSTER` as-is; only the production-gating call site needs a new branch, not a new subsystem |
| **F3c · Separate `AUTOMATOR_ROSTER` + its own purchase module** | Mirrors `upgrades.ts`'s shape in a new file dedicated to automation purchases | cleaner conceptual separation (numeric modifiers vs. lifecycle switches) but duplicates `canPurchaseUpgrade`/`purchaseUpgrade`'s ~20 lines almost verbatim for one new effect kind |

---

## F4 · How do per-Planet unique resources connect to the click/automate loop? `high`

This is the question you asked directly: there's no resource concept beyond the
single global `credits: number` (`RunSaveState`, `types.ts:42`) to connect to
anything yet. The two shapes below are the two structurally different answers —
no formula exists today to compute an example from, so this finding is judged
structurally rather than numerically (per this project's own rule: don't invent a
balance number that doesn't exist yet).

Evidence: `src/sim/types.ts:41-53` (only `credits` exists, no per-resource field),
`CONTEXT.md`'s Docked definition ("switching... is free and instant" — currently no
cost or reason *not* to just sit at whichever Planet has the best multiplier).

| Option | What it does | Trade-off |
|---|---|---|
| **F4a · Now** | No per-Planet resource; the only reason to dock anywhere is the ×3 multiplier, which never expires or gets spent | leave as it is — "unique resources" stays purely cosmetic/undesigned |
| **F4b · Planet resource gates that Tier's automation Upgrade** | Each Planet's unique resource (earned only while docked/producing there) is what that Tier's `autoProduce` Upgrade costs, instead of Credits | directly answers your question: you *must* visit and manually run a Tier long enough to bank its resource before you can automate it and move on — bounded visits, not permanent residency, which is the actual "reason to move" |
| **F4c · Planet resource is a one-time collectible unlock** | Visiting a Planet once banks a permanent passive bonus (like a Meta-Upgrade), not a spendable currency | simpler to build, but "unique resource" degrades into a checklist/trophy — no recurring reason to return to an already-visited Planet, weaker tie to the click/automate loop than F4b |

Note: F4b is the option that actually load-bears your stated goal ("connect this
mechanic to the modules working as adventure capitalist") — F4a/F4c leave that
connection unbuilt.

---

## F5 · Does clicking (and the resource it might gather) require being Docked there? `medium`

If clicking or resource-gathering only works at the currently-Docked Planet, that
reintroduces de facto exclusivity for manual/un-automated Tiers — the exact
regression ADR 0002 shipped to fix, just moved from "production" onto "clicking."

Evidence: `src/sim/economy.ts:72-74` (`effectivePlanetMultiplier` — docking is
already the only per-Tier state distinction that exists), `docs/adr/0002-simultaneous-planet-production.md`
(the reported bug this option risks reintroducing under a new name).

| Option | What it does | Trade-off | Tier 1 (owned 5), Mothership docked at Tier 3 |
|---|---|---|---|
| **F5a · Now** | No clicking exists; irrelevant — all Tiers produce regardless of dock location | leave as it is; baseline for comparison | 1.3125 cr/tick (unaffected by dock location) |
| **F5b · Clicking works on any owned Tier, dock-independent** | Docking still only grants its ×3 multiplier to whichever Tier it's parked at; clicking/automating is available everywhere | consistent with ADR 0002's "simultaneous" philosophy — the input method changes, not the location rule | Still clickable/automatable; still earns **1.3125 cr/tick** once armed, regardless of not being Docked here |
| **F5c · Clicking only works at the Docked Tier** | A Tier you're not currently docked at can't be clicked or armed | reintroduces the pre-ADR-0002 idle-Tier problem for every un-automated Tier you're not standing on — flagged as breaking ADR 0002's settled rule, allowed only if that reversal is intentional | **0 cr/tick** while un-automated and not Docked here — production silently stalls exactly like the bug ADR 0002 was written to kill |

---

## F6 · How does the UI show "why isn't this Tier producing"? `medium`

This exact class of bug already happened once: ADR 0002 records the Sidebar computing
a non-zero Contribution/cycle-bar for a Tier that was actually earning zero under
the old exclusive-docking model — "the UI and sim disagreed about what a Module was
doing." A manual/automated split reintroduces a second axis (armed vs. not) that the
Sidebar has to represent correctly from day one.

Evidence: `src/ui/Sidebar.tsx:136-140` (cycle bar renders unconditionally whenever
`owned > 0`, with no not-producing state today since none is needed), ADR 0002's
own postmortem paragraph.

| Option | What it does | Trade-off | Tier row's `producing` flag, owned>0, not yet clicked, not automated |
|---|---|---|---|
| **F6a · Now** | Cycle bar always reflects real progress — correct today because production is unconditional | leave as it is; breaks the instant F1 ships, since the bar would show movement for a Tier that isn't actually earning | `producing = true` always (no other state exists) |
| **F6b · Add an explicit `producing` derived flag the Sidebar branches on** | Un-armed Tiers render a static/greyed bar plus a "click to start" affordance instead of the normal cycle fill | directly closes the exact gap ADR 0002's postmortem flagged — one derived boolean, one branch in `Sidebar.tsx` | `producing = false`, bar shows idle state |
| **F6c · No distinct visual, just gate the buy/click target itself** | The cycle bar keeps rendering as-is; only the click button's enabled state changes | cheaper to build but repeats the exact "UI and sim disagree" failure mode from the ADR 0002 postmortem — the bar would visually imply production that isn't happening | `producing` not modeled in the UI at all — bar still animates on stale/frozen progress |
