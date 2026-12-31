---
title: Set rules for the crew
description: House rules for all projects, project rules in AGENTS.md, and rules during the work.
---
| Where | For | Example |
|---|---|---|
| `proofcrew rules` | All your projects | Write all texts for users in simple English |
| `AGENTS.md` in the project | This project, also for other AI tools | Use pnpm. Never change the folder `legacy` |
| `proofcrew say` or the chat | This project, from now on | Prices are always in euros |

Every agent gets these rules with every job. Rules from the chat win over the plan.

## House rules

You can also do this in the office, under **Rules**.

```sh
proofcrew rules "Write all texts for users in simple English"
proofcrew rules
```

The second command shows all of them. They are saved in `~/.proofcrew/rules.md`. Open this file to change or delete a rule.

## AGENTS.md

Many AI tools read this file, so you write your rules only one time. ProofCrew also reads `CLAUDE.md` when there is no `AGENTS.md`.

Commit the file before you start. ProofCrew uses **your** version from that moment. If an agent changes the file later, the rules of the crew stay the same.

At the end, the crew writes or updates `AGENTS.md`, so the next AI tool understands the project.

::: warning Do not write secrets into rules
Rules are sent to the AI of every group.
:::
