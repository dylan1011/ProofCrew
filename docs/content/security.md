---
title: Security
description: What agents can read and change, how the locked room works, and what it cannot do.
---
## In short

- ProofCrew never pushes, publishes or deploys. Only you do that.
- Agents work in a sandbox, a locked room. They can write only in the project and in a temporary folder.
- The code of your project runs without internet.
- The office listens only on your own computer, and each request needs a secret key.

## Who can do what

| | Write | Internet | Cannot read |
|---|---|---|---|
| Agents with Claude Code, or with any model service | Project folder and a temporary folder | Their commands: npm and PyPI package sites, and websites you add | Folders with secrets, sign-ins of other tools, and your saved key |
| Agents with a tool of their own, such as Codex, Cursor or one that you connected | Project folder, a temporary folder, and the sign-in folder of the tool | Open, because the tool needs its model | Your home folder, except the sign-in of this tool |
| Tests, code and preview of your project | Project folder and a temporary folder | None, only this computer | Your home folder |

On Linux and WSL2, the home folder looks empty in the room. Only programs, such as Node.js in `~/.nvm`, are put back. The places `/tmp`, `/run`, `/mnt` and `/media` are empty too, so nothing in the room can talk to Docker or to your desktop, or read the Windows disk.

On a Mac, folders with secrets and your personal folders are closed: Documents, Desktop, Downloads, Pictures, Movies, Music, mail, messages and the data of browsers. A personal folder that holds the project itself stays open.

To see that this works on your computer, run `proofcrew doctor`. It tries to break out of the room and shows each check.

Agents also do not get sign-ins from your terminal. Variables that look like a key, a token or a password are removed before an agent starts. Only the sign-in of its own model stays.

"Folders with secrets" are `.ssh`, `.aws`, `.azure`, `.gnupg`, `.kube`, `.docker`, `.config/gcloud`, `.config/gh`, `.proofcrew` and `.claude` in your home folder. Only Claude Code itself can read `.claude`, because its own files are there. Files with passwords, such as `.netrc`, `.npmrc` and `.git-credentials`, are blocked too. Agents that only read, such as the managers, cannot write at all.

Nobody can change the `.git` folder. Git hooks are switched off, so an agent cannot leave a program there that runs later.

## Risks that stay

Be honest with yourself about these points before you use it with important work:

- **Agents that run in Claude Code can still read many files.** This is the case for Claude Code and for all model services. Known places with secrets and your personal folders are blocked, but not every other folder.
- **On a Mac, the room blocks a list of known places**, not the complete home folder. It also uses the network of the Mac, so a product can reach other programs that listen on this computer.
- **A tool with open internet could send something out.** This is true for every agent tool that is not Claude Code. Connect only tools that you trust.
- **A web page can try to trick an agent** (prompt injection). The room limits the damage, but does not make it impossible.
- **New packages can be harmful.** Agents install packages from npm and PyPI. Read the list before you publish.

For private or important work, use a separate computer or a virtual machine.

## Never use --no-sandbox on your normal computer

Without the locked room, an agent can change every file that you can change. `--no-sandbox` is only for a container, a Codespace or a virtual machine. It cannot be set in the office, and ProofCrew then always asks before it builds.

## Protection of the office

| Attack | Protection |
|---|---|
| Another website sends requests | A secret key in a header, a check of the address, and a check of the origin |
| Somebody guesses the key | 192 random bits, compared in constant time, and after 10 wrong tries only one per second |
| A flood of requests | A limit for requests and for their size, and short time limits |
| Code inside a project name or a bug | Text is never used as code, and a strict content policy blocks other scripts |
| An error shows private details | Unexpected errors show only a number. The details stay in the log |

## Checks of the finished code

Two checks use no AI and can close the release gate:

- **Keys in the code.** Private keys, access keys of well-known services, passwords inside addresses, and values that look random next to a name such as `apiKey`. Earlier steps of git are searched too, because a push would show them. Such a key does not close the gate, but you must make a new one.
- **Packages with known security holes.** ProofCrew asks npm about the packages in the lock file. A critical hole closes the gate. Other package systems are not checked yet.

## Models and tools that you connect

- **Only in the terminal.** The office can choose a connection, but it cannot add one, change a command or show a key.
- **The key stays with ProofCrew.** A gateway on your computer adds it to each request. The agent gets only a password that works for one job, and the key is removed from every error message.
- **The key goes to one address.** Online addresses must use https. When a service sends the request to another address, it is refused. When you change the address, the saved key is deleted.
- **Your code goes there too.** The plan shows the address of every service that will get your prompts and code.
- **Commands are not shell lines**, and a tool can open only the sign-in folder that you named. Folders such as `.ssh` and `.aws` are refused.

## Access for your finished product

Keys and passwords from `proofcrew access` are saved in `~/.proofcrew/access`, outside of the project. The agents cannot open that folder, and they learn only the name of the variable. Only `proofcrew live` uses the values, after your yes, and the product then has internet. See [Give access to your systems](access.md).

## Your key

The OpenRouter key is saved in `~/.proofcrew/openrouter.key`, and keys of connected services in `~/.proofcrew/keys`. Only your user can read it, and the agents cannot. It is never written to a project, a log or the office. If a key was seen by somebody, delete it at [openrouter.ai/keys](https://openrouter.ai/keys) and run `proofcrew key` again.

Never paste a key into a goal, a ticket or the chat.
