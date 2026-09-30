/**
 * Pacing probe: does a greedy-optimal buyer reach a worthwhile first Fold within
 * the ~15-20 minute target (spec.md §7)? Checked in (not purely manual
 * playtesting) so re-checking pacing after any curve/roster change is a one-line
 * command — mirrors increMon's scripts/switch-probe.ts pattern. Prints the result,
 * no pass/fail: the 15-20min target is a hand-tune anchor that will move as the
 * curve is retuned (spec.md §11), not a correctness assertion.
 *
 * Production is exclusive to the Docked Tier (spec.md §3, ADR 0001), so the buyer
 * is single-Tier-at-a-time: every Tick it spends all affordable Credits on the
 * *currently Docked* Tier only — its next unit, or (ratio mode) its own unlocked
 * yield Upgrade — since nothing else is producing while undocked. The moment that
 * Tier's Planet unlock advances (mothership/planets.ts's existing ≥1-owned rule),
 * the buyer redocks onto the newly-unlocked Planet and continues there. The Tier 6
 * cost-reduction Upgrade has no Yield-per-Credit of its own (it's a brick-wall
 * mitigation, not a pacing lever, per spec.md §3), so the pure-ratio buyer
 * effectively never buys it while docked at Tier 6 — its ratio is always 0, and
 * the next unit is always cheaper/better while affordable.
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
import { advanceCycles, collectActiveEffects, effectiveBaseCost, effectiveUnitYield, nextUnitCost } from "../src/sim/economy.js";
import { shardsForLifetimeCredits } from "../src/sim/fold.js";
import { dockAt, recomputeHighestPlanetUnlocked } from "../src/sim/planets.js";
import type { RunSaveState, UpgradeConfig } from "../src/sim/types.js";

// This probe doesn't model planetResourcesOwned/gathering yet (step 2 added
// resource-priced Upgrades) — adapting the buyer to spend resources is step
// 4's job, same as the armedTiers note below. Until then, treat a
// resource-priced Upgrade as unaffordable (Infinity), same effect as the
// pre-step-2 probe never seeing it at all.
function creditsCost(upgrade: UpgradeConfig): number {
  return upgrade.cost.kind === "credits" ? upgrade.cost.amount : Number.POSITIVE_INFINITY;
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
    // Probe doesn't model the click-to-arm mechanic yet — every Tier simulated as
    // already armed. Adapting the buyer model to the arm/automate split is step 4's job.
    armedTiers: [true, true, true, true, true, true],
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

    // Production accrues to the Tier that was actually Docked this Tick, before
    // any redock below takes effect — a Tier bought into this Tick still gets
    // its share of this Tick's production, mirroring the live engine where
    // buy-then-produce happen within the same Tick (tickEngine.ts).
    const activeEffects = collectActiveEffects(run.upgradesOwned, []);
    const { creditsEarned, cycleProgressTicks } = advanceCycles(run.modulesOwned, run.cycleProgressTicks, activeEffects, 1, run.armedTiers);
    const lifetimeCreditsThisRun = run.lifetimeCreditsThisRun + creditsEarned;
    run = { ...run, credits: run.credits + creditsEarned, cycleProgressTicks, lifetimeCreditsThisRun };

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
