---
title: How a phase passes
description: What counts as a bug, how fixes are checked, and what "ready" means.
---
## Two kinds of tests

- **Project tests** are part of the plan. They run after every task.
- **Attack tests** are written by the test lab in the folder `proofcrew-tests`. Developers cannot change them. If they try, the change is put back.

## A bug must be proved

A tester writes a small program that fails when the bug is there. ProofCrew runs it two times on the real project. If it does not fail both times, it is not a bug. So nobody spends money on opinions.

## The fix

1. Rosa fixes the bug.
2. ProofCrew runs all project tests and all attack tests that were ever written.
3. If something fails, Rosa tries again. After the first failed fix, the builder and the tester also look at the code, and Marcus chooses one way.
4. After 3 failed fixes, small bugs go into the report as known issues. A serious problem goes to a meeting, and Rosa gets 3 more tries with a new way.
5. A serious bug that is still there is written down. The work goes on, and the result says NOT ready. If the project's own tests are still broken, the crew stops with [PC405](errors.md#pc405).

## The final exam

Edith writes 4 to 14 questions before the work begins, only from your goal. At the end she uses the product in a copy and answers each one: passed, failed or not checked. If a must-have failed, it becomes a ticket, and she grades one more time.

## What "ready" means

The result is "ready for your review" only when all of this is true:

- no critical or serious bug is open
- no project test was ignored
- no must-have of the exam failed
- every critical danger has a test, or you closed the risk with a reason
- no key is in the code, and no npm package has a known critical hole

::: warning Passing tests are not a proof
Tests lower the risk of bugs. They do not prove that there are none. Let a person read the code before real users depend on it.
:::
