Type: grilling
Status: resolved

## Question

Lock the exact TypeScript data model for the first slice's sim state, following
`~/Code/increMon`'s pure-sim/save-as-plain-data pattern (per
[05-save-format-research](05-save-format-research.md)): types for a Generator
(tier index + owned count), the 6 Tier configs (base cost, unit Yield — per
[01-tier-cost-yield-curve](01-tier-cost-yield-curve.md)), Upgrades, Meta-Upgrades
(per [03-meta-upgrade-slots](03-meta-upgrade-slots.md)), the Run-scoped vs.
Fold-persistent state split, and the versioned save envelope (`{ version, run, meta
}`) recommended by the save-format research.

Decide: are Tier configs static data (a constant array/lookup, not part of saved
state) or part of the save envelope; how a Generator's owned count and next-unit
cost are represented (stored cost vs. derived from a pure formula); and the exact
shape of `RunSaveState` / `MetaSaveState` referenced by the save-format research.

## Answer

Locked via grilling:

- **Tier configs are static constant data** (`const SECTOR_ALPHA_TIERS: readonly
  TierConfig[]`), never written to the save — Tier balance is a code-level concern
  (per ticket 01's hand-tuning flag), and saving it risks drift from the code that
  reads it.
- **Generator cost is always derived**, never stored: saved state holds `owned:
  number` per Tier only; `nextUnitCost(tierConfig, owned) = baseCost × 1.15^owned`
  is a pure function computed on demand.
- **Owned-Generators collection is a fixed-length tuple**, `[number, number, number,
  number, number, number]`, indexed by Tier position — not a keyed/`Record`
  structure, since this slice has exactly 6 Tiers in one Sector and a second Sector
  is out of scope.
- **`RunSaveState`**:
  ```ts
  interface RunSaveState {
    credits: number;
    lifetimeCreditsThisRun: number; // feeds the Fold formula (ticket 02)
    generatorsOwned: [number, number, number, number, number, number];
    upgradesOwned: string[]; // Upgrade ids purchased this Run
    lastTickAtMs: number; // epoch ms, for offline-progress calc on load (ticket 04)
  }
  ```
  `lifetimeCreditsThisRun` is tracked separately from `credits` because Folding
  spends `credits` to 0 but the Shard formula needs the lifetime total.
- **`MetaSaveState`**:
  ```ts
  interface MetaSaveState {
    singularityShards: number;
    metaUpgradesOwned: string[]; // subset of the 3 ids from ticket 03, max length 3
    foldCount: number; // unused by any locked mechanic yet, tracked from day one for future UI/stats
  }
  ```
- **Generic `Upgrade` type shape** (content deferred — see below):
  ```ts
  interface UpgradeConfig {
    id: string;
    costCredits: number; // one-time Run-scoped purchase, per CONTEXT.md's Upgrade definition
    effect: { kind: "yieldMultiplier" | "costMultiplier"; tierScope: "all" | number; magnitude: number };
  }
  ```
  *(Amended during scaffolding: `effect` widened to a 3-way discriminated union adding
  `{ kind: "startingCredits"; magnitude: number }` — ticket 03's third Meta-Upgrade,
  "+starting Credits", doesn't fit a yield/cost multiplier and has no `tierScope`.
  See spec.md §9.)*

**Gap surfaced and spun off**: no ticket ever designed *what* Run-scoped Upgrades
actually exist for this slice (ticket 03 did this for Meta-Upgrades, but nothing
equivalent existed for plain Upgrades, despite the destination naming them). This
ticket locks only the type shape above; the actual roster (how many, what each
costs/does) is ticket 10.

Domain-modeling check: Generator, Tier, Yield, Credits, Upgrade, Run, Fold,
Singularity Shards, and Meta-Upgrade are all used consistently with their existing
`CONTEXT.md` definitions — no new domain terms introduced (the TypeScript names
above are implementation-level, not glossary vocabulary), `CONTEXT.md` left
untouched.
