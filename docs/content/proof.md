---
title: From wish to proof
description: Numbered wishes, dangers and privacy rules, the test that shows each one, handovers, decisions and open risks.
---
"It is done" is easy to say. ProofCrew gives every important point a number, and plain code looks for its proof.

The levels **Complete** and **Enterprise** do all of this. **Standard** has the list of dangers. **Basic** has none of it.

## Before the first line of code

| Who | Writes | Numbers |
|---|---|---|
| Sofia, Product manager | What "finished" means, and which wishes she refuses | `REQ-1`, `REQ-2` |
| Anton, Architect | The structure and each big decision, with its reason and what was not chosen | |
| Yara, Security engineer | How somebody could attack this product, and the protection | `SEC-1`, `SEC-2` |
| Paul, Privacy | Rules for personal data. He joins only when there is personal data | `PRIV-1` |

Then Marcus writes the plan, and each task says which numbers it builds. Plain code compares the plan with the lists. When an important number has no task, the plan goes back, up to two times. A serious danger that is still forgotten gets its own task in phase 1.

The dangers come from the model of the test lab, not from the model that makes the plan. So one of them can see what the other one missed.

## During the work

A developer writes the number at the start of the name of a test, for example `SEC-1: a stranger gets 404`. After each phase, plain code looks for the numbers in the test files. An important point without a test goes back to its developer one time.

## See the state

Open **From wish to proof** in the office, or run:

```sh
proofcrew trace
```

| State | Meaning |
|---|---|
| Proved | A test of the project has this number, and all tests pass |
| Seen in use | Nobody can test it with a program, and the User lab used the product |
| Planned, or In work | It belongs to a later phase, or to the phase that runs now |
| No proof | It should be finished, but no test has the number |
| Left out | It is not important, and the plan does not build it |

::: warning A number is not a good test
Plain code sees that a test with the number exists and passes. It cannot see if the test is a good one. The code review and the test lab look at that.
:::

## Every department finishes its part

The same page shows what each department must finish before its work goes on. For example: every screen has an empty, a loading and an error state. Plain code decides, and Ingrid writes it into the work log.

No code starts before the list of dangers exists. If the AI gives no list, the crew stops with [PC408](errors.md#pc408).

## Decisions

Every big choice is saved with its reason and with what was not chosen. You find them under **Decisions**. The crew also writes them into `docs/DECISIONS.md` of your product. If you have your own file with this name, it is not changed.

## Risks

**Risks** shows what can still go wrong: points without a proof, bugs that could not be fixed, ignored checks, and risks that the architect named.

- A risk disappears when its proof exists.
- You can close a risk with a reason. You read this reason again in the report, and you can open the risk again.
- A **critical** danger without a test keeps the release closed. After you close such a risk, press **Start**, and the crew decides about the release again.
