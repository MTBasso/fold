/**
 * Pacing probe: does a greedy-optimal buyer reach a worthwhile first Fold within
 * the ~15-20 minute target (spec.md §7)? Checked in (not purely manual
 * playtesting) so re-checking pacing after any curve/roster change is a one-line
 * command — mirrors increMon's scripts/switch-probe.ts pattern. Prints the result,
 * no pass/fail: the 15-20min target is a hand-tune anchor that will move as the
 * curve is retuned (spec.md §11), not a correctness assertion.
 *
 * Every owned, armed Tier actually produces simultaneously (ADR 0002 — Docking no
 * longer gates Credits production, only resource-gathering, per the plan's Q2), but
 * the buyer's *spending* stays single-Tier-at-a-time as a simplifying heuristic:
 * every Tick it spends all affordable Credits on the *currently Docked* Tier only —
 * its next unit, or (ratio mode) its own unlocked yield Upgrade. The moment that
 * Tier's Planet unlock advances (mothership/planets.ts's existing ≥1-owned rule),
 * the buyer redocks onto the newly-unlocked Planet and continues there. The Tier 6
 * cost-reduction Upgrade has no Yield-per-Credit of its own (it's a brick-wall
 * mitigation, not a pacing lever, per spec.md §3), so the pure-ratio buyer
 * effectively never buys it while docked at Tier 6 — its ratio is always 0, and
 * the next unit is always cheaper/better while affordable.
 *
 * Arming (plan step 1) and autoProduce (step 2) are modeled honestly, not
 * hardcoded: every owned, un-automated Tier is re-armed (clicked) the instant its
 * single-use arming lapses — free and immediate for this idealized buyer, matching
 * spec.md §7's "active play" framing — and the buyer spends the Docked Planet's
 * gathered resource on that Tier's autoProduce Upgrade the moment it's affordable,
 * since automating has no Credits opportunity cost. Because redocking still happens
 * the instant the next Planet unlocks (see above), an early Tier is rarely Docked
 * long enough to gather its own autoProduce cost before the buyer moves on — this
 * probe does not model staying put to "bank the resource" (the plan's own framing);
 * it only confirms the mechanic is reachable and doesn't distort the Credits
 * target, which is what spec.md §7 actually gates on.
 *
 * --buyAllUpgrades switches strategy: instead of ratio-first, the buyer grabs any
 * affordable, unlocked, not-yet-owned Upgrade *scoped to the currently Docked
 * Tier* (cheapest first, including Tier 6's cost Upgrade once Docked there) ahead
 * of that Tier's next-unit purchase, falling back to ratio-based unit buying only
 * once the Docked Tier's own Upgrades are all owned. Answers "how does pacing look
 * for a completionist who prioritizes owning every reachable Upgrade" rather than
 * "how fast can a purely rational buyer reach the target."
 *
 *   npx tsx scripts/pacing-probe.ts
 *   npx tsx scripts/pacing-probe.ts --target 750000 --maxMinutes 40
 *   npx tsx scripts/pacing-probe.ts --buyAllUpgrades
 */
import { SECTOR_ALPHA_TIERS, STARTING_CREDITS, UPGRADE_ROSTER } from "../src/sim/data.js";
import { advanceCycles, collectActiveEffects, effectiveBaseCost, effectiveUnitYield, hasAutoProduce, nextUnitCost } from "../src/sim/economy.js";
import { shardsForLifetimeCredits } from "../src/sim/fold.js";
import { dockAt, gatherPlanetResources, recomputeHighestPlanetUnlocked } from "../src/sim/planets.js";
import type { RunSaveState, UpgradeConfig } from "../src/sim/types.js";

// The credits-ratio purchase phase only ever spends Credits, so a
// resource-priced Upgrade (the autoProduce roster) is unaffordable to it by
// construction — that roster is bought separately, below, whenever the
// Docked Planet has gathered enough of its own resource (see the
// buyAutoProduceIfAffordable phase).
function creditsCost(upgrade: UpgradeConfig): number {
  return upgrade.cost.kind === "credits" ? upgrade.cost.amount : Number.POSITIVE_INFINITY;
}

/** The `autoProduce` Upgrade priced in tierNumber's own Planet resource, if any. */
function autoProduceUpgradeFor(tierNumber: number): UpgradeConfig | undefined {
  return UPGRADE_ROSTER.find((u) => u.effect.kind === "autoProduce" && u.effect.tierScope === tierNumber);
}

interface Args {
  target: number;
  maxMinutes: number;
  buyAllUpgrades: boolean;
}

function parseArgs(): Args {
  const argv = process.argv.slice(2);
  const get = (flag: string, fallback: number) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? Number(argv[i + 1]) : fallback;
  };
  return {
    target: get("--target", 500_000),
    maxMinutes: get("--maxMinutes", 60),
    buyAllUpgrades: argv.includes("--buyAllUpgrades"),
  };
}

interface PurchaseOption {
  label: string;
  cost: number;
  /** Immediate Credits/Tick gained if bought now, for the Docked Tier. */
  yieldGain: number;
  apply: () => void;
}

