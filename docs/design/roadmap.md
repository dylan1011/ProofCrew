# Roadmap

## Where it stands

- Done: the complete way from a sentence to a report, the office, the docs, the website and the installers, all tested with a stand-in AI.
- Proved with a real AI model on a real Mac: two very small products at the level Basic.
- Not proved: the test lab and the exam with a real AI model, Windows computers, and very long runs.

## Next: go through the code part by part

The new parts of the third phase (design kit, UI judge, code check, model for each step, tips, lessons) are built and tested with a stand-in AI. Each part is read again, attacked, repaired and tested. A phase is finished when its mistakes have tests and `npm run check` passes.

| Phase | Part | State |
|---|---|---|
| 1 | Base: state, settings, errors, logs | Done in 0.20 |
| 2 | Safety: locked room, keys, git | Done in 0.21 |
| 3 | AI connection: models, cost, limits, tries | Model choice and cost are built. The attacks are open |
| 4 | Engine: plan, build, test, fix, release. Split `runner.js` | Open |
| 5 | Departments: proof, risks, exam, reviews | Open |
| 6 | Office: floor, board, sections | Open |
| 7 | Install: setup, packages, docs, website | Open |

## Then: prove it with real models

1. A very small project with the level Basic
2. A small app with the level Standard
3. An app with accounts and saved data with the level Complete
4. Two or three other people install it without help
5. The website and the download go online

## Later ideas

- Keys in the keychain of the system
- Work inside other tools, such as an issue tracker
- Signed installers

All changes until now are in the [changelog](../guide/changelog.md).
