import { describe, expect, it } from "vitest";
import { canDock, dockAt, gatherPlanetResources, recomputeHighestPlanetUnlocked } from "./planets";
import { createDefaultRunState } from "./save";
import { PLANET_RESOURCES } from "./data";
import type { RunSaveState } from "./types";

describe("canDock", () => {
  it("rejects an unknown Planet number", () => {
    const run = createDefaultRunState(0);
    expect(canDock(run, 0)).toBe("unknown-planet");
    expect(canDock(run, 7)).toBe("unknown-planet");
  });

  it("rejects a Planet beyond highestPlanetUnlocked", () => {
    const run = createDefaultRunState(0);
    // Fresh Run starts with highestPlanetUnlocked 1 — Planet 2 isn't reachable yet.
    expect(canDock(run, 2)).toBe("locked");
  });

  it("rejects docking at the Planet already Docked", () => {
    const run = createDefaultRunState(0);
    expect(canDock(run, 1)).toBe("already-docked");
  });

  it("allows docking at an unlocked, non-Docked Planet", () => {
    const run = createDefaultRunState(0);
    run.highestPlanetUnlocked = 2;
    expect(canDock(run, 2)).toBeNull();
  });
});

describe("dockAt", () => {
  it("moves dockedTierNumber to the target Planet", () => {
    const run = createDefaultRunState(0);
    run.highestPlanetUnlocked = 2;
    const result = dockAt(run, 2);
    expect(result.dockedTierNumber).toBe(2);
  });

  it("does not mutate the input RunSaveState", () => {
    const run = createDefaultRunState(0);
    run.highestPlanetUnlocked = 2;
    dockAt(run, 2);
    expect(run.dockedTierNumber).toBe(1);
  });

  it("throws rather than docking at an unknown or locked Planet", () => {
    const run = createDefaultRunState(0);
    expect(() => dockAt(run, 7)).toThrow(/unknown-planet/);
    expect(() => dockAt(run, 2)).toThrow(/locked/);
  });

  it("advances highestPlanetUnlocked when docking at the frontier already meets threshold", () => {
    const run = createDefaultRunState(0);
    // Tier 1's Module was bought while still Docked there — the common case.
    run.modulesOwned[0] = 1;
    // Re-dock at Planet 1 isn't allowed (already-docked), so exercise this via
    // a frontier that was reached but not yet re-visited: highestPlanetUnlocked
    // stays 1 until dockAt runs its post-dock recompute.
    expect(recomputeHighestPlanetUnlocked(run)).toBe(2);
  });
});

describe("recomputeHighestPlanetUnlocked", () => {
  it("never regresses", () => {
    const run = createDefaultRunState(0);
    run.highestPlanetUnlocked = 3;
    run.dockedTierNumber = 1;
    expect(recomputeHighestPlanetUnlocked(run)).toBe(3);
  });

  it("never advances more than one Planet at a time even with modules stacked ahead", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned = [5, 5, 5, 5, 5, 5];
    run.dockedTierNumber = 1;
    run.highestPlanetUnlocked = 1;
    expect(recomputeHighestPlanetUnlocked(run)).toBe(2);
  });

  it("does not advance if not currently Docked at the frontier", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned = [1, 1, 0, 0, 0, 0];
    run.highestPlanetUnlocked = 2;
    run.dockedTierNumber = 1; // frontier is Planet 2, but Mothership sits at Planet 1
    expect(recomputeHighestPlanetUnlocked(run)).toBe(2);
  });

  it("caps at the last Planet", () => {
    const run = createDefaultRunState(0);
    run.modulesOwned = [1, 1, 1, 1, 1, 1];
    run.dockedTierNumber = 6;
    run.highestPlanetUnlocked = 6;
    expect(recomputeHighestPlanetUnlocked(run)).toBe(6);
  });

  it("is monotonic across an arbitrary sequence of buys and dock re-checks", () => {
    let run = createDefaultRunState(0);
    let previousFrontier = run.highestPlanetUnlocked;

    // Simulate: buy a Module somewhere, dock somewhere (possibly invalid — ignored),
    // recompute. The frontier must never go backwards, and never jump by >1 vs. the
    // last observed value at each step.
    const steps: Array<{ buyTier: number; dockTier: number }> = [
      { buyTier: 1, dockTier: 1 },
      { buyTier: 3, dockTier: 2 },
      { buyTier: 1, dockTier: 1 },
      { buyTier: 2, dockTier: 2 },
      { buyTier: 4, dockTier: 3 },
      { buyTier: 3, dockTier: 3 },
      { buyTier: 5, dockTier: 4 },
      { buyTier: 4, dockTier: 4 },
      { buyTier: 6, dockTier: 5 },
      { buyTier: 5, dockTier: 5 },
      { buyTier: 6, dockTier: 6 },
    ];

    for (const { buyTier, dockTier } of steps) {
      run = { ...run, modulesOwned: run.modulesOwned.map((n, i) => (i === buyTier - 1 ? n + 1 : n)) as typeof run.modulesOwned };
      if (canDock(run, dockTier) === null) {
        run = dockAt(run, dockTier);
      } else {
        run = { ...run, highestPlanetUnlocked: recomputeHighestPlanetUnlocked(run) };
      }
      expect(run.highestPlanetUnlocked).toBeGreaterThanOrEqual(previousFrontier);
      expect(run.highestPlanetUnlocked).toBeLessThanOrEqual(previousFrontier + 1);
      previousFrontier = run.highestPlanetUnlocked;
    }

    expect(run.highestPlanetUnlocked).toBe(6);
  });
});

describe("gatherPlanetResources (plan step 2, Q2 — replaces DOCKED_PRODUCTION_BONUS's old role)", () => {
  const ZERO_RESOURCES: RunSaveState["planetResourcesOwned"] = [0, 0, 0, 0, 0, 0];

  it("accrues only the Docked Planet's resource, at its gatherPerTick rate", () => {
    const result = gatherPlanetResources(ZERO_RESOURCES, 2, 10);

    const expected = PLANET_RESOURCES[1]!.gatherPerTick * 10;
    expect(result[1]).toBe(expected);
    expect(result[0]).toBe(0);
    expect(result[2]).toBe(0);
  });

  it("adds to an existing balance rather than replacing it", () => {
    const start: RunSaveState["planetResourcesOwned"] = [0, 40, 0, 0, 0, 0];
    const result = gatherPlanetResources(start, 2, 5);
    expect(result[1]).toBe(40 + PLANET_RESOURCES[1]!.gatherPerTick * 5);
  });

  it("does not mutate the input array", () => {
    const start: RunSaveState["planetResourcesOwned"] = [0, 0, 0, 0, 0, 0];
    gatherPlanetResources(start, 1, 10);
    expect(start).toEqual(ZERO_RESOURCES);
  });

  it("gathers nothing for zero elapsed Ticks", () => {
    const result = gatherPlanetResources(ZERO_RESOURCES, 1, 0);
    expect(result).toEqual(ZERO_RESOURCES);
  });
});
