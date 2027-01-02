# Goals

## Problem

People can ask an AI agent for a complete app. The result often looks finished and is not:

- The agent grades its own work.
- Parts of the request are forgotten without a word.
- The first version works, and the edge cases do not.
- The user must watch the terminal and answer questions.

## Users

- **A developer** who wants a tested first version and reads the code after that.
- **A person with an idea** who can use a terminal and wants to see the progress without reading code.

## What it must do

| Number | Requirement | Where |
|---|---|---|
| 1 | Work from one sentence, without questions during the build | `runner.js` |
| 2 | Continue after a stop, a crash or a limit | `state.js`, `runner.js` |
| 3 | Stop at a cost limit and a time limit | `runner.js`, `providers.js` |
| 4 | Accept a bug or a fix only with a proof | `runner.js` |
| 5 | Keep agents away from secrets and from the rest of the computer | `room.js`, `claude.js` |
| 6 | Work with different AI models and tools | `agents.js`, `gateway.js`, `connections.js` |
| 7 | Show the real state in a browser, on this computer only | `office.js`, `office.html` |
| 8 | Let the user choose how much is done | `stages.js` |
| 9 | Link every important wish to a task and a test | `trace.js` |
| 10 | Never push, publish or deploy | `git.js`, `claude.js` |

## Qualities

- **Honest:** the report also says what was switched off, not proved or not fixed.
- **Few parts:** the installed tool uses no other packages.
- **Private:** no server of ours, no account and no usage data.
- **Repeatable:** all tests run without a real AI and without cost.

## What it does not do

- It does not run in the cloud and has no accounts for teams.
- It does not deploy a product or take care of it alone.
- It does not replace a person who reads the code before real users depend on it.
- It cannot prove how a product behaves with thousands of real users.
