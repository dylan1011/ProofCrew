---
title: Fix a problem
description: Begin with one command, then find your problem in the list.
---
## Begin here

```sh
proofcrew doctor
```

It lists what is missing and how to fix it. If you have a code such as `PC202`, read [Error codes](errors.md) or run `proofcrew explain PC202`.

## Setup

### Command not found: proofcrew

Open a new terminal. If it still does not work, [install the command](install.md#step-1-install) again.

### The sandbox is not ready

On Linux and WSL2, two programs are missing:

```sh
sudo apt install bubblewrap socat
```

If it says that bubblewrap cannot start, your system blocks it. Ubuntu 24.04 and newer do this by default. The [sandbox page of Claude Code](https://code.claude.com/docs/en/sandboxing) shows the profile that allows it. In a Codespace, a container or a virtual machine, you can add `--no-sandbox`. Do not do that on your normal computer.

### Doctor asks for an OpenRouter key, but I use another AI

`doctor` checks the default crew. [Change the default](choose-ai.md#make-it-the-default), or ignore this line and always use `--ai`.

## AI models

### The model is not reliable enough

`proofcrew try` says this when a job failed. Choose a stronger model. For Ollama, first check that the context length is 64k.

### The Ollama model forgets things or gives bad results

The context is probably too small. Set 64k in the Ollama settings, restart Ollama, and run `proofcrew try` again. Also use `--parallel 1`.

### Ollama does not answer

Start the Ollama app, or run `ollama serve` in another terminal. In WSL2, Ollama must run inside WSL2 too, or `OLLAMA_HOST` must have the address of Windows.

### The AI model is at its usage limit

You can leave it. The crew waits and goes on by itself. To go on now, choose another model in **Settings**.

## During the work

### It looks as if nothing happens

One job can take many minutes, with a local model much longer. `proofcrew status` shows who is working. The last lines of `proofcrew log` show the time of the last step. An agent is stopped after 60 minutes, or 3 hours with Ollama.

### The office does not open

Run `proofcrew office` again and use the new link. In a Codespace, open the link in the browser where you are signed in to GitHub.

### It stopped at a limit

Everything is saved. Continue with a higher limit:

```sh
proofcrew start --budget 30 --hours 12
```

## The result

### NOT ready for release

Open the **Release gate** to see the reason. Give the crew an idea, and it tries again:

```sh
proofcrew ticket "Save all times in UTC"
proofcrew start
```

### There are no pictures of the screens

Install Chrome, Chromium or Edge. In WSL2, the browser must be inside Linux. If one is there but was not found, set `PROOFCREW_BROWSER` to its path.

### The app does not start

Use the command from `proofcrew report`. Install the packages of the project first if the command needs them.

## Still not solved?

[Get help](get-help.md) shows what to collect.
