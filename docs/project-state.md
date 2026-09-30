# Fold

Browser idle/incremental game with a sci-fi space-colonization skin: automate ore extraction and refining across escalating Tiers, then Fold to reset for a permanent multiplier.

- Updated: 2026-09-29
- Branch: master · Commit: 0dd98c5

## Overview
Fold is a browser idle/incremental game where the player automates ore extraction and refining across escalating Tiers of Generators, then periodically Folds (a prestige reset) in exchange for permanent Singularity Shards and Meta-Upgrades. It's a solo project built with React 19 + Zustand + Vite, developed through a spec-first "wayfinder" ticket process (`.scratch/fold-first-slice/`) before implementation.

## Architecture
- **`src/sim/`** is the pure core — no React, no DOM, no clock, no `Math.random` (mirrors increMon's rule). Contains the Tier cost/Yield curve (`economy.ts`), Upgrade/Meta-Upgrade effect application (`upgrades.ts`, `metaUpgrades.ts`), the Fold formula (`fold.ts`), closed-form offline progress (`offlineProgress.ts`), the Tick engine's pure core (`tickEngine.ts`), static config/types (`data.ts`, `types.ts`), and the versioned save envelope (`save.ts`). Each has a paired Vitest suite.
- **`src/store.ts`** is the non-pure engine layer: a Zustand store that drives `advanceTicks` against a real clock, wires up persistence, autosave, and on-load offline catch-up.
- **`src/persist/saveGame.ts`** wraps `idb-keyval` to persist both the Run and Meta halves of state (unlike increMon, which only persists one).
- **`src/ui/`** is the Bay/Console hybrid UI selected from a prototype ticket: `Sidebar.tsx` (collapsed-locked Tier list), `GeneratorCard.tsx` (per-Generator cards), `FoldOverlay.tsx` (dedicated Fold overlay), `TopBar.tsx`, plus `format.ts`/`tierFlavor.ts` helpers and `theme.css`.
- **`src/App.tsx`** / **`src/main.tsx`** wire the store to the UI tree and mount the app.
- **`scripts/pacing-probe.ts`** is a checked-in, no-pass/fail pacing sanity script (mirrors increMon's probe-script pattern) for manually sanity-checking onboarding pacing against greedy-buyer simulation.
- **`.scratch/fold-first-slice/`** holds the ticket-based design process: `map.md` (wayfinder map), `spec.md` (the assembled spec), and `issues/01`–`10` (resolved design tickets covering cost curve, Fold formula, Meta-Upgrade slots, tick cadence/offline progress, save format research, UI direction, onboarding pacing, TypeScript data model, sim testing strategy, and Upgrade roster).
- **`CONTEXT.md`** is the domain glossary (Credits, Generator, Tier, Yield, Tick, Upgrade, Run, Fold, Singularity Shards, Meta-Upgrade, Sector) — use its preferred/avoided terms in any writing about this project.
- **`.github/workflows/deploy.yml`** runs tests + typecheck (`npm run build`, which is `tsc --noEmit && vite build`) on every push to `master`, then publishes `dist/` to GitHub Pages, mirroring increMon's casting-board deploy.

## Current state
- **Sim core implemented and tested**: Tier cost/Yield curve, Fold formula/Shards, Upgrade and Meta-Upgrade effect application, closed-form offline progress (cross-checked against tick-by-tick replay), and the versioned save envelope (round-trip tested) all live in `src/sim/` with matching `*.test.ts` files.
- **Engine and persistence wired**: `src/store.ts` drives real-time ticking and autosave; `src/persist/saveGame.ts` persists Run + Meta state via `idb-keyval`; offline catch-up runs on load.
- **First-playable UI shipped**: `App.tsx` plus the `src/ui/` components render the Bay/Console hybrid — Tier sidebar, Generator cards, Fold overlay, top bar.
- **Onboarding pacing tuned**: Tier 1 base Yield retuned from 0.5 to 0.25 Credits/Tick after the Upgrade roster pushed greedy-buyer pacing outside the target 15–20 min window (per `8fcad45`).
- **Two known type/logic gaps fixed during implementation** (per `8fcad45`, back-annotated in `spec.md` and their source tickets): Meta-Upgrades needed their own `costShards` type instead of reusing Upgrade's `costCredits`; `UpgradeEffect` needed a `startingCredits` variant with no `tierScope`.
- **CI/deploy pipeline in place**: `deploy.yml` builds, tests, typechecks, and deploys to GitHub Pages on push to `master`.
- **Uncommitted work in progress**: `src/sim/data.ts`, `save.ts`, `tickEngine.ts`, `tickEngine.test.ts`, and `types.ts` are all modified but not yet committed (see `git status`) — likely a follow-on to the first-playable-slice commit; contents not inspected this run.

## Known gaps
- No TODO/FIXME/XXX comments found in the tracked source (git grep came back empty), so no inline-flagged gaps to list.
- No `docs/project-state.md` existed before this run — this is the first survey; there's no prior "Plan" section to check off against.
- Five sim files are modified but uncommitted (`src/sim/{data,save,tickEngine,tickEngine.test,types}.ts`) — worth checking `git diff` before starting new sim work, since it's unclear if this is finished or mid-edit.
- `index.html` sets up the app shell but there's no verification in this survey that the deployed Pages build has actually been exercised end-to-end in a browser (per CLAUDE.md guidance, UI changes should be manually tested — not done this run).
- Sector unlock-gating (the "unlockable content gate" from `CONTEXT.md`'s glossary) isn't mentioned in any commit message or file list yet — likely out of scope for the first-playable slice but worth confirming against `spec.md` before assuming it's missing vs. deferred.

## Recent activity
The last 13 commits form one arc: a wayfinder-ticket design process (`91ba61a` domain glossary → `0f89b96` map charted → tickets 01–10 resolved one by one covering cost/yield curve, Fold formula, Meta-Upgrade slots, tick cadence/offline progress, save-format research borrowed from increMon, UI direction prototype, onboarding pacing, TypeScript data model, sim testing strategy, and Upgrade roster) culminating in `8fcad45`, the single large commit that implements the entire first-playable slice (sim, engine/UI, persistence) from the assembled spec. `0dd98c5` follows immediately after to add the GitHub Pages deploy workflow, mirroring increMon's existing CI setup.

## Plan
1. **Review and commit (or revert) the five uncommitted sim changes** (`src/sim/data.ts`, `save.ts`, `tickEngine.ts`, `tickEngine.test.ts`, `types.ts`) before doing anything else — run `git diff` to see if this is a finished fix or a half-done edit, since starting new work on top of an ambiguous dirty state risks conflating changes. `[small]`
2. **Run `npm test` and `npx tsc --noEmit`** to get a real current pass/fail baseline (this survey didn't run them per the skill's instructions) and confirm the first-playable slice is still green after the uncommitted edits. `[small]`
3. **Manually exercise the app in a browser** (`npm run dev`) to verify the Bay/Console UI, Fold overlay, and offline-catch-up flow actually work end-to-end, since CLAUDE.md/skill guidance calls for real UI verification and none has been recorded yet. `[small]`
4. **Decide and scope the next wayfinder slice** (e.g. Sector unlock-gating, which is in the domain glossary but not yet implemented) by creating a new ticket set under `.scratch/`, following the same map → tickets → spec process used for the first slice. `[medium]`
5. **Add a `docs/` continuity habit**: this project-state doc now exists — future sessions should re-run this skill after each slice to keep Current State / Known Gaps in sync with `spec.md` and the ticket backlog. `[small]`

## Notes
Add standing notes here; this section is never auto-overwritten.

## Session log
- **2026-09-29** -- Initial project-state survey created. Captured the completed first-playable-slice (sim/engine/UI/persistence) and the new GitHub Pages deploy workflow as current state; flagged five uncommitted `src/sim/*` files as the top follow-up.
