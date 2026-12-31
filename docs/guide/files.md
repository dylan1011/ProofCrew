# Files

## Notes and settings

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

## In your code

| Path | What it is |
|---|---|
| Branch `proofcrew/build` | All work of the crew |
| `proofcrew-tests/` | Tests that proved a bug. Keep them |
| `README.md`, `docs/` | Instructions, see [From a goal to a finished product](quality.md#what-you-get) |

Do not change files in `.proofcrew` by hand. A damaged file stops the project with [PC314](errors.md#pc314), and `proofcrew back` brings the last good point back. Only your user can open this folder.
