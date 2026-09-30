import { describe, expect, it } from "vitest";
import { advanceCycles, DOCKED_PRODUCTION_BONUS, effectivePlanetMultiplier } from "./economy";
import { SECTOR_ALPHA_TIERS } from "./data";
import type { RunSaveState } from "./types";

const ZERO_PROGRESS: RunSaveState["cycleProgressTicks"] = [0, 0, 0, 0, 0, 0];
const ALL_ARMED: RunSaveState["armedTiers"] = [true, true, true, true, true, true];

describe("advanceCycles: every owned Tier produces simultaneously (ADR 0002)", () => {
  it("pays out every owned Tier in one call, not just the Docked one", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 3, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const tier3 = SECTOR_ALPHA_TIERS[2]!;

    // Elapsed Ticks chosen as the LCM-ish span so every owned Tier completes
    // exactly one cycle: Tier1 (length 1), Tier2 (length 2, Docked), Tier3 (length 4).
    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 4, 2, ALL_ARMED);

    const tier1Payout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * 4 * effectivePlanetMultiplier(tier1, false); // 4 cycles, non-Docked
    const tier2Payout = modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * 2 * effectivePlanetMultiplier(tier2, true); // 2 cycles, Docked bonus
    const tier3Payout = modulesOwned[2] * tier3.unitYield * tier3.cycleLengthTicks * 1 * effectivePlanetMultiplier(tier3, false); // 1 cycle, non-Docked

    expect(result.creditsEarned).toBeCloseTo(tier1Payout + tier2Payout + tier3Payout, 10);
  });

  it("applies DOCKED_PRODUCTION_BONUS only to the Docked Tier's payout", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 10, 0, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;

    const docked = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, 1, ALL_ARMED); // Docked at Tier 1
    const undocked = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, 2, ALL_ARMED); // Docked elsewhere — Tier 1 unboosted

    const tier1BasePayout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, false);
    expect(undocked.creditsEarned).toBeGreaterThan(0);
    expect(docked.creditsEarned).toBeCloseTo(undocked.creditsEarned + tier1BasePayout * (DOCKED_PRODUCTION_BONUS - 1), 10);
  });

  it("advances every owned Tier's cycleProgressTicks independently, each carrying its own remainder", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 3, 1, 0, 0];
    const startProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 2, 3, 0, 0];

    const result = advanceCycles(modulesOwned, startProgress, [], 5, 2, ALL_ARMED);

    // Every owned Tier's progress moved forward from its own starting point — none frozen.
    for (const i of [0, 1, 2, 3]) {
      const cycleLength = SECTOR_ALPHA_TIERS[i]!.cycleLengthTicks;
      const expectedProgress = ((startProgress[i] ?? 0) + 5) % cycleLength;
      expect(result.cycleProgressTicks[i]).toBe(expectedProgress);
    }
    // Unowned Tiers 5-6 are left untouched.
    expect(result.cycleProgressTicks[4]).toBe(startProgress[4]);
    expect(result.cycleProgressTicks[5]).toBe(startProgress[5]);
  });

  it("earns nothing for an unowned Tier, regardless of whether it's Docked", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [0, 0, 0, 0, 0, 0];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 50, 2, ALL_ARMED);

    expect(result.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual(ZERO_PROGRESS);
  });

  it("resumes a Tier's cycle exactly where it was left off after redocking elsewhere and back", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [0, 5, 0, 0, 0, 0];
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const midProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 0, 0, 0, 0]; // 1 of 2 Ticks in, from before redocking away

    const result = advanceCycles(modulesOwned, midProgress, [], 1, 2, ALL_ARMED); // 1 more Tick completes the cycle, Docked at Tier 2 again

    const expectedPayout = modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks * effectivePlanetMultiplier(tier2, true);
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
    expect(result.cycleProgressTicks[1]).toBe(0);
  });
});

describe("advanceCycles: armed gating (F1b/F2b)", () => {
  it("earns nothing and does not even accrue cycleProgressTicks for an owned-but-unarmed Tier", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 0, 0, 0, 0];
    const unarmed: RunSaveState["armedTiers"] = [false, false, false, false, false, false];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 50, 1, unarmed);

    expect(result.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual(ZERO_PROGRESS);
  });

  it("an armed Tier still produces normally alongside an unarmed one", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 0, 0, 0, 0];
    const tier1 = SECTOR_ALPHA_TIERS[0]!;
    const armedTiers: RunSaveState["armedTiers"] = [true, false, false, false, false, false];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 1, 1, armedTiers);

    const expectedPayout = modulesOwned[0] * tier1.unitYield * tier1.cycleLengthTicks * effectivePlanetMultiplier(tier1, true);
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
    expect(result.cycleProgressTicks[1]).toBe(0); // Tier 2 unarmed — untouched
  });
});
