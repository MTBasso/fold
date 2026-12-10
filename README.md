# Fold

An idle/incremental space-colonization game that runs in the browser. You automate ore
extraction and refining across escalating tiers, then periodically **Fold** space: reset
the run in exchange for a permanent multiplier.

**Play it: https://mtbasso.github.io/fold/**

![The solar-system map with the Drone module docked at Kessel's Reach](docs/screenshots/map.png)

## How it plays

- **Modules** produce Credits every tick; higher **Tiers** cost more and produce more.
- Each Tier lives on a **Planet** on a solar-system map. Your **Mothership** docks at one
  Planet at a time and boosts that Tier's production.
- **Upgrades** last for the current run. **Folding** ends the run and awards
  **Singularity Shards**, which buy **Meta-Upgrades** that carry into every future run.

The vocabulary above is defined once in [`CONTEXT.md`](CONTEXT.md) and used consistently in
the code, the docs and the UI.

## Stack

TypeScript (strict), React 19, Zustand, Vite, Vitest. Saves go to IndexedDB through
`idb-keyval`.

```sh
npm install
npm run dev         # http://localhost:5173
npm test            # simulation tests
npm run typecheck   # tsc --noEmit
npm run build       # type-check, then build to dist/
```

## How it's built

- **The simulation is separate from the UI.** `src/sim` holds the game rules and `src/ui`
  only renders them, so balance can be tested without a browser.
- **Decisions are written down.** [`docs/adr/`](docs/adr) records why docking works the way
  it does; [`docs/plans/`](docs/plans) has the plan for each feature;
  [`docs/reviews/`](docs/reviews) has the design reviews; [`docs/research/`](docs/research)
  has the idle-game research the mechanics were based on.
- **Features start as specs.** [`.scratch/`](.scratch) holds the spec and the numbered issue
  files for each slice of work.
- **Every push to `master` is tested, type-checked and deployed** to GitHub Pages by
  [`deploy.yml`](.github/workflows/deploy.yml).

## License

MIT, see [LICENSE](LICENSE).
