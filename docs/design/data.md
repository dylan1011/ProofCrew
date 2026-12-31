# Data

## Where things are

| Place | What | Who writes |
|---|---|---|
| `<project>/.proofcrew/state.json` | The complete progress: plan, phase, bugs, cost, chat | Runner. The terminal and the office only while no runner works |
| `<project>/.proofcrew/inbox/` | Messages for a running crew, one file each | Office and terminal |
| `<project>/.proofcrew/checkpoints/` | State and commit after each phase, the last 60 | Runner |
| `<project>/.proofcrew/answers.json`, `risks.json` | Answers of the user, closed risks | Office and terminal |
| `<project>/.proofcrew/events.jsonl` | Log for tools, without prompts, code or keys | All programs |
| Git branch `proofcrew/build` | The code, one commit for each step | Runner |
| `<project>/proofcrew-tests/` | Proved attack tests | Runner only |
| `~/.proofcrew/` | Settings, list of projects, connections, keys | Terminal and office. Keys only from the terminal |

All files are described in the [user docs](../guide/files.md).

## Why files and not a database

One process writes, the amount is small, and a person can open and read everything. A database would add a part to install and to update. See [decision 3](decisions.md#3-files-instead-of-a-database).

## How a crash is survived

- **Whole files:** the state is written into a new file and pushed to the disk. Then it takes the place of the old one. A crash in the middle leaves the old state.
- **Small steps:** the state is saved after each task, each tester and each fix. After a crash, only the running job is done again.
- **One runner:** a lock file stops a second runner. It holds the number of the process and the time of its start, so neither a reused number nor a moved clock can confuse it.
- **Messages:** a message is removed only after its result is saved, and its name is remembered. So it is used exactly one time.
- **Checked when it is read:** a damaged state is refused with a clear message. The last good checkpoint can replace it.
- **No lost processes:** the numbers of running agents are saved, and the next start stops what is left of them.
- **Code and state together:** a checkpoint holds both. Going back keeps the newer code on its own branch.

## Main shapes

```mermaid
erDiagram
  PROJECT ||--|| PLAN : has
  PLAN ||--|{ PHASE : has
  PHASE ||--|{ TASK : has
  POINT }o--o{ TASK : "is built by"
  POINT ||--o{ TEST : "is shown by"
  PROJECT ||--o{ BUG : has
  BUG ||--|| ATTACK_TEST : "is proved by"
  PROJECT ||--o{ TICKET : has
  PROJECT ||--o{ CHECKPOINT : has
  PROJECT ||--o| EXAM : has
```

A point is a wish (`REQ-1`), a danger (`SEC-1`) or a rule for personal data (`PRIV-1`).

## What leaves the computer

Only what the chosen AI needs: goal, plan, rules and the code that the agent reads. With a local model, nothing goes to an AI company. Details are in [Your data](../guide/data.md).
