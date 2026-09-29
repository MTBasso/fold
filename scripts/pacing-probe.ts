/**
 * Pacing probe: does a greedy-optimal buyer reach a worthwhile first Fold within
 * the ~15-20 minute target (spec.md §7)? Checked in (not purely manual
 * playtesting) so re-checking pacing after any curve/roster change is a one-line
 * command — mirrors increMon's scripts/switch-probe.ts pattern. Prints the result,
 * no pass/fail: the 15-20min target is a hand-tune anchor that will move as the
 * curve is retuned (spec.md §11), not a correctness assertion.
 *
 * Simulates a buyer who, every Tick, spends all affordable Credits on whichever
 * option has the best immediate Yield-per-Credit ratio: the next unit of any
 * owned-or-ownable Tier, or any unlocked-but-unbought yield-multiplier Upgrade.
 * The Tier 6 cost-reduction Upgrade has no Yield-per-Credit of its own (it's a
 * brick-wall mitigation, not a pacing lever, per spec.md §3), so the pure-ratio
 * buyer effectively never buys it — its ratio is always 0, and something else is
 * always cheaper/better while affordable.
 *
 * --buyAllUpgrades switches strategy: instead of ratio-first, the buyer grabs any
 * affordable, unlocked, not-yet-owned Upgrade (cheapest first, all 6 including
 * Tier 6's) ahead of every Tier-unit purchase, falling back to the ratio-based
 * Tier-unit buying only once the whole roster is owned. Answers "how does pacing
 * look for a completionist who prioritizes owning every Upgrade" rather than
 * "how fast can a purely rational buyer reach the target."
 *
 *   npx tsx scripts/pacing-probe.ts
 *   npx tsx scripts/pacing-probe.ts --target 750000 --maxMinutes 40
 *   npx tsx scripts/pacing-probe.ts --buyAllUpgrades
 */
import { SECTOR_ALPHA_TIERS, STARTING_CREDITS, UPGRADE_ROSTER } from "../src/sim/data.js";
import { effectiveUnitYield, effectiveBaseCost, nextUnitCost, collectActiveEffects } from "../src/sim/economy.js";
import { shardsForLifetimeCredits } from "../src/sim/fold.js";
import type { RunSaveState } from "../src/sim/types.js";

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
  /** Immediate Credits/Tick gained if bought now. */
  yieldGain: number;
  apply: () => void;
}

function simulate(args: Args) {
  const owned: RunSaveState["generatorsOwned"] = [0, 0, 0, 0, 0, 0];
  const upgradesOwned: string[] = [];
  let credits = STARTING_CREDITS;
  let lifetimeCredits = 0;

  const checkpoints = [10, 15, 18, 20, 25, 30].map((min) => ({ atTick: min * 60, printed: false }));
  let reachedTargetAtTick: number | null = null;

  const maxTicks = args.maxMinutes * 60;

  for (let tick = 0; tick <= maxTicks; tick++) {
    // Recomputed from upgradesOwned on every call, not captured once per tick —
    // an Upgrade bought mid-tick (by either purchase phase below) must affect the
    // very next yield calculation, not wait until the following tick.
    const perTickYield = (tierNumber: number) => {
      const tier = SECTOR_ALPHA_TIERS[tierNumber - 1];
      if (!tier) throw new Error(`Unknown Tier ${tierNumber}`);
      const activeEffects = collectActiveEffects(upgradesOwned, []);
      return effectiveUnitYield(tierNumber, tier.unitYield, activeEffects);
    };

    // --buyAllUpgrades: grab any affordable, unlocked, unbought Upgrade first
    // (cheapest first, no ratio comparison — including Tier 6's, which the
    // ratio-based strategy below would otherwise never touch).
    if (args.buyAllUpgrades) {
      for (;;) {
        const purchasable = UPGRADE_ROSTER.filter((upgrade) => {
          if (upgradesOwned.includes(upgrade.id)) return false;
          const tierNumber = upgrade.effect.kind === "startingCredits" ? null : upgrade.effect.tierScope;
          if (tierNumber === null || tierNumber === "all") return false; // none in this slice's roster
          if ((owned[tierNumber - 1] ?? 0) < 1) return false; // locked until >=1 owned, per spec §3
          return upgrade.costCredits <= credits;
        });
        if (purchasable.length === 0) break;
        purchasable.sort((a, b) => a.costCredits - b.costCredits);
        const cheapest = purchasable[0];
        if (!cheapest) break;
        credits -= cheapest.costCredits;
        upgradesOwned.push(cheapest.id);
      }
    }

    // Spend everything else affordable, best-ratio-first, until nothing affordable is left.
    for (;;) {
      const options: PurchaseOption[] = [];
      const activeEffects = collectActiveEffects(upgradesOwned, []);

      for (let i = 0; i < SECTOR_ALPHA_TIERS.length; i++) {
        const tierNumber = i + 1;
        const tier = SECTOR_ALPHA_TIERS[i];
        if (!tier) continue;
        const effectiveBase = effectiveBaseCost(tierNumber, tier.baseCost, activeEffects);
        const cost = nextUnitCost(effectiveBase, owned[i] ?? 0);
        options.push({
          label: `Tier ${tierNumber} unit`,
          cost,
          yieldGain: perTickYield(tierNumber),
          apply: () => {
            owned[i] = (owned[i] ?? 0) + 1;
          },
        });
      }

      if (!args.buyAllUpgrades) {
        for (const upgrade of UPGRADE_ROSTER) {
          if (upgradesOwned.includes(upgrade.id)) continue;
          if (upgrade.effect.kind !== "yieldMultiplier") continue; // Tier 6's cost Upgrade has no Yield-per-Credit — see header
          const tierNumber = upgrade.effect.tierScope;
          if (tierNumber === "all") continue; // none in this slice's roster, but guard anyway
          if ((owned[tierNumber - 1] ?? 0) < 1) continue; // locked until >=1 owned, per spec §3
          const currentTierYield = (owned[tierNumber - 1] ?? 0) * perTickYield(tierNumber);
          const yieldGain = currentTierYield * (upgrade.effect.magnitude - 1);
          options.push({
            label: upgrade.id,
            cost: upgrade.costCredits,
            yieldGain,
            apply: () => upgradesOwned.push(upgrade.id),
          });
        }
      }

      const affordable = options.filter((o) => o.cost <= credits && o.cost > 0);
      if (affordable.length === 0) break;

      affordable.sort((a, b) => b.yieldGain / b.cost - a.yieldGain / a.cost);
      const best = affordable[0];
      if (!best) break;

      credits -= best.cost;
      best.apply();
    }

    const totalPerTick = owned.reduce((sum, count, i) => {
      const tierNumber = i + 1;
      return sum + count * perTickYield(tierNumber);
    }, 0);
    credits += totalPerTick;
    lifetimeCredits += totalPerTick;

    if (reachedTargetAtTick === null && lifetimeCredits >= args.target) {
      reachedTargetAtTick = tick;
    }

    for (const checkpoint of checkpoints) {
      if (!checkpoint.printed && tick === checkpoint.atTick) {
        checkpoint.printed = true;
        const shards = shardsForLifetimeCredits(lifetimeCredits);
        console.log(
          `t=${(tick / 60).toFixed(0).padStart(2)}min  lifetimeCredits=${lifetimeCredits.toFixed(0).padStart(9)}  ` +
            `credits=${credits.toFixed(0).padStart(9)}  generatorsOwned=[${owned.join(",")}]  ` +
            `upgradesOwned=${upgradesOwned.length}  shardsIfFoldNow=${shards}`,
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
