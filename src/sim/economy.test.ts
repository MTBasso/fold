import { describe, expect, it } from "vitest";
import { advanceCycles } from "./economy";
import { SECTOR_ALPHA_TIERS } from "./data";
import type { RunSaveState } from "./types";

const ZERO_PROGRESS: RunSaveState["cycleProgressTicks"] = [0, 0, 0, 0, 0, 0];

describe("advanceCycles: production exclusive to the Docked Tier", () => {
  it("pays out only the Docked Tier, even when other Tiers are owned", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 3, 0, 0, 0];
    const tier2 = SECTOR_ALPHA_TIERS[1]!;

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], tier2.cycleLengthTicks, 2);

    const expectedPayout = modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks;
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
  });

  it("leaves every non-Docked Tier's cycleProgressTicks untouched, not reset", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 5, 3, 1, 0, 0];
    const startProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 2, 3, 0, 0];

    const result = advanceCycles(modulesOwned, startProgress, [], 5, 2);

    expect(result.cycleProgressTicks[0]).toBe(startProgress[0]);
    expect(result.cycleProgressTicks[2]).toBe(startProgress[2]);
    expect(result.cycleProgressTicks[3]).toBe(startProgress[3]);
    expect(result.cycleProgressTicks[4]).toBe(startProgress[4]);
    expect(result.cycleProgressTicks[5]).toBe(startProgress[5]);
  });

  it("earns nothing when the Docked Tier has no owned units, regardless of other Tiers", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [10, 0, 3, 0, 0, 0];

    const result = advanceCycles(modulesOwned, ZERO_PROGRESS, [], 50, 2);

    expect(result.creditsEarned).toBe(0);
    expect(result.cycleProgressTicks).toEqual(ZERO_PROGRESS);
  });

  it("resumes the Docked Tier's cycle exactly where it was left off on redocking", () => {
    const modulesOwned: RunSaveState["modulesOwned"] = [0, 5, 0, 0, 0, 0];
    const tier2 = SECTOR_ALPHA_TIERS[1]!;
    const midProgress: RunSaveState["cycleProgressTicks"] = [0, 1, 0, 0, 0, 0]; // 1 of 2 Ticks in, from before undocking

    const result = advanceCycles(modulesOwned, midProgress, [], 1, 2); // 1 more Tick completes the cycle

    const expectedPayout = modulesOwned[1] * tier2.unitYield * tier2.cycleLengthTicks;
    expect(result.creditsEarned).toBeCloseTo(expectedPayout, 10);
    expect(result.cycleProgressTicks[1]).toBe(0);
  });
});
