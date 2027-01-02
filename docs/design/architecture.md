# Architecture

## The programs

ProofCrew has no central server. Everything runs on one computer as separate processes.

```mermaid
flowchart TB
  U([User]) --> CLI[Terminal command<br/>cli.js]
  U --> BR[Browser]
  BR <-->|secret key, this computer only| OF[Office server<br/>office.js]
  CLI -->|starts| RUN[Runner<br/>runner.js]
  OF -->|requests as files| ST[(State in .proofcrew)]
  RUN <--> ST
  OF --> ST
  RUN -->|one process for each job| AG[Agents]
  AG -->|in the locked room| PR[(Project folder<br/>or a copy of it)]
  RUN -->|runs tests in the locked room| PR
  RUN --> GIT[(Git branch<br/>proofcrew/build)]
  AG --> GW[Gateway<br/>gateway.js]
  GW --> AI([AI service])
  AG --> AI
```

| Program | Job | Lives |
|---|---|---|
| Terminal command | Checks the input, starts the other programs, prints results | Seconds |
| Runner | Leads one project from plan to report | Until the work ends |
| Office server | Shows the state, takes requests | Until it is not used for 30 minutes |
| Agent | Does one job and returns one report | Minutes |
| Gateway | Translates for services with another language, adds the key, counts the cost | One job |
| Watcher | Asks a live app every 30 seconds if it works | Until the user stops it |

The runner and the office are separate, so the office can be closed while the work goes on.

## The modules

| Group | Files | Job |
|---|---|---|
| Lead the work | `runner.js` | Phases, tests, fixes, meetings, release |
| Rules in plain code | `quality.js`, `capabilities.js`, `trace.js`, `risks.js`, `stages.js`, `safety.js` | What a complete plan and a finished product need |
| Agents | `teams.js`, `prompts.js`, `agents.js`, `claude.js` | Who exists, their instructions, how a job is started and its report is checked |
| AI services | `crew.js`, `providers.js`, `connections.js`, `catalog.js`, `gateway.js`, `connect.js` | Which model works for whom, prices, keys, translation |
| Quality without AI | `design.js`, `selfcheck.js`, `lessons.js`, `tips.js`, `brains.js` | Design kit, code check, learned rules, advice, model for each step |
| Protection | `room.js`, `exec.js`, `guard.js`, `access.js` | Locked room, check of requests, answers and secrets of the user |
| Memory | `files.js`, `state.js`, `git.js`, `checkpoints.js`, `projects.js`, `settings.js` | State, code history, points to go back to |
| Screen | `office.js`, `office.html`, `scene.js`, `pictures.js`, `preview.js` | Office, floor, pictures of the product, safe preview |
| Help and health | `errors.js`, `logger.js`, `http.js`, `env.js`, `setup.js`, `support.js`, `watch.js`, `tell.js` | Error codes, logs, network calls, setup, news |

## The way of a project

```mermaid
stateDiagram-v2
  [*] --> planning
  planning --> planned: the user wants to read the plan
  planning --> starting: no question asked
  planned --> starting: yes
  starting --> running
  running --> done: all phases are finished
  running --> paused: limit or AI problem
  running --> blocked: project tests stay broken
  running --> stopped: by the user
  paused --> starting
  blocked --> starting
  stopped --> starting
  done --> starting: new ticket
```

If the runner disappears without a final state, for example after a restart, the office shows "interrupted". The next start continues at the last saved step.

## One phase

```mermaid
sequenceDiagram
  participant R as Runner
  participant D as Developer agent
  participant U as User lab
  participant T as Tester agents
  participant M as Medic agent
  loop every task
    R->>D: task, plan, rules, notes of colleagues
    D-->>R: report
    R->>R: run all tests, commit
  end
  R->>R: look for a test for every numbered point
  R->>U: use the product in a copy
  U-->>R: problems, at most 4 are built now
  par up to 3 at the same time
    R->>T: attack it in your own copy
    T-->>R: test files that show bugs
  end
  R->>R: run each new test two times on the real project
  loop until all tests pass, or 3 tries
    R->>M: failing tests
    M-->>R: report
    R->>R: run all tests again
  end
```

After three tries without success, small bugs go into the report. A serious problem goes to a meeting of the managers, and then there are three more tries. If the tests of the project itself still fail, the work stops, because nothing should be built on a broken base.

## One job of an agent

1. The runner checks the limits and keeps a part of the money for this job. A small part always stays free, so the user gets an answer in the chat.
2. It writes the prompt: idea, plan of this phase, rules, notes and the task.
3. It starts the tool as a new process in the locked room.
4. The answer must fit a JSON schema. If not, the job is tried again.
5. Changes at forbidden places, such as attack tests, are put back. Commits by the agent are undone.
6. The cost is added to the project, and the state is saved.

At a usage limit the runner waits. When a model cannot be used, another group's model can do the job. After three failures in a row the work pauses.

## Agents who work at the same time

Testers and reviewers always get their own copy of the project. Developers do too when the plan marks tasks as independent. Their changes come back as patches. If two patches do not fit, the second task is done again on top of the first one.

## What is hard about this design

- `runner.js` has more than 1,100 lines and does too much. It should be split, see the [roadmap](roadmap.md).
- `office.html` holds page, style and script in one file. That makes it safe to serve, but harder to read.
- One runner leads one project. Many projects at the same time are many processes.
