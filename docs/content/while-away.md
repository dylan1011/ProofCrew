---
title: Work while you are away
description: Prepare the computer for a long run, and continue after a restart.
---
## Before you leave

1. Set both limits, for example `--budget 10 --hours 8`.
2. Plug in the computer and leave the lid open. ProofCrew asks the system not to sleep, but a closed lid can still stop it.
3. In WSL2, also turn off sleep in the Windows settings.
4. Wait until the first task is finished. Then the sign-in, the model and the sandbox are proved to work.

Do not edit the project folder while the crew works.

## When you come back

```sh
proofcrew status
proofcrew report
```

| You see | Meaning | Do this |
|---|---|---|
| `running` | It still works | Nothing |
| `done` | All phases are finished | Read the report |
| `paused` | A limit was reached, or the AI cannot be used | Run the `proofcrew explain` command that `status` shows |
| `blocked` | The project's own tests still fail | Read [PC405](errors.md#pc405) |
| `interrupted` | The computer or the program stopped | Run `proofcrew start` |

## After a restart or a crash

The progress is saved after every step. The crew does not start by itself:

```sh
proofcrew start
```

## In a Codespace

A Codespace stops after 30 minutes without activity, and then the crew stops too. New text in the terminal counts as activity, so keep this running in the project folder:

```sh
proofcrew follow
```

It shows every new step, and one line at least every 4 minutes. You can also raise the limit to at most 4 hours in the Codespaces settings of GitHub, before you make the Codespace.

Your free hours for the month are used while it runs. Stop the Codespace when the crew is finished.

## When a model stops working

A night is too long to wait for you. When a model fails two times, or its sign-in or credit ends, the model of another group in your crew takes over the job. You see it in the log. If all groups use the same model, the crew must stop. So use at least two, see [Mix models](mix-models.md).

## News on your phone

You get a notification on the computer for every finished phase, incident and work log note. To get them on your phone too, use the free app [ntfy](https://ntfy.sh). Choose a long secret name in the app, then:

```sh
proofcrew build "your goal" --webhook https://ntfy.sh/your-long-secret-name
```

An address of a Slack or Discord channel works too. You can also set it in **Settings**. Only short news is sent, such as "Phase 2 of 5 is finished". Everybody who knows the name can read it, so choose one that nobody can guess.