function simulate(args: Args) {
  let run: RunSaveState = {
    credits: STARTING_CREDITS,
    lifetimeCreditsThisRun: 0,
    modulesOwned: [0, 0, 0, 0, 0, 0],
    cycleProgressTicks: [0, 0, 0, 0, 0, 0],
    upgradesOwned: [],
    lastTickAtMs: 0,
    dockedTierNumber: 1,
    highestPlanetUnlocked: 1,
    // Starts unarmed, same as a real new Run (save.ts) — the buyer re-arms
    // every owned, un-automated Tier every Tick below, modeling an attentive
    // player during the "active play" window spec.md §7 measures against.
    armedTiers: [false, false, false, false, false, false],
    planetResourcesOwned: [0, 0, 0, 0, 0, 0],
  };

  const checkpoints = [10, 15, 18, 20, 25, 30].map((min) => ({ atTick: min * 60, printed: false }));
  let reachedTargetAtTick: number | null = null;

  const maxTicks = args.maxMinutes * 60;

  // Recomputed from run.upgradesOwned on every call, not captured once per tick —
  // an Upgrade bought mid-tick (by either purchase phase below) must affect the
  // very next yield calculation, not wait until the following tick.
  const perTickYield = (tierNumber: number) => {
    const tier = SECTOR_ALPHA_TIERS[tierNumber - 1];
    if (!tier) throw new Error(`Unknown Tier ${tierNumber}`);
    const activeEffects = collectActiveEffects(run.upgradesOwned, []);
    return effectiveUnitYield(tierNumber, tier.unitYield, activeEffects);
  };

  for (let tick = 0; tick <= maxTicks; tick++) {
    const dockedTier = run.dockedTierNumber;
    const dockedIndex = dockedTier - 1;
    const tierConfig = SECTOR_ALPHA_TIERS[dockedIndex];
    if (!tierConfig) throw new Error(`Unknown Docked Tier ${dockedTier}`);

    // Re-arm (click) every owned, un-automated Tier that isn't already armed —
    // modeling an attentive player during the "active play" window spec.md §7
    // measures against; arming itself costs nothing, so a greedy-optimal buyer
    // always re-clicks the instant a Tier's single-use arming lapses.
    {
      const armEffects = collectActiveEffects(run.upgradesOwned, []);
      const armedTiers = [...run.armedTiers] as RunSaveState["armedTiers"];
      for (let i = 0; i < SECTOR_ALPHA_TIERS.length; i++) {
        if ((run.modulesOwned[i] ?? 0) > 0 && !armedTiers[i] && !hasAutoProduce(i + 1, armEffects)) {
          armedTiers[i] = true;
        }
      }
      run = { ...run, armedTiers };
    }

    // --buyAllUpgrades: grab any affordable, unlocked, unbought Upgrade scoped to
    // the Docked Tier (cheapest first, including Tier 6's cost Upgrade once
    // Docked there — the ratio-based purchase phase below would otherwise never
    // touch it).
    if (args.buyAllUpgrades) {
      for (;;) {
        const purchasable = UPGRADE_ROSTER.filter((upgrade) => {
          if (run.upgradesOwned.includes(upgrade.id)) return false;
          const tierScope = upgrade.effect.kind === "startingCredits" ? null : upgrade.effect.tierScope;
          if (tierScope !== dockedTier) return false; // single-Tier-at-a-time: only the Docked Tier's own Upgrades are worth buying now
          if ((run.modulesOwned[dockedIndex] ?? 0) < 1) return false; // locked until >=1 owned, per spec §3
          return creditsCost(upgrade) <= run.credits;
        });
        if (purchasable.length === 0) break;
        purchasable.sort((a, b) => creditsCost(a) - creditsCost(b));
        const cheapest = purchasable[0];
        if (!cheapest) break;
        run = { ...run, credits: run.credits - creditsCost(cheapest), upgradesOwned: [...run.upgradesOwned, cheapest.id] };
      }
    }

    // Spend everything else affordable on the Docked Tier, best-ratio-first,
    // until nothing affordable is left.
    for (;;) {
      const activeEffects = collectActiveEffects(run.upgradesOwned, []);
      const options: PurchaseOption[] = [];

      const effectiveBase = effectiveBaseCost(dockedTier, tierConfig.baseCost, activeEffects);
      const unitCost = nextUnitCost(effectiveBase, run.modulesOwned[dockedIndex] ?? 0);
      options.push({
        label: `Tier ${dockedTier} unit`,
        cost: unitCost,
        yieldGain: perTickYield(dockedTier),
        apply: () => {
          const modulesOwned = [...run.modulesOwned] as RunSaveState["modulesOwned"];
          modulesOwned[dockedIndex] = (modulesOwned[dockedIndex] ?? 0) + 1;
          run = { ...run, modulesOwned };
        },
      });

      if (!args.buyAllUpgrades) {
        for (const upgrade of UPGRADE_ROSTER) {
          if (run.upgradesOwned.includes(upgrade.id)) continue;
          if (upgrade.effect.kind !== "yieldMultiplier") continue; // Tier 6's cost Upgrade has no Yield-per-Credit — see header
          if (upgrade.effect.tierScope !== dockedTier) continue; // single-Tier-at-a-time: only the Docked Tier's own Upgrade is reachable value right now
          if ((run.modulesOwned[dockedIndex] ?? 0) < 1) continue; // locked until >=1 owned, per spec §3
          const currentTierYield = (run.modulesOwned[dockedIndex] ?? 0) * perTickYield(dockedTier);
          const yieldGain = currentTierYield * (upgrade.effect.magnitude - 1);
          options.push({
            label: upgrade.id,
            cost: creditsCost(upgrade),
            yieldGain,
            apply: () => {
              run = { ...run, upgradesOwned: [...run.upgradesOwned, upgrade.id] };
            },
          });
        }
      }

      const affordable = options.filter((o) => o.cost <= run.credits && o.cost > 0);
      if (affordable.length === 0) break;

      affordable.sort((a, b) => b.yieldGain / b.cost - a.yieldGain / a.cost);
      const best = affordable[0];
      if (!best) break;

      const cost = best.cost;
      best.apply();
      run = { ...run, credits: run.credits - cost };
    }

    // Gather the Docked Planet's resource for this Tick (planets.ts), then
    // spend it on that Tier's autoProduce Upgrade the instant it's affordable
    // — automating a Tier has no Credits opportunity cost, so a
    // greedy-optimal buyer always takes it as soon as the resource allows.
    run = { ...run, planetResourcesOwned: gatherPlanetResources(run.planetResourcesOwned, dockedTier, 1) };
    const autoUpgrade = autoProduceUpgradeFor(dockedTier);
    if (autoUpgrade && !run.upgradesOwned.includes(autoUpgrade.id) && autoUpgrade.cost.kind === "planetResource") {
      const gathered = run.planetResourcesOwned[dockedIndex] ?? 0;
      if (gathered >= autoUpgrade.cost.amount) {
        const planetResourcesOwned = [...run.planetResourcesOwned] as RunSaveState["planetResourcesOwned"];
        planetResourcesOwned[dockedIndex] = gathered - autoUpgrade.cost.amount;
        run = { ...run, planetResourcesOwned, upgradesOwned: [...run.upgradesOwned, autoUpgrade.id] };
      }
    }

    // Production accrues to the Tier that was actually Docked this Tick, before
    // any redock below takes effect — a Tier bought into this Tick still gets
    // its share of this Tick's production, mirroring the live engine where
    // buy-then-produce happen within the same Tick (tickEngine.ts).
    const activeEffects = collectActiveEffects(run.upgradesOwned, []);
    const { creditsEarned, cycleProgressTicks, armedTiers } = advanceCycles(run.modulesOwned, run.cycleProgressTicks, activeEffects, 1, run.armedTiers);
    const lifetimeCreditsThisRun = run.lifetimeCreditsThisRun + creditsEarned;
    run = { ...run, credits: run.credits + creditsEarned, cycleProgressTicks, armedTiers, lifetimeCreditsThisRun };

    // Module purchases aren't Docked-gated, but redocking is only worth doing
    // once the Docked Tier's own Planet unlock has advanced — mirrors
    // store.ts:buyModule's recompute-then-dock pattern. Single-Tier-at-a-time:
    // once the next Planet is reachable, the Mothership moves on and never
    // looks back.
    const highestPlanetUnlocked = recomputeHighestPlanetUnlocked(run);
    run = { ...run, highestPlanetUnlocked };
    if (highestPlanetUnlocked > dockedTier) {
      run = dockAt(run, highestPlanetUnlocked);
    }

    if (reachedTargetAtTick === null && lifetimeCreditsThisRun >= args.target) {
      reachedTargetAtTick = tick;
    }

    for (const checkpoint of checkpoints) {
      if (!checkpoint.printed && tick === checkpoint.atTick) {
        checkpoint.printed = true;
        const shards = shardsForLifetimeCredits(lifetimeCreditsThisRun);
        console.log(
          `t=${(tick / 60).toFixed(0).padStart(2)}min  lifetimeCredits=${lifetimeCreditsThisRun.toFixed(0).padStart(9)}  ` +
            `credits=${run.credits.toFixed(0).padStart(9)}  dockedTier=${run.dockedTierNumber}  ` +
            `modulesOwned=[${run.modulesOwned.join(",")}]  upgradesOwned=${run.upgradesOwned.length}  shardsIfFoldNow=${shards}`,
        );
      }
    }
  }

  console.log("");
  if (reachedTargetAtTick === null) {
    console.log(`Did not reach ${args.target.toLocaleString()} lifetime Credits within ${args.maxMinutes} minutes.`);
  } else {
    const minutes = Math.floor(reachedTargetAtTick / 60);
    const seconds = reachedTargetAtTick % 60;
    console.log(
      `Reached ${args.target.toLocaleString()} lifetime Credits at ${minutes}m${seconds}s ` +
        `(target: ~15-20 minutes, per spec.md §7).`,
    );
  }
}

simulate(parseArgs());
