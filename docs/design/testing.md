# Testing

The hard part: an AI gives another answer every time and costs money. So the tests replace the AI and keep everything else real.

## The levels

| Level | What is real | What is replaced | Files |
|---|---|---|---|
| Small parts | One module | Everything around it | `test/parts.test.js`, `test/trace.test.js` |
| Base under attack | Files, locks and killed programs | Nothing | `test/base.test.js` |
| Complete runs | Runner, git, files, processes, office server, browser | Only the AI | `test/proofcrew.test.js`, `test/stages.test.js` |
| Connections | Gateway and network code | The AI service | `test/connect.test.js` |
| Docs and website | Builder, links, commands, contrast of colors | Nothing | `docs/test/docs.test.ts` |
| Installers | The made files | Windows and Mac | `installers/installers.test.ts`, Go tests |

## The stand-in AI

`test/fake-claude.mjs` is started in place of the real tool. It answers in the right form and also misbehaves on purpose:

- It rewrites an attack test and commits it.
- It says "I fixed everything" without a change.
- It reports bugs that do not exist, or tests that are broken.
- It reaches a usage limit, loses its sign-in, or works very slowly.
- It forgets important points in the plan and tests for numbered points.

The tests then check that plain code notices each of these cases.

## Rules

- A repaired mistake gets a test that failed before.
- Tests check what the user gets, such as the state, the files and the report, and not how a function works inside.
- When the sandbox or a browser is missing on a computer, these checks are left out and marked as skipped.

## What the tests do not show

- How good the work of a real model is
- Real accounts of the connected tools
- A real Mac, Windows or a run of many hours

These points are the next phases of the [roadmap](roadmap.md).
