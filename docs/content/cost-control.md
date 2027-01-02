---
title: Control the cost
description: Limits that stop the work, what they can count, and the safest way to set a fixed maximum.
---
A run stops at the cost limit or at the time limit, whichever comes first. The work is saved, and `proofcrew start` continues it.

```sh
proofcrew build "your goal" --budget 10 --hours 6
proofcrew start --budget 20
```

The cost limit is for the whole project. The time limit is for one run.

## Does the cost limit work for my AI?

| AI | Cost limit | What else to know |
|---|---|---|
| Free online models | Not needed | 50 requests a day, or 1,000 after you bought $10 of credits one time |
| Paid OpenRouter models | Yes, but the cost can arrive a little late | Also set a credit limit on the key |
| Claude Code | Yes, with an estimate | With a subscription it is not a bill, but it uses up the limits of your plan. With an API key it is real money |
| Ollama | Not needed | Paid cloud models are blocked |
| Antigravity, Cortex Code, Codex, Cursor | **No** | They use your own plan. Only the time limit stops them |

::: tip The safest stop
For paid models, make one OpenRouter key only for ProofCrew and give it a credit limit. OpenRouter then stops the cost, even if ProofCrew has a bug.
:::

An agent that takes too long is stopped. With Claude Code, the cost of that one job is not known and is not counted.

## How far do free requests go?

One job of one agent needs many requests, because each step of its work is one request. The test in the setup can already use more than 10 of your 50. So 50 requests a day are enough to look around, but expect even a small project to need several days. For a real build, use 1,000 requests a day, Ollama, or a tool that you already pay for.

## Spend less

| Do this | What you lose |
|---|---|
| Write a small and clear [goal](write-a-goal.md) | Nothing |
| Use a cheaper model for the test lab and the User lab | Some bugs may stay hidden |
| `--level basic` or `standard`, see [levels](levels.md) | The stages that the level leaves out |
| `--no-panel` | Nobody checks if it is easy to use |
| `--no-exam` | The last independent check |
| Use a small model for a small group, and check it with `proofcrew try` | Some quality |
| Do not use `--brutal` for a first version | Extra attacks |

## See where the money went

Open **Cost and control** in the office, or run `proofcrew report`. You see the cost of each person and each model.
