# Plan template

The one shape of a plan in `docs/plans/<feature>.md`. `/build-plan` reads and updates it, so change it here and
nowhere else. Trimmed from dotfiles' version: no `## Parallel`/wave section — this repo's plans are built one
step per session, sequentially.

```markdown
# <Feature> — plan

- From: <.scratch/<feature>/spec.md, or "conversation">
- Decided: <date>

## What and why
<What we are building and the reason, in plain language.>

## Decisions
<Each settled question and its answer, one line each, or a pointer to the spec/ADR that settled it. A later
change is a dated line added here.>

## Status
1. <step name>: not started
2. ...

## Steps
Built with `/build-plan`, one branch per step, each starting from `main`. Most steps are `Kind: build` (the
default; omit the field). A step whose only work is settling a question stays `Kind: decision` instead — see
"Decision steps" below.
1. <Step>: branch `<name>`. Needs: <step numbers, or none>. Touches: <every file or folder the step edits,
   shared ones included>. Done when: <what you can see or run; e.g. "matches spec.md §3">. Checked by: <tests,
   `npx tsc --noEmit`, say which checks are Matheus's; add `live` only if the step needs the running dev
   server/browser>. Undo: <only for a step that deletes or moves: the `git revert` this leaves behind>.
2. <Step>: **Kind: decision.** Needs: <step numbers, or none>. Done when: the question is answered and recorded
   under Decisions. Checked by: n/a — resolved in chat, nothing is built.
3. ...

## Left out on purpose
<What was considered and dropped, or deferred to a later plan.>
```

## Rules the template carries

- **Every step has a branch, a "Done when" and a "Checked by".** `/build-plan` refuses a step that lacks one.
- **A step that deletes or moves has an `Undo:` line**, filled in once the commit exists.
- **Each step is mergeable on its own and depends only on merged (or decided) steps.** Branches never stack.
- **Status values** (the only ones `/build-plan` writes): `not started`, `built on <branch>`,
  `waiting on you (<what>)`, `merged`, and — `Kind: decision` steps only — `decided`. A dependency satisfied by
  `merged` is equally satisfied by `decided`; nothing distinguishes them from the outside.
- **`live` in "Checked by"** marks a step that needs the running dev server (`npm run dev`) and a real
  look/click-through in the browser — use it for UI steps, not for pure `src/sim` changes.

## Decision steps

A plan can defer a question on purpose — the answer only becomes clear once enough of the build exists to feel
it, or the question genuinely depends on a build step landing first. That question is its own step,
`Kind: decision`, never folded into a build step's "Done when." It still gets a branch and goes through Start
and Merge exactly like a build step, but has no `Touches:` and no "Checked by" beyond "resolved in chat" (see
`/build-plan`'s "Decision steps"). Its "Done when" is always some form of "the question is answered and
recorded under Decisions." Once answered, its Status is `decided`, never `merged` — the Merge step still runs
(the plan file itself changed), the word just names what actually happened.

## Recording a decision, and when it earns an ADR

The dated line under `## Decisions` is enough by default. Offer a standalone ADR in `docs/adr/` (format
matching `docs/adr/0001-exclusive-docked-production.md`) only when all three hold: **hard to reverse** (the
cost of changing your mind later is real), **surprising without the reason** (a future reader would wonder
why), and **the real result of a trade-off** (there were genuine alternatives and one was picked for specific
reasons). Skip it for an easy-to-reverse pick or one with no real alternative — the dated line already covers
those. Ask once, in the same message as the decision; a "no" just keeps the dated line and nothing else
happens.

## Closing a session that wrote a plan

Once the plan is saved, stop and tell Matheus to close this session; the design work and the plan are saved.
Give him, for a new session, one line in its own code block:

```
/build-plan docs/plans/<name>.md step 1
```

**Offer to archive.** Nothing else in this session is still useful once the plan is saved — the file is the
record, not the conversation. If an `archive_session` tool is available, ask in one line whether to archive
this session now (never call it without a yes); otherwise just say closing the tab is enough.
