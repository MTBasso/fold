# Solar system field — plan

- From: docs/reviews/main-space-solar-system-2026-09-30.html
- Decided: 2026-09-30

## What and why

`.main` (src/App.tsx) renders nothing but `PlanetMap`, and `PlanetMap.tsx`'s orbit layout (built in
`ui-planets-upgrades.md` step 4) is a fixed-height horizontal strip with a `border-bottom` — so most of the
viewport sits empty below it. This plan expands the orbit map into a real 2D field that fills that space, adds
back a docked-planet detail readout (lost when the strip shrank to chip-only), and gives the field its own space
background instead of flat `--bg`.

## Decisions

Settled on the review page (docs/reviews/main-space-solar-system-2026-09-30.html) and in the grilling round that
followed it — not re-derived here:
- The orbit field fills the whole `.main` area (F1b) — sun anchor, planets at increasing distance, not the
  current flat strip.
- A docked-planet stats strip is kept, **below** the orbit field (grilling Q1, overriding the reviewer's own
  top-bar recommendation) — not merged into the field, not placed above it.
- The strip shows **only the currently-docked planet** (grilling Q2) — name, flavor description, live gather
  rate. It does not summarize all six planets; the field itself is where "every planet's state" lives now.
- Orbit field layout is **percentage-based, anchored to the field's own bounding box** (grilling Q3), not fixed
  pixel positions — this is a new component built specifically to fill variable-size space, so it must actually
  resize with the window rather than clustering or clipping.
- Background layering (grilling Q4): nebula gradient wash as the base layer, anchored near the sun (the glow
  source), starfield dot pattern layered above it at full opacity — sun-side warm/lit, outer edges dark and
  star-flecked.
- No new per-planet interaction beyond click-to-dock (grilling Q5) — the standing "orbit is visual only"
  decision (`ui-planets-upgrades.md` step 4) still holds; the docked-planet strip is where extra detail lives,
  not a hover tooltip on the field.

## Status

1. Orbit field fills `.main`, percentage-based layout: built on ui-solar-system-field/step-1-field-layout
2. Docked-planet stats strip below the field: not started
3. Nebula + starfield background on the field: not started

## Steps

1. **Orbit field fills `.main`, percentage-based layout**: branch `ui-solar-system-field/step-1-field-layout`.
   Needs: none. Touches: `src/ui/PlanetMap.tsx`. Done when: the sun anchor and all 6 planets are positioned as
   percentages of the field container's own box (no fixed-px `marginLeft`/`left` values, replacing
   `styles.orbit(distance)`), the field occupies the full remaining height/width of `.main` (not a fixed-height
   strip), planets scale/reflow rather than clip or cluster when the window is resized narrower or wider, and
   existing behavior is unchanged — locked/docked/unlocked visual states (opacity, grayscale, cyan border) and
   click-to-dock on an unlocked non-docked planet all still work exactly as today. Checked by: `npx tsc
   --noEmit`, `live` — resize the window narrow and wide, confirm no clipping/overlap and dock-on-click still
   works.

2. **Docked-planet stats strip below the field**: branch `ui-solar-system-field/step-2-docked-strip`. Needs: 1.
   Touches: `src/ui/PlanetMap.tsx`. Done when: a strip renders below the orbit field showing the currently-docked
   planet's name (`PLANET_FLAVOR[...].name`), its flavor description, and its live gather rate
   (`planetResourcesOwned`/`PLANET_RESOURCES[...].gatherPerTick`) — the same data the old chip row showed for the
   docked chip, now with room for the description too; it shows only the docked planet, not a summary of all
   six; it updates immediately when `dock` changes which planet is docked. Checked by: `npx tsc --noEmit`,
   `live` — dock a different planet, confirm the strip updates to match.

3. **Nebula + starfield background on the field**: branch `ui-solar-system-field/step-3-space-background`. Needs:
   1. Touches: `src/ui/theme.css`, `src/ui/PlanetMap.tsx`. Done when: the orbit field's background is a
   low-opacity radial nebula gradient anchored near the sun as the base layer, with a tiled CSS starfield dot
   pattern layered above it at full documented opacity (dots not washed out by the gradient), the effect reading
   as one cohesive space background (warm/lit near the sun, dark and star-flecked at the outer edges) rather than
   flat `var(--bg)`; no new dependencies (pure CSS, no image assets). Checked by: `npx tsc --noEmit`, `live`.

## Left out on purpose

- All-planet summary in the docked-planet strip (grilling Q2) — the field already shows every planet's
  locked/owned/docked state; a second summary list would duplicate it.
- Hover tooltips or any other new per-planet interaction on the field (grilling Q5) — stays click-to-dock only,
  per the standing `ui-planets-upgrades.md` step 4 decision that orbit changes are visual-only.
- Fixed-pixel orbit positioning (grilling Q3, rejected alternative) — kept as an option only if percentage-based
  placement turns out to fight the layout badly enough to need a fallback; not expected.
