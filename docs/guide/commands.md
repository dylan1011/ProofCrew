# Commands

Run the commands inside the project folder. Only the commands under "Setup and help" work everywhere.

## Build a project

### proofcrew build

Plan and build it in the background, without questions. Checks the computer and starts the crew in the background. You can close the terminal after the link to the office appears, and watch the research and the planning there. With `--ask`, the plan is made in the terminal and waits for your yes. Without the sandbox, it always shows the plan first and waits for your yes.

```sh
proofcrew build "A booking page for a hair salon" --ask --budget 5
```

Options: [`--ask`](options.md), [`--budget`](options.md), [`--hours`](options.md), [`--every`](options.md), [`--parallel`](options.md), [`--webhook`](options.md), [`--ai`](options.md), [`--plan-ai`](options.md), [`--build-ai`](options.md), [`--test-ai`](options.md), [`--review-ai`](options.md), [`--level`](options.md), [`--mode`](options.md), [`--step-ai`](options.md), [`--no-extras`](options.md), [`--no-kit`](options.md), [`--skip`](options.md), [`--with`](options.md), [`--tools`](options.md), [`--simple`](options.md), [`--no-panel`](options.md), [`--no-exam`](options.md), [`--brutal`](options.md), [`--allow-host`](options.md), [`--no-sandbox`](options.md)

### proofcrew plan

Only make the plan and show it. Nothing is built. The plan is saved, and you can change it or start it later. Planning uses the AI, so it can cost money.

```sh
proofcrew plan "A booking page for a hair salon"
```

Options: [`--budget`](options.md), [`--hours`](options.md), [`--every`](options.md), [`--parallel`](options.md), [`--webhook`](options.md), [`--ai`](options.md), [`--plan-ai`](options.md), [`--build-ai`](options.md), [`--test-ai`](options.md), [`--review-ai`](options.md), [`--level`](options.md), [`--mode`](options.md), [`--step-ai`](options.md), [`--no-extras`](options.md), [`--no-kit`](options.md), [`--skip`](options.md), [`--with`](options.md), [`--tools`](options.md), [`--simple`](options.md), [`--no-panel`](options.md), [`--no-exam`](options.md), [`--brutal`](options.md), [`--allow-host`](options.md), [`--no-sandbox`](options.md)

### proofcrew change

Change the plan before the build begins. Works only while the project waits for your yes. After that, use `proofcrew ticket`.

```sh
proofcrew change "Use SQLite and not PostgreSQL"
```

### proofcrew start

Begin a saved plan, or continue after a stop, a limit or a restart. New limits replace the old ones. `--accept` ignores the project tests that block the work, and the report lists them as ignored.

```sh
proofcrew start --budget 40
```

Options: [`--accept`](options.md), [`--budget`](options.md), [`--hours`](options.md), [`--every`](options.md), [`--parallel`](options.md), [`--webhook`](options.md), [`--ai`](options.md), [`--plan-ai`](options.md), [`--build-ai`](options.md), [`--test-ai`](options.md), [`--review-ai`](options.md), [`--level`](options.md), [`--mode`](options.md), [`--step-ai`](options.md), [`--no-extras`](options.md), [`--no-kit`](options.md), [`--skip`](options.md), [`--with`](options.md), [`--tools`](options.md), [`--simple`](options.md), [`--no-panel`](options.md), [`--no-exam`](options.md), [`--brutal`](options.md), [`--allow-host`](options.md), [`--no-sandbox`](options.md)

### proofcrew stop

Stop safely. Running agents are stopped and the progress is saved. A job that was not finished begins again after the next start.

```sh
proofcrew stop
```

### proofcrew office

Open the office screen. Prints a private link and opens it in your browser. Outside of a project, it opens the list of all your projects, and you can begin a new one there. The office closes itself after 30 minutes without use, when the crew is not working.

```sh
proofcrew office
```

### proofcrew status

What is happening now. Shows the phase, the bugs, the cost and who is working. When the crew stopped with a problem, it also shows the error code.

```sh
proofcrew status
```

### proofcrew follow

Show every new step in the terminal until the crew is finished. It only shows, so you can leave it with Ctrl+C at any time. In a Codespace, its output keeps the computer awake. The exit code is 1 when the crew stopped with a problem.

```sh
proofcrew follow
```

### proofcrew report

Result, bugs found and cost. The report is written after every phase and at the end of a run.

```sh
proofcrew report
```

### proofcrew trace

From wish to proof: every point with its test, and the open risks. Shows each requirement, danger and privacy rule with its number, the test that proves it, what each department finished, and what can still go wrong. Plain code makes it, so it costs nothing.

```sh
proofcrew trace
```

### proofcrew worklog

Notes by Ingrid, the Clerk, after every interval. Plain code writes these notes, so they are exact and cost nothing. Change the interval with `--every`.

```sh
proofcrew worklog
```

### proofcrew preview

Start the product in a safe copy and open it. The product runs in a throwaway copy in the locked room, so it has no internet and cannot change your project. What you enter there is gone when you stop it with Ctrl+C. It works for products with a web page.

```sh
proofcrew preview
```

### proofcrew access

Give the crew what only you can give: answers, keys, databases. The plan lists it. Answers go to the crew. Keys and passwords stay hidden while you type, are saved outside of the project, and no AI ever sees them. Until then, the crew works with stand-ins. `--change` asks for everything again, and `--remove` deletes the saved keys.

```sh
proofcrew access
```

Options: [`--change`](options.md), [`--remove`](options.md)

### proofcrew live

Start the product with internet and your real access. Uses the keys from `proofcrew access`. It asks for your yes, because code that an AI wrote can then change data in the systems that you connected. Use test accounts.

```sh
proofcrew live
```

### proofcrew changes

