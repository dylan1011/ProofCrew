---
title: Logs and monitoring
description: Read the logs, connect them to your own tools, and find one request by its ID.
---
## Four places to look

| File in `.proofcrew` | For | Format |
|---|---|---|
| `worklog.md` | A short summary for people | Text |
| `log.txt` | Every step, for people | Text |
| `events.jsonl` | Tools and support | One JSON object in each line |
| `report.md` | The result | Markdown |

## The event log

Each line has `time`, `level`, `event` and `runId`. All lines of one run have the same `runId`.

```json
{"time":"2026-12-28T09:14:03.120Z","level":"info","event":"agent.finished","runId":"6f1c2c1e-8a43-4b52-9a56-0a4c0f3b7d11","who":"backend","role":"backend","model":"openrouter:z-ai/glm-5.3:free","result":"ok","ms":184220,"usd":0,"phase":2}
```

| Event | Level | More fields |
|---|---|---|
| `run.started` | info | `phase`, `budget`, `hours`, `sandbox` |
| `agent.finished` | info, warn | `who`, `role`, `model`, `result`, `ms`, `usd`, `phase` |
| `run.finished` | info, warn | `status`, `code`, `phase`, `jobs`, `usd` |
| `run.failed` | error | `message` |
| `office.request_failed` | warn, error | `requestId`, `code`, `status` |
| `office.request_broken` | warn | `requestId`, `message` |

It never holds prompts, answers, code or keys. Texts that look like a key are replaced with `[removed]`. The file is moved to `events.jsonl.1` at 5 MB, so both together stay near 10 MB.

## Useful questions

With [jq](https://jqlang.org), which models failed most often:

```sh
jq -r 'select(.event == "agent.finished" and .result != "ok") | .model' .proofcrew/events.jsonl | sort | uniq -c
```

The slowest jobs:

```sh
jq -r 'select(.event == "agent.finished") | [.ms, .who, .model] | @tsv' .proofcrew/events.jsonl | sort -rn | head
```

## Send it to your own tools

ProofCrew does not send logs anywhere. Point your log collector at `.proofcrew/events.jsonl`. Watch for `level` = `error`, and for `run.finished` with a `status` that is not `done`.

## Request ID

When the office shows an unexpected error, it also shows a request ID. Search for it:

```sh
grep "the-request-id" .proofcrew/log.txt .proofcrew/events.jsonl
```
