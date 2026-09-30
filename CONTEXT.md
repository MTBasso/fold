# Idle Game (working title: "Fold")

A browser idle/incremental game with a sci-fi space-colonization skin: the player
automates ore extraction and refining across escalating tiers, then periodically
resets progress ("Folds space") in exchange for a permanent multiplier.

## Language

**Credits**:
The primary spendable currency, earned by Modules and spent on Modules and Upgrades within a Run.
_Avoid_: Money, gold, points

**Module**:
An owned unit installed on the Mothership that produces Credits automatically every Tick, at a quantity-scaled Yield, regardless of which Planet the Mothership is Docked at — Docking boosts its Tier's Planet (see Docked) but doesn't gate production. Modules are bought, not found.
_Avoid_: Generator (retired — see Mothership), building, producer, factory, rig (ambiguous with Mothership; see Mothership)

**Tier**:
A Module's rank in the production chain (e.g. Drone → Mining Rig → Refinery). Higher Tiers cost more, produce more per unit, and unlock later.
_Avoid_: Level (reserved for player/account-wide progression, not module rank)

**Mothership**:
The single, Run-scoped mining ship the player upgrades. It carries all owned Modules, which all produce simultaneously; it is Docked at exactly one Planet at a time, boosting that Planet's Tier's production (see Docked). Resets on Fold, same as Upgrades.
_Avoid_: Rig, mobile mining rig, ship (rig/mobile mining rig are flavor text for the Mothership in conversation, not interchangeable glossary terms)

**Planet**:
The spatial, map-based representation of a single Tier. One Planet per Tier. A locked Planet is visible but unreachable until its Credits threshold is met while the Mothership is Docked at the immediately preceding Planet.
_Avoid_: System, world, node (system is reserved for the whole map — see Sector)

**Docked**:
The Mothership's current, exclusive location among unlocked Planets. Every owned Tier's Modules produce regardless, but the Docked Planet's Tier gets an extra production multiplier (DOCKED_PRODUCTION_BONUS) on top of its own — switching which Planet the Mothership is Docked at is free and instant.
_Avoid_: Parked, stationed, located

**Yield**:
The amount of Credits a single Module produces per Tick, before multipliers (its Tier's `productionMultiplier`, the Docked bonus if applicable, and any owned Upgrade effects) are applied.
_Avoid_: Output, rate (rate implies time is baked in; Yield is per-Tick, Rate is the derived per-second figure shown in the UI)

**Tick**:
One discrete step of the simulation clock at which every owned Tier's Modules produce and all timers advance. The UI may render sub-Tick interpolation, but game state only changes on a Tick.
_Avoid_: Frame, step, cycle

**Upgrade**:
A one-time purchase that permanently modifies a formula (e.g. multiplies a Tier's Yield) for the remainder of the current Run. Upgrades are lost on Fold.
_Avoid_: Boost, buff

**Run**:
The span of play between one Fold and the next. All Credits, the Mothership's Modules, and Upgrades are scoped to the current Run.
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
An unlockable content gate that reveals a new set of Tiers once a prerequisite is met (e.g. a Credits threshold), represented spatially as the Mothership's current Planet map — one Sector is one system of Planets. Sectors give the mid-Run progression its shape.
_Avoid_: Zone, area, world, system (system is fine as loose description, but "Sector" is the canonical term)
