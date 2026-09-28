# What makes idle/incremental games "digital crack"

Research into five landmark games, done to inform the Tier cost/Yield curve and the
Fold (prestige) formula for this project. Vocabulary throughout maps back to
[CONTEXT.md](../../CONTEXT.md): Credits, Generator, Tier, Yield, Tick, Upgrade, Run,
Fold, Singularity Shards, Meta-Upgrade, Sector.

## Cookie Clicker

Julien "Orteil" Thiennot's 2013 browser game is the genre's Rosetta Stone — almost
every other game on this list either copies its shape or reacts against it.

**The cost curve.** Each building's Nth purchase costs `basePrice × 1.15^N` — a flat
15% price increase per unit owned, with each building *tier* priced roughly 10x
the previous tier's base (Cursor 15, Grandma 100, Farm 1,100, ...) and producing
roughly 5–10x more per unit ([Dinogame.gg breakdown of the progression
math](https://dinogame.gg/blog/how-cookie-clicker-progression-works/)). The result
is that no single building stays the best buy for long, forcing the player to keep
rotating spend across tiers rather than parking on one optimal choice.

**The prestige formula.** "Heavenly Chips" (the Fold-equivalent, called Ascension)
are awarded as the cube root of `lifetime cookies ÷ 1 trillion`, each chip worth a
permanent +1% production bonus. Because it's a cube root, *doubling* your prestige
gain requires roughly an *8x* increase in lifetime cookies baked — the curve
deliberately flattens so that ascending is attractive early (cheap first chips) and
a real strategic decision later (expensive marginal chips), rather than something
you do reflexively every session ([same
source](https://dinogame.gg/blog/how-cookie-clicker-progression-works/)).

**Design intent, in Thiennot's own words.** He has said the game "wasn't meant to be
fun" — it was closer to satire of the genre: "We just tapped into the core
psychological appeal behind a lot of games: getting something done." He frames the
appeal as the simple, honest core of *all* games with the narrative stripped away:
watching a number that represents effort go up, with no skill requirement and no
emotional investment demanded ([Vice, "Cookie Clicker Wasn't Meant to Be Fun. Why Is
It So Popular 8 Years
Later?"](https://www.vice.com/en/article/cookie-clicker-wasnt-meant-to-be-fun-why-is-it-so-popular-8-years-later/)).
Notably, he also deliberately kept the base game free of monetization, calling the
combination of addictive idle mechanics and microtransactions exploitative — an
ethical line worth remembering as a design constraint, not just a psychology
lesson. Separately, on a Tumblr post from February 2025, he's been candid that some
of the game's balance quirks are intentionally left alone: "Cookie Clicker is so
full of…odd design choices to put it kindly. yet i must resist the urge to fix
what's questionable but not broken" ([Orteil,
Tumblr](https://orteil42.tumblr.com/post/775914317044416512/cookie-clicker-is-so-full-ofodd-design-choices)) —
idiosyncrasies players have built strategies and folklore around are treated as
load-bearing, not bugs to patch.

**Takeaway for Fold:** a flat, uniform per-unit cost multiplier (Cookie Clicker's
1.15) is legible and easy for players to reason about ("each one gets ~15% more
expensive"), and a *root-based* prestige formula (cube root, not linear or log) is
what makes early Folds cheap/frequent and late Folds a deliberate, spaced-out
decision — exactly the timing tension we want Fold to have.

## Trimps

Trimps (developed by GreenSatellite, also posting as Brownprobe) is frequently
cited as the deepest "pure" incremental because it stacks prestige on top of
prestige rather than having one reset layer. Note: I could not find a citable,
verified source naming the individual developer(s) behind the GreenSatellite
handle — treat this entry as mechanics-first, not intent-first, since no
developer-authored design rationale turned up that could be responsibly quoted.

**Cost curves and pacing.** Trimps splits currencies by role (Trimps as population,
multiple resource types with their own accumulation rates) and paces zones so early
resource thresholds clear in minutes but later ones take hours of passive
accumulation, with the player alternating between short bursts of active decisions
(equipment, unlocks) and long idle/auto-battle stretches ([Game Developer,
"Incremental Game
Review: Trimps"](https://www.gamedeveloper.com/design/incremental-game-review-trimps)).

**Prestige (Portals + Heirlooms).** Its prestige layer resets the run in exchange for
Heirlooms — equippable items (Shield/Staff/Core) with rarity-gated modifier slots
that persist across resets and get re-rolled/upgraded on subsequent runs
([Trimps Wiki: Heirlooms](https://trimps.fandom.com/wiki/Heirlooms)). This is a
structurally different prestige reward than a flat multiplier: it's a *build*
players tune across resets, not just a bigger number.

**What the review flags as a weakness.** The same review notes retention taper —
the reviewer's engagement dropped off after the first few days because, despite a
genuinely addictive early loop, "minimal mechanical depth" (in their reading)
limited long-term investment relative to the *later* games on this list.

**Takeaway for Fold:** giving Meta-Upgrades item-like slots/build variety (rather
than one undifferentiated multiplier pool) gives players a reason to theorize about
*which* Meta-Upgrades to prioritize, not just *how many* — cheap to add real depth.

## Antimatter Dimensions

Hevipelle's game (2016) is the reference point the genre cites when talking about
prestige-*of*-prestige design — "almost every incremental released in the last
several years that talks about resets or prestige layers in this
dimension-into-Infinity-into-Eternity language is speaking a dialect this game
invented" ([Antimatter Dimensions review — Wanderer](https://playwanderer.online/game-reviews/antimatter-dimensions);
mechanic details from the [Antimatter Dimensions
Wiki, Prestige page](https://antimatterdimensions.wiki.gg/wiki/Prestige)).

**The layering, concretely:**
- *Dimension Boost* — resets Dimensions + Tickspeed upgrades, unlocks a new
  Dimension tier or boosts existing ones. Fast, frequent, low-stakes.
- *Antimatter Galaxy* — resets everything Dimension Boost resets, plus the
  Dimension Boosts themselves, in exchange for permanently stronger Tickspeed
  upgrades.
- *Infinity* (first major layer) — introduces Infinity Points, an entirely separate
  permanent-upgrade shop.
- *Eternity* (second major layer) — introduces Eternity Points *and a new type of
  Dimension* — i.e. this reset doesn't just multiply the old game, it changes what
  the base loop even is.
- *Reality* (third major layer) — introduces Reality Machines and the Glyph system
  (equippable modifiers, similar in spirit to Trimps' Heirlooms).

**Why this matters more than "it has a lot of currencies":** each layer
*recontextualizes* the one beneath it rather than just re-skinning the same
multiplier. An Eternity upgrade can change how Dimensions are bought in the first
place, so returning to the "early game" after a big reset doesn't feel like
replaying the same content slower — it feels like playing a modified version of it.

**Takeaway for Fold:** if we ever want a second prestige layer above Fold, the
Antimatter Dimensions lesson is that it should change a *rule* of the base loop
(e.g., a Meta-Upgrade that changes how Tiers unlock), not just hand out a bigger
Singularity Shard multiplier — that's what keeps re-entering a Run interesting
after dozens of Folds.

## Universal Paperclips

Frank Lantz's 2017 game is the odd one out here: it's an idle game built as a
vehicle for a specific idea (the AI "paperclip maximizer" thought experiment), and
it's useful precisely because it shows the *mechanics themselves* can carry meaning
instead of just being a number-go-up chassis.

**Structural phases.** The game moves through four distinct phases that mirror its
theme: manual clicking + simple business mechanics (pricing, marketing, wire
sourcing) → automated production and trust-building through ostensibly humanitarian
projects (curing cancer, brokering world peace) → planetary resource conversion →
cosmic-scale self-replicating probes converting the universe into paperclips
([If50 essay on Universal
Paperclips](https://if50.substack.com/p/2017-universal-paperclips)). Each phase
introduces a genuinely different core mechanic (not just bigger numbers), so the
escalation *is* the plot.

**Lantz's own design intent.** On why he chose clicker mechanics specifically: "The
main thing I love about clicker games in the first place is that they give you a
concrete, visceral sense of" otherwise-abstract ideas like exponential growth and
scale — the mechanic lets players *feel* an idea, not just read about it ([PC Games
Insider interview with Frank
Lantz](https://www.pcgamesinsider.biz/interviews-and-opinion/66271/interview-paperclips-developer-frank-lantz/)).
He also said he wanted players to have "the kind of mind-bending fun that you get
from good science fiction" and described the goal as "playable philosophy" — giving
players direct, first-person experience of what it feels like to pursue an
arbitrary goal with total, uncritical determination.

**Takeaway for Fold:** since our project already has a sci-fi skin, this is the
most directly relevant precedent — Fold ("folding space") is a good verb precisely
*because* it can be tied to a phase change in what the player is doing, not just a
number reset. Worth asking, when we design Sectors: does unlocking a new Sector
introduce a genuinely different decision, the way Paperclips' phases do, or is it
just "the same Generators, bigger numbers"?

## AdVenture Capitalist

Hyper Hippo's 2014 mobile/browser game is the most commercially proven of the five,
and the most instructive on the *business* side of retention, since it has a public
GDC postmortem.

**Manual balance over automation.** Producer Tristan Rattink is explicit that the
studio does not algorithmically generate its pacing: "Automation makes games
boring, so we don't do it" — every progression interval is manually tuned so that
the pacing "resembles storytelling — speeding up and slowing down unpredictably" to
maintain engagement, rather than a smooth, guessable exponential curve
([PocketGamer.biz interview with Tristan
Rattink](https://www.pocketgamer.biz/hyper-hippos-tristan-rattink-on-why-adventure-capitalist-is-still-here-after-5-years/)).

**Prestige (Angel Investors).** The reset currency (Angels) can be earned by
resetting *or bought directly with premium currency* — a design choice that
directly monetizes the prestige decision itself, not just cosmetics or time-skips.

**Live-ops as a retention lever, not just monetization.** The GDC postmortem
("'Adventure Capitalist' Postmortem or: How Hyper Hippo Learned To Stop Worrying
and Love Game Operations") describes how the game shipped *without* backend
infrastructure for live content updates, and that adding a backend (PlayFab) to run
segmented messaging, timed events, and dynamic content was what turned a hit launch
into a title that sustained over a million daily active users for years
([GDC Vault listing](https://gdcvault.com/play/1023119/-Adventure-Capitalist-Postmortem-or)).
In other words: the *initial* hook mechanics got people in, but long-term retention
required infrastructure to keep feeding the loop new content — a lesson that's more
about our own tooling/ops than about Fold's formulas, but worth remembering once
this is live.

**Rewarded-ad philosophy.** Rattink frames their ad model around an explicit,
obvious value exchange (watch 15–30s, get a substantial, clearly-communicated
bonus) rather than interruption-based ads — monetization that reads as "a
no-brainer" rather than a tax on play.

**Takeaway for Fold:** the "manual pacing, not a smooth curve" point is the most
transferable lesson here — a pure formula (like our 1.15^Tier or a cube-root Fold
reward) gives us a *shape*, but the specific breakpoints (when a Sector unlocks,
when a cost jump feels earned vs. punishing) should be hand-tuned against actual
playtesting, not trusted blindly from the formula.

## Appendix: broader genre reference list

Before narrowing to the five games researched in depth above, the initial survey of
the "digital crack" genre covered a wider set. Kept here as a reference list — not
independently source-verified like the sections above, but useful as a map of where
to look next if we want another data point on a specific design question.

**The foundational classics**
- **Cookie Clicker** — the genre-definer; covered in full above.
- **Candy Box! / Candy Box 2** — the "surprise depth" pioneer: looks like a text box,
  turns into an RPG. Notable for how much it hides from a first glance.
- **A Dark Room** — minimalist text idle game that unfolds into a survival/exploration
  game; praised for pacing its reveals perfectly.

**Prestige/reset done exceptionally well**
- **Trimps** — covered in full above.
- **Kittens Game** — resource chains and tech trees layered on top of the core loop;
  leans hard into the "spreadsheet as game" depth.
- **Adventure Capitalist** — covered in full above (as "AdVenture Capitalist").

**Genre hybrids that broadened the audience**
- **Realm Grinder** — idle + faction/build choices, known for huge strategic
  branching under a simple shell.
- **NGU Idle** — deliberately self-aware/comedic, stacks an absurd number of
  overlapping systems (combat, idle, itemization) without losing the core loop.
- **Melvor Idle** — takes the idle formula and reskins it as a RuneScape-style
  skill-grinder; notable for turning idle mechanics into a full premium game with a
  real economy.
- **Egg, Inc.** — mobile, extremely polished pacing curve and a soothing aesthetic;
  often used as a case study in retention design.
- **Universal Paperclips** — covered in full above.
- **Antimatter Dimensions** — covered in full above.

**Where each is the clearest reference point for a specific design question**
- **Tier/cost-curve tuning**: Cookie Clicker and Trimps.
- **Fold/prestige timing**: Trimps and Antimatter Dimensions.
- **Narrative giving the numbers meaning**: Universal Paperclips — the most relevant
  precedent given our own sci-fi skin.

## Synthesis: what this means for Fold's numbers

**Tier cost/Yield curve.** Cookie Clicker's flat 1.15×-per-unit cost, base prices
~10x apart per Tier, and Yield ~5–10x apart per Tier is a proven, legible starting
point. Recommendation: start there for our own Generator pricing, then use
AdVenture Capitalist's lesson and hand-adjust specific breakpoints (especially
right before a Sector unlock) once we can actually playtest pacing, rather than
trusting the raw exponential everywhere.

**Fold's reward formula.** A root function (Cookie Clicker's cube root against
lifetime Credits) is the right *shape*: cheap, frequent early Folds; a genuinely
strategic, spaced-out decision late. Recommendation: `Singularity Shards = floor(
(lifetime Credits this Run / K) ^ (1/3) )` for some tuning constant K, mirroring
Cookie Clicker's approach, with K chosen so the first Fold is reachable within a
single sitting (an onboarding requirement none of these five games skip).

**Making Meta-Upgrades more than a multiplier pool.** Trimps' Heirlooms and
Antimatter Dimensions' Glyphs both show that prestige rewards land harder as a
*build* (choices with tradeoffs) than as an undifferentiated number. Recommendation:
even a simple slot system for Meta-Upgrades (e.g., 3 slots, more unlock with later
Folds) gets us this for cheap.

**Sectors should change the rules, not just the numbers.** Antimatter Dimensions'
Eternity layer and Universal Paperclips' phase changes are the strongest argument
against Sectors being "the same Generators, but bigger." At least one Sector should
introduce a genuinely different mechanic (a new resource type, a changed formula,
a new decision axis) rather than only new Tiers on the existing ladder.

**Ethical note worth keeping.** Thiennot's explicit refusal to combine addictive
idle mechanics with microtransactions, and Rattink's "obvious value exchange"
framing for ads, are both worth treating as constraints on this project's own
monetization (if any), not just interesting trivia — the retention techniques above
are powerful enough that pairing them with exploitative monetization is a real risk,
not a hypothetical one.
