# Security design

An AI agent runs commands on the computer of the user. So the design treats every agent, and all code that agents write, as something that can make mistakes or can be tricked. Nobody outside has reviewed this design yet.

## What is protected

1. Files and secrets of the user outside of the project
2. The other git branches, and everything online
3. The money of the user
4. The truth of the result

## Dangers and defences

| Danger | Defence | Risk that stays |
|---|---|---|
| An agent reads keys | Locked room. Folders with secrets and personal folders are blocked. Sign-ins are removed from the environment | Agents in Claude Code can still read folders that are not on the list |
| Project code attacks the computer | Tests, checks and preview run in the locked room without internet | A mistake in the sandbox of the system |
| Code in the room talks to Docker, the desktop or ssh through a file socket | `/run`, `/tmp`, `/mnt` and `/media` are empty in the room. On a Mac the known sockets are blocked | On a Mac, a socket that is not on the list |
| A link leads ProofCrew itself to a private file | Files of agents are read only when they are real files inside their folder. The preview checks its socket before each use | |
| Git settings of an agent start a program, or git saves a secret | Hooks off, no variables of the terminal, inner projects are taken apart, `.env` and `.proofcrew` never go in | A filter in the own git settings of the user |
| A web page or a package gives orders to an agent | Managers cannot write. Agents have few rights and only listed sites | The room limits the damage, it does not stop the trick |
| An agent pushes or deploys | `git push` is refused, sign-ins are not visible | A tool with open internet can send project code out |
| An agent weakens a test | Attack tests are put back, and testers work in copies | Project tests can be weakened. The code review looks for it |
| An agent says that a bug is fixed | The runner runs all tests itself | A test can be a bad test |
| Builders work only for the exam | The exam is never in their prompts | |
| Another website talks to the office | Secret key in a header, check of address and origin, strict content policy | Somebody with the link and access to the computer |
| A key is saved in the project | Keys are typed only in the terminal and saved outside. A program looks for keys in the code | A form of key that the program does not know |
| The work costs too much | Cost limit, time limit, a limit for each job | Tools with their own plan do not report the cost |

## The locked room

```mermaid
flowchart LR
  subgraph Computer
    H[Home folder and secrets]
    subgraph Room[Locked room]
      P[Project folder]
      T[Temporary folder]
      X[Agent or project code]
    end
  end
  X --> P
  X --> T
  X -. blocked .-> H
  X -->|project code: none<br/>agents: listed sites| N([Internet])
```

- Linux uses bubblewrap and macOS uses Seatbelt. The rules for macOS are tested as text on Linux. `proofcrew doctor` tries them on a real Mac.
- Later rules win over earlier ones, so the code always closes first and then opens the few things that are needed. It is in `src/room.js`.
- `proofcrew doctor` tries to break out and shows every check.
- If the room cannot start, the work does not begin. It is never switched off silently.
- Only the terminal can switch it off. The office cannot.

## Keys

- A key is saved in a file that only the user can read. It is not in the keychain of the system yet.
- For connected services, a gateway on this computer adds the key. The agent gets a password that works for one job.
- Texts that look like a key are removed from logs and error messages.

## Report a problem

See [SECURITY.md](../../SECURITY.md). The user view of this topic is in the [user docs](../guide/security.md).
