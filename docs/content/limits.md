---
title: What is not proved yet
description: Honest limits of this version, so you can decide what to use it for.
---
| Part | State |
|---|---|
| The way of working: plan, build, attack, fix, exam | Tested automatically with stand-ins for the AI |
| A complete project with a real AI model | Done two times, on a Mac with Claude Code: very small products at the level Basic. Standard and higher are **not proved yet** |
| The design kit, the code check and the rule for release | Tested automatically with planted mistakes |
| The taste of the UI judge, the extra features, and if all this costs fewer tokens | **Not known.** They were tested only with stand-ins for the AI |
| Comparison with other products, code review, guides | Tested automatically with stand-ins. How good they are with a real model is **not known** |
| Tiny jobs through real Claude Code | Tested with stand-ins for the models |
| Codex | The real program starts in the locked room. Not tested with an account |
| Antigravity, Cortex Code, Cursor | Connected, tested with stand-ins only |
| Connected model services | The translation is tested through the real Claude Code with a stand-in service. **Not tested with a real one** |
| Connected agent tools | Tested with a stand-in. The ready commands come from the docs of each tool and are **not tested with real accounts** |
| Linux | Tested |
| macOS, WSL2, GitHub Codespaces | **Not tested on real ones** |
| The `.exe` for Windows and the app for the Mac | Built and checked on Linux. **Never opened on a real Windows or Mac**, and not signed |
| Runs of many hours | Not tested |
| Preview, pictures, going back, starting from the office | Tested on Linux with a small website. Not tested on a Mac |
| Outside security review | Not done |

## What professional tools have and ProofCrew does not

| Missing | What you can do |
|---|---|
| Runs in the cloud, so your computer can be off | Use a Codespace |
| A video of the product in use | Look at the pictures, and use the preview |
| Pull requests and code review on GitHub | Push the branch and open the request yourself |
| Connections to Jira, Linear, Slack chats and other tools (MCP) | Only news to Slack or Discord |
| Comments on single lines of code | Write a ticket with the file and the line |
| Company sign-in and central rules | See [Use it in a company](company.md) |

## Known limits

- Files for Prometheus, Grafana, Docker, CI and infrastructure are read by a program, but never started here.
- The agents cannot work inside your real Grafana, Jira or other tools yet. They write the files for them.
- Products are tested with stand-ins, never with your real accounts and databases.
- The Enterprise level was **never finished with a real AI model**. A small model will not manage it.
- The cost of agent tools, and of model services without a price, is not counted.
- It does not deploy. You put the app online.
- After a restart of the computer, it does not start by itself.
- The office cannot be opened from another device.
- Pictures show the first view of a screen. Screens behind a sign-in show only the sign-in page.
- Older parts of the program are not written with strict types yet. The parts for errors, logs, network calls, request checks and these docs are.

## A good first test

Use a small project, `--budget 5`, `--ask`, and code that is not private. Then compare the report with what you see yourself.
