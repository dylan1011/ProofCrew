---
title: How it works
description: The path from your goal to a tested product, and who decides what.
---
One idea is behind ProofCrew: **AI does the work, and plain code decides if the work is good.** A model cannot talk itself through, because it does not decide.

## The path of a project

1. **Exam.** Edith writes a secret exam from your goal. The crew never sees it.
2. **Decide.** Amara studies professional products of the same kind. Sofia writes what "finished" means, Anton decides the structure, and Yara and Paul list the dangers and the rules for personal data. See [From wish to proof](proof.md).
3. **Plan.** Marcus turns all of it into phases and tasks, and Elena designs the screens.
4. **Build.** Developers build one task at a time. Independent tasks can be built together, each in its own copy.
5. **Use.** When a phase has new screens, the User lab tries them. At most 4 improvements are built now.
6. **Attack.** The test lab tries to break everything that exists so far.
7. **Fix.** Rosa fixes what a test has proved. All old tests run again.
8. **Finish.** The product is compared with professional ones, the code is reviewed, and the instructions are written. See [From a goal to a finished product](quality.md).
9. **Grade.** Edith uses the finished product and answers her exam.
10. **Release.** Plain rules say "ready for your review" or "NOT ready for release".

Steps 4 to 7 repeat for each phase.

## Who decides

| Question | Decided by |
|---|---|
| What is built | Sofia, or you with `--ask` |
| With which structure and tools | Anton, or you with `--ask` |
| Is an important point proved | Plain code: a passing test has its number |
| Did a test pass | The exit code of the test |
| Is a bug real | A test that shows it two times in a row |
| Is a disputed test fair | Walter |
| May the next phase begin | Plain code: every test must pass |
| Is the product ready | Plain rules from bugs, tests and the exam |
| Is it merged or published | Only you |

## Where things run

Everything runs on your computer. There is no ProofCrew server and no ProofCrew account. The only thing that leaves the computer is what your AI tool needs, see [Your data](data.md).

- The **runner** is a program in the background. It starts agents, runs tests and saves the progress.
- The **office** is a small web server that only this computer can open.
- The **agents** are programs of your AI tool. They work in a locked room, see [Security](security.md).

## Go deeper

- [From a goal to a finished product](quality.md)
- [How a phase passes](testing.md)
- [The crew](the-crew.md)
