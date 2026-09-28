# Idle Game (working title: "Fold")

A browser idle/incremental game with a sci-fi space-colonization skin: the player
automates ore extraction and refining across escalating tiers, then periodically
resets progress ("Folds space") in exchange for a permanent multiplier.

## Language

**Credits**:
The primary spendable currency, earned by Generators and spent on Generators and Upgrades within a Run.
_Avoid_: Money, gold, points

**Generator**:
An owned unit that produces Credits automatically every Tick, at a quantity-scaled Yield. Generators are bought, not found.
_Avoid_: Building, producer, factory

**Tier**:
A Generator's rank in the production chain (e.g. Drone → Mining Rig → Refinery). Higher Tiers cost more, produce more per unit, and unlock later.
_Avoid_: Level (reserved for player/account-wide progression, not generator rank)

**Yield**:
The amount of Credits a single Generator produces per Tick, before multipliers are applied.
_Avoid_: Output, rate (rate implies time is baked in; Yield is per-Tick, Rate is the derived per-second figure shown in the UI)

**Tick**:
One discrete step of the simulation clock at which all Generators produce and all timers advance. The UI may render sub-Tick interpolation, but game state only changes on a Tick.
_Avoid_: Frame, step, cycle

**Upgrade**:
A one-time purchase that permanently modifies a formula (e.g. multiplies a Tier's Yield) for the remainder of the current Run. Upgrades are lost on Fold.
_Avoid_: Boost, buff

**Run**:
The span of play between one Fold and the next. All Credits, Generators, and Upgrades are scoped to the current Run.
_Avoid_: Session, playthrough, game (a Run is bounded; "the game" is the whole persistent save)

**Fold**:
The prestige action: the player voluntarily ends the current Run, losing all Run-scoped state, in exchange for Singularity Shards computed from lifetime Credits earned this Run.
_Avoid_: Reset, prestige, ascend (pick "Fold" as the in-universe verb; "prestige" is fine in code/comments as the genre term, but player-facing and domain language says Fold)

**Singularity Shards**:
The prestige currency, persistent across Folds, spent on permanent Meta-Upgrades that apply to every future Run.
_Avoid_: Prestige points, essence

**Meta-Upgrade**:
A permanent modifier purchased with Singularity Shards. Unlike an Upgrade, it survives Folds and applies from the start of every future Run.
_Avoid_: Permanent upgrade, perk

**Sector**:
An unlockable content gate that reveals a new set of Generator Tiers once a prerequisite is met (e.g. a Credits threshold). Sectors give the mid-Run progression its shape.
_Avoid_: Zone, area, world
