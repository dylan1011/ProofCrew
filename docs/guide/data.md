# Your data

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

### In the folder .proofcrew of a project

| File | What it is |
|---|---|
| `state.json` | The complete progress: goal, plan, bugs, chat, cost |
| `log.txt` | The log for people |
| `lock` | Shows that the crew works. It stops a second one |
| `children` | Running agents, so they can be stopped after a crash |
| `inbox` | Messages that wait for the crew |
| `worklog.md` | Notes by Ingrid |
| `office.json` | Private link of the office. Only you can read it |
| `watch.json` | Result of watching the live app |
| `watch-lock` | Shows that the Watcher works |
| `pictures` | Pictures of the screens |
| `checkpoints` | Points that you can go back to |
| `watch-stop` | Asks the Watcher to stop |
| `STOP` | Asks the crew to stop |
| `report.md` | The report |
| `events.jsonl` | The log for tools, see [Logs and monitoring](monitoring.md) |
| `proofcrew-support-*.json` | Files that you made with `proofcrew support` |

### In your home folder

| File in `~/.proofcrew` | What it is |
|---|---|
| `openrouter.key` | Your OpenRouter key. Only your user can read it |
| `settings.json` | Your defaults for new projects |
| `access/` | Keys and passwords for your finished products. Only your user can read them |
| `keys/` | Keys of AI services that you connected |
| `projects.json` | Folder names of your projects |
| `docs.html` | These docs, for reading offline |

## Delete it

| Delete | Command |
|---|---|
| Notes of one project, not its code | `rm -r .proofcrew` |
| Your OpenRouter key only | `rm ~/.proofcrew/openrouter.key` |
| A connected service and its key | `proofcrew connect NAME --remove` |
| Everything outside of projects | `rm -r ~/.proofcrew` |

Data that was already sent to an AI company must be deleted there.
