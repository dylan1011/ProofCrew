---
title: Files
description: Every file that ProofCrew writes, and which of them you can delete.
---
## Notes and settings

{{files}}

## In your code

| Path | What it is |
|---|---|
| Branch `proofcrew/build` | All work of the crew |
| `proofcrew-tests/` | Tests that proved a bug. Keep them |
| `README.md`, `docs/` | Instructions, see [From a goal to a finished product](quality.md#what-you-get) |

Do not change files in `.proofcrew` by hand. A damaged file stops the project with [PC314](errors.md#pc314), and `proofcrew back` brings the last good point back. Only your user can open this folder.
