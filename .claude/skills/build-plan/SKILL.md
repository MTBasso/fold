---
name: build-plan
description: Build one step of a plan in docs/plans/ on its own branch, check it as cheaply as possible, and report honestly. Auto-merges a prior step's finished branch before starting the next one. Otherwise never merges, decides, or pushes unless asked. Use to execute a plan step.
disable-model-invocation: true
argument-hint: [plan] [step | merge]
---

# Build plan

Build **one step** of a plan in `docs/plans/`, on its own branch, verify it with the fewest runs that prove it,
report what is true, and stop. Merging a step you are about to depend on happens automatically, as part of
starting the next step (see "Auto-merge a finished dependency"); merging for any other reason is a separate
act, and Matheus asks for it.

The plan's shape is `plan-template.md` here. This is a trimmed fork of dotfiles' `build-plan` skill, adapted for
this repo: no wave parallelism, no `plan-validator` agent, no `docs/checking.md` — checks are just this repo's
own `npm test` and `npx tsc --noEmit`, scoped to the step.

## Start

- **No arguments:** list `docs/plans/`, read each plan's Status, propose the next unbuilt step, ask which.
- Read the plan's Status, the chosen step, and only the Decisions that step touches. A `Kind: build` step (the
  default) needs a branch, a "Done when" and a "Checked by" (a step that deletes or moves also an "Undo"). A
  `Kind: decision` step needs a branch and a "Done when" naming the question, no "Checked by" beyond "resolved
  in chat" — see "Decision steps" below. If a required field is missing, stop and ask Matheus to fix the plan.
- Preconditions, one call (`git branch --show-current; git status --short`): no modified or staged **tracked**
  files (untracked ones are fine), on `main`, and every step this one depends on (`Needs:`) is `merged` or
  `decided` — the two read the same from here, nothing distinguishes them.
  - A dependency whose Status is `built on <branch>` (report already given, nothing left but the merge) is not
    a stop: auto-merge it now — see "Auto-merge a finished dependency" — then continue.
  - A dependency that is `not started`, still being built, or `waiting on you (<what>)` means stop and ask;
    never stack branches onto unmerged, unfinished work.
- If `docs/` is untracked, commit it first on `main` (`docs: ...`). Then branch off `main`.
- **Recap before building.** Once the step is chosen and its dependencies (if any) are merged, print a short
  recap and only then start work:
  1. **This step:** name, branch, "Done when" and "Checked by", straight from the plan.
  2. **Last step:** the previous step's name and, in one line, what it actually did — read from its own report
     if still in this conversation, otherwise from its merge commit message and the Status line. If this is
     step 1, say so instead.
  This is not a question and does not wait for a reply; it exists so Matheus can catch a stale or wrong
  plan/step before tokens are spent building it. If something in the recap looks wrong against the plan or the
  repo, stop and ask instead of building.

## Auto-merge a finished dependency

Only when a precondition dependency is `built on <branch>` and nothing else. Do the merge exactly as in "Merge"
below (same steps, same checks, same refusal on conflict), with two differences: it runs automatically as part
of Start rather than waiting for Matheus to say "merge", and it merges only that one dependency branch, never
the branch you are about to create. State in one line that the auto-merge happened and what it merged. If a
`spawn_task`-style chip tool is available, queue a chip for any other `not started` step this merge just
unblocked (its `Needs:` are now all `merged`/`decided`) — same as the Handoff chip sweep, since nothing else in
this flow will. Then continue into Start's remaining preconditions on the now-updated `main`.

## Build

- Stay inside the step. Something nearby is broken: **report it, do not fix it.**
- The plan and reality disagree (a missing type, a clash with `CONTEXT.md`'s vocabulary or `CLAUDE.md`'s
  architecture notes): stop, say what you found and what you would change, and edit the plan (a dated line
  under Decisions) only after Matheus agrees.
- Read narrowly: `grep -n`, then ranges. Match the surrounding idiom — `src/sim` stays pure (no React, DOM,
  clock, `Math.random`), per `CLAUDE.md`.
- Use `mattpocock-skills:tdd` for the actual build-verify loop where the step has a `src/sim` piece: write the
  test first (per this repo's own "test the mechanism, not the tuning" convention), watch it fail, implement.
- Commit on the branch in the repo's style (prose explaining *why*, per `CLAUDE.md`'s Conventions section).
  Nothing is pushed.

## Checking

Every run costs tokens. Scope checks to this step's "Done when", not the whole branch:

1. **While writing:** run nothing beyond the one test file under TDD. Pure logic can be tried with one inline
   `node -e` first if useful.
2. **Once the step is done:** `npm test` (the full suite — this repo's suite is small enough that scoping to
   individual files saves little and risks missing a cross-file break, e.g. `economy.ts` changes touching
   `tickEngine.test.ts` and `offlineProgress.test.ts` both) and `npx tsc --noEmit`, once each, at the end.
3. **A UI step marked `live`** needs the dev server running (`npm run dev` via the preview tool) and a real
   look/click-through — state plainly that this is Matheus's to confirm visually if no browser tool is
   available in this session, same as "When a check is Matheus's" below.

## Removal and move steps