Every step of the crew, or the changes of one step. Without a number, it lists the last steps, newest first. With a number from that list, it shows what was changed. Nothing is written.

```sh
proofcrew changes 1
```

### proofcrew checkpoints

Points that you can go back to. A checkpoint is saved after every phase, ticket and finishing step. The last 60 are kept.

```sh
proofcrew checkpoints
```

### proofcrew back

Go back to a checkpoint. Puts the code and the progress back together. Nothing is thrown away: the newer code stays on its own branch, and its name is shown. The money that was spent stays counted. Stop the crew first.

```sh
proofcrew back 3
```

### proofcrew log

The full log. Every step with its time. Read the last lines first when something is wrong.

```sh
proofcrew log
```

## Talk with the crew

### proofcrew say

Write in the chat. Marcus answers while the crew goes on. A wish becomes a rule for everybody. Each message is one AI job.

```sh
proofcrew say "Prices are always in euros"
```

### proofcrew ticket

Report a problem or ask for a change. Tickets are done after the phases. This also works when the project is finished: write the ticket, then run `proofcrew start`.

```sh
proofcrew ticket "The date is wrong after midnight"
```

### proofcrew rules

Show or add a rule for all your projects. House rules are saved in `~/.proofcrew/rules.md`. Every agent gets them in every project. For one project, use `AGENTS.md` in the project or `proofcrew say`.

```sh
proofcrew rules "Write all texts for users in simple English"
```

### proofcrew good

Say that the finished product is good. ProofCrew remembers it on this computer. It does not change the product.

```sh
proofcrew good "The table is easy to read"
```

### proofcrew bad

Say what is not good, so the next products avoid it. The UI judge looks for it in all later projects. To repair it in this project, use `proofcrew ticket`.

```sh
proofcrew bad "Too many colors on one page"
```

### proofcrew lessons

Show what the crew learned from its mistakes, or remove one rule. A mistake that comes back in three projects becomes a short rule for the developers. Plain code counts, and the words of the rules are fixed. With the name of a rule, it is removed and does not come back.

```sh
proofcrew lessons "dead button"
```

## Watch a live app

### proofcrew watch

Check a live app every 30 seconds. After three failed checks in a row, an incident opens and Clara looks for the cause one time. `proofcrew watch stop` ends it. With `--log`, five new error lines between two checks also count as a failed check.

```sh
proofcrew watch http://localhost:3000/health --log app.log
```

Options: [`--log`](options.md)

## Setup and help

### proofcrew setup

Guided setup: computer, AI, key and a small test. Asks one question at a time and shows every command before it runs. You can start it again at any time. In a Codespace or container where the locked room cannot start, it asks if you want to work without it.

```sh
proofcrew setup
```

### proofcrew doctor

Check this computer. Lists the AI tools that you can use, the crew for new projects, and every problem. The exit code is 1 when there is a problem.

```sh
proofcrew doctor
```

### proofcrew connect

Connect any other AI model or agent tool. Without a name, it shows what is connected and what needs only a name. A known name such as `openai` or `opencode` fills in the rest. For everything else, give `--url` for a model service or `--command` for an agent tool. It asks for what is missing. The key is tried before it is saved. With `--remove`, the connection and its key are deleted from this computer.

```sh
proofcrew connect my-model --url https://api.example.com/v1 --model my-model-1
```

Options: [`--url`](options.md), [`--model`](options.md), [`--format`](options.md), [`--key-header`](options.md), [`--no-key`](options.md), [`--context`](options.md), [`--price`](options.md), [`--command`](options.md), [`--stdin`](options.md), [`--folder`](options.md), [`--pass-env`](options.md), [`--title`](options.md), [`--remove`](options.md)

### proofcrew key

Save your OpenRouter key on this computer, or the key of a connected service. With a name, it changes the key of a service that you connected. The key stays hidden while you paste it. It is checked with OpenRouter before it is saved. A script can send the key through the standard input.

```sh
proofcrew key
```

### proofcrew try

Give your models tiny jobs, to see if they are good enough. Free models get one job, because their requests are limited. Other models get three. Plain code checks the result. The exit code is 1 when a job failed.

```sh
proofcrew try --ai ollama:qwen3.8:27b
```

Options: [`--ai`](options.md), [`--plan-ai`](options.md), [`--build-ai`](options.md), [`--test-ai`](options.md), [`--review-ai`](options.md), [`--no-sandbox`](options.md)

### proofcrew docs

Open these docs. They also work offline. Writes the docs to `~/.proofcrew/docs.html` and opens the file.

```sh
proofcrew docs
```

### proofcrew update

Install the newest version. Shows what is new and asks for your yes. It does not work while a crew is working. The file is checked, and the old version comes back when the new one does not start. Your projects, keys and settings stay. `off` stops the daily look of the office for a new version, and `on` starts it again.

```sh
proofcrew update
```

Options: [`--yes`](options.md)

### proofcrew explain

Explain an error code, for example PC301. Shows the cause and what to do, without internet.

```sh
proofcrew explain PC301
```

### proofcrew support

Write a file for support, without your code and without keys. The file has versions, settings, error codes and the last 200 events. It has no code, goal, chat or plan. Nothing is sent. You decide who gets it.

```sh
proofcrew support
```

### proofcrew skill

Add the /proofcrew command to Claude Code. Copies one file to `~/.claude/skills/proofcrew`. To remove it, delete that folder.

```sh
proofcrew skill
```

## Exit codes

For scripts:

| Code | Meaning |
|---|---|
| `0` | Everything worked |
| `1` | The check found a problem, a limit was reached, or something unexpected happened |
| `2` | A wrong command, option or value |
| `3` | The computer or the AI is not ready |
| `4` | The project or git is in another state than expected |
