---
title: Your data
description: What is saved, where it is, what leaves your computer, and how to delete it.
---
ProofCrew has no server, no account and no tracking. It does not send usage data to anybody.

## What leaves your computer

| You use | Goes to | What is sent |
|---|---|---|
| OpenRouter | OpenRouter and the company that runs the model | Goal, plan, rules and the code that the agent reads |
| Ollama on this computer | Nobody | Nothing |
| Claude Code | Anthropic | The same |
| Antigravity | Google | The same |
| Cortex Code | Snowflake | The same |
| Codex | OpenAI | The same |
| Cursor | Cursor and its model partners | The same |

How long these companies keep the data depends on your contract with them. Free models can save it and learn from it. The tools themselves can also send their own usage data. Read their settings.

If you set an address for news, short messages go there: the name of the project and what happened.

Agents also ask the npm and PyPI package sites for packages, and Amara opens web pages for her research.

## What is saved on your computer

{{files}}

## Delete it

| Delete | Command |
|---|---|
| Notes of one project, not its code | `rm -r .proofcrew` |
| Your OpenRouter key only | `rm ~/.proofcrew/openrouter.key` |
| A connected service and its key | `proofcrew connect NAME --remove` |
| Everything outside of projects | `rm -r ~/.proofcrew` |

Data that was already sent to an AI company must be deleted there.