Everything here lives in git, so this is simpler than dotfiles' version:

1. **Prove before you cut.** Re-run the plan's zero-references search (`grep -rn`) once first. A reference that
   appeared since the plan was written stops that item; it leaves the step only with Matheus's yes.
2. **A move is `git mv` plus its reference fixes, in one commit.** A deletion is a plain `git rm` — it's
   recoverable via `git revert`, unlike dotfiles' non-git home-directory files.
3. **Check once:** the zero-references search finds nothing for the removed/renamed names, `npm test`,
   `npx tsc --noEmit`.
4. Put the Undo line in the report as the exact `git revert <sha>` command once the commit exists.

## Decision steps

A `Kind: decision` step has no code to write — it exists to settle a question the plan deliberately deferred.
It still gets a branch and goes through Start and Merge exactly like any other step; only Build and Checking
are replaced:

1. **Branch as usual** — Start's preconditions and branch-off-`main` apply unchanged.
2. **Run `mattpocock-skills:grilling` on the step's question** in place of Build. Not available: ask directly,
   one round, with a recommended answer.
3. **Record the answer** as a dated line under `## Decisions`, then offer an ADR (`docs/adr/`, format matching
   `docs/adr/0001-exclusive-docked-production.md`) per "Recording a decision" in `plan-template.md` — ask once,
   act on the answer. Commit this on the branch, updating Status to `built on <branch>`, same as Bookkeeping
   does for any step — it is only the Merge commit that writes the final `decided`.
4. **Skip Checking.** Nothing was built, so there is nothing to run.
5. **Merge as usual, but write `decided`, not `merged`,** in the Status line — it is still a real
   `git merge --no-ff` (the plan file changed), just of a docs-only branch.
6. **Handoff as usual.**

## When a check is Matheus's

Needs a browser he watches, his own judgment on a felt-experience question (pacing, "does this feel right"), or
anything else this session genuinely cannot run: run everything else, then say which check is his, why you
could not run it, and the command or action. Leave the step unmerged, marked "waiting on you". An untested
claim never counts as done.

## Bookkeeping

- Keep a **Status** section at the top of the plan, one line per step, values from `plan-template.md`. Update
  it in the step's last commit; create it if missing.
- Update `CONTEXT.md` when Matheus can see or use new vocabulary the step introduces, per this repo's own
  domain-modeling convention — most steps won't need this; `build-plan` only touches it when a step's Done
  when genuinely surfaces new player-facing language not already pinned there.

## The report

Reply format, in this order:

1. **What was built.**
2. **Checks run**, each with what it showed.
3. **What I did not see**, kept apart, never blurred into "should work".
4. **What is Matheus's to try.**
5. **Where to look:** changed files as links, and where the feature appears (screen, button).
6. **What to look for:** signs it works, and signs it does not.
7. **How to test it:** cheapest first, exact commands.
8. **New session**, when "Handoff" says so.
9. Last line before the step marker: "say merge, or tell me what to change."

## Merge (`/build-plan merge`, or Matheus says "merge")

On `main`: `git merge --no-ff <branch>`; delete the branch; `git status` for anything unexpected; run
`npm test` and `npx tsc --noEmit` once. **Push only if asked.** Mark the step `merged` in the plan and commit.
Then the handoff block, and stop.

- **A conflict is never resolved by guessing.** `git merge --abort` and report the files.

## Handoff: close the session, open the next with one click

One step per session keeps context small and cheap. Step state lives in the plan's Status, the commits, and
`CONTEXT.md`/the ADRs — a fresh session loses nothing.

**Warn plainly when:**

- A step is built (unmerged): no need to merge here first — a new session for the next step auto-merges this
  branch before it builds. Say so in the report and give the chip for the next step.
- A step is merged (by you here, or by an earlier auto-merge): time for a new session.
- He asks for the next step in a session that already built or merged one: do not start it; say it is time for
  a new session and give the chip. Build it here only if he insists.
- The conversation was compacted or the session has read a lot: say it is getting heavy, finish only the action
  in hand, give the chip.
- No step is left: the plan is finished; offer one line, a `code-review` over the branch history if he wants a
  second opinion.

**The block** (in the report, just before the last line; after a merge, the last thing said). Find every
`not started` step in this plan whose `Needs:` are now all `merged` or `decided` because of the merge just
made — usually just the next linear step. If `spawn_task` (or an equivalent chip tool) is available, queue one
chip per freed step (title `Build <plan> step <N>: <step name>`, a one-line `tldr` naming what the merged step
did and what the new one needs) instead of asking him to paste it. Fall back to the paste form when no such
tool is available:

> **New session.** Steps 1-2 of 5 are merged, so close this one. A chip for step 3 is queued below — or open a
> new session and paste:

```
/build-plan docs/plans/<plan>.md step 3
```

- The code block is the command; the skill reads the rest from the plan.
- Add carry-over lines only for what the plan and commits cannot hold (a check he still owes, something left
  alone on purpose, a choice made in chat). Write each first as a dated line under Decisions so it survives;
  then the prompt stays one line. Never paste a summary of the work; the commits are the summary.
- If the next step is blocked (on him, or on another step), say what unblocks it and give the prompt for that
  instead.
