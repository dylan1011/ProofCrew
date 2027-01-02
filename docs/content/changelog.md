---
title: Changelog
description: What changed in each version.
---
## Not released yet

Better products for the same work, and more control over the models.

- **A design kit.** New products with screens start with finished colors, buttons, forms, tables and states, in one of four styles. See [Good screens](screens.md).
- **A UI judge that can stop the release.** It looks at real pictures next to a finished example and answers ten fixed questions. An answer without a picture does not count.
- **A code check without AI.** It finds dead buttons, own colors, unfinished work, repeated code and unused files. The developers run it themselves before they finish.
- **More features in Basic and Standard.** The plan shows them, and you can take them out. `--no-extras` leaves them away.
- **A model for each step**, with the choices `fast`, `balanced`, `best` and `own`, and `--step-ai` for a single step. See [Mix models](mix-models.md).
- **Tips before the start**, from your goal, your computer and your last projects. They cost nothing.
- **Honest cost.** The office and the report say if the number is real money or an estimate for your subscription.
- **Shorter jobs.** Each person gets only the part of the plan and the design that the job needs.
- **The crew learns.** A mistake that comes back in three projects becomes a rule. `proofcrew good` and `proofcrew bad` remember your opinion.
- **A stricter final exam.** It always asks about the empty state, a wrong input, the phone and saved work. A "pass" without a proof does not count.
- **One command for updates.** `proofcrew update` installs the newest version, and the old one comes back if something fails. See [Update or remove](update-and-remove.md).
- **"Show me the plan first" is on** in the form for a new project.

## 0.21.0

31 December 2026

The second part, safety, was attacked and repaired: the locked room, keys and git. The first real projects on a Mac also showed some mistakes.

- **The room on Linux has no doors to other programs.** Docker, the desktop, the ssh keys, files of other programs in `/tmp` and the Windows disk of WSL2 are not there any more. The user `root` of a container loses its special rights.
- **The room on a Mac closes your personal folders**, such as Documents, Pictures and the data of your browser, except when the project is inside. It also blocks programs that could start something outside.
- **`proofcrew doctor` tries to break out of the room** on your computer, and shows each check.
- **Agents do not get your sign-ins from the terminal.** Variables such as `GITHUB_TOKEN`, `AWS_SECRET_ACCESS_KEY` or `DATABASE_URL` are removed first.
- **Git never saves `.env` or the folder `.proofcrew`**, also when a `.gitignore` of an agent asks for it. A git project that an agent makes inside your project keeps its files.
- **More kinds of keys are found**, also in large files and in earlier steps that were changed later. The report says how to push without the old steps.
- **Links are not followed.** An agent cannot lead ProofCrew to a private file with a link. New code: [PC320](errors.md#pc320).
- **Two products can run at the same time.** On a Mac, the second one stopped with "Port 4300 is already in use".
- **An honest report.** Departments and risks that nobody checked are called "Not checked". The working time is shown, and a product without packages is not called "could not be checked".
- **Better folder names** for projects from the office, for example `expense-list`. After a start, the form for a new project goes back to your usual level.

## 0.20.0

31 December 2026

The first part of the program, the base, was attacked and repaired: saved progress, locks, settings and logs.

- Two crews can never start in the same project, also when both are started in the same moment.
- A running crew is recognized after the clock of the computer moved, for example in WSL2 after a sleep.
- A power cut or a full disk leaves the last saved progress complete. The new code [PC318](errors.md#pc318) says what to do.
- A damaged project is shown in the list, and `proofcrew back` repairs it from the last good point.
- Keys and control signs are taken out of the text log too, and normal words such as "risk-analysis" stay.
- Only your user can read the folder `.proofcrew`.
- A message in the chat or a ticket cannot get lost or be used two times after a crash.
- Marcus answers in the chat while an agent works. Before, one job could hold all the money, and he had to wait for its end.
- One old default setting does not throw away the others any more.
- A typing mistake in the name of a `PROOFCREW_` variable is found at the start.

## 0.19.0

30 December 2026

- **A work panel beside the office.** It says who does what now, what needs you, what is left of your limits, and what happened last. It replaces the dark screens in the reception.
- **You see the product grow.** Plain code takes real pictures after every phase, also without the User lab. **Try it** starts the product from the same place.
- **Two views.** **Office** is for watching. **Board** shows tasks, bugs and tickets in To do, Building, Testing and Done.
- **New departments.** Product, Architecture, Design, and Security and privacy work before the first line of code. Eight new people join: Sofia, Anton, Yara, Paul, Tessa, Arun, Greta and Luis. The last three come only when the plan needs them.
- **From wish to proof.** Every important wish, danger and privacy rule has a number, a task and a test, and plain code looks for it: `proofcrew trace`. See [From wish to proof](proof.md).
- **Handovers, decisions and risks.** Each department must finish its part. Big decisions keep their reason, also in `docs/DECISIONS.md` of your product. A risk stays open until there is a proof or you close it.
- **Three new stages:** `product`, `architecture` and `threats`. Complete and Enterprise need about four more AI jobs before the plan. Standard has only the security plan.
- **A finer look.** The same colors, with clearer text sizes, more space, lighter borders, and one style for buttons, fields, tables and tags.
- **A calmer floor.** Quiet rooms are darker, job titles show only when you point at a person, and names no longer lie on signs.
- **Documents for developers** in `docs/design`: architecture, data, security, testing, decisions and roadmap. The user docs can be read on GitHub in `docs/guide`.
- On a phone, the bottom menu is now Now, Office, Board, Chat and Menu.

## 0.18.0

30 December 2026

- **Four levels and ten stages.** Choose Basic, Standard, Complete or Enterprise, and switch every stage on or off, with `--level`, `--with` and `--skip` or in the office. You see how many AI jobs your choice needs.
- **Parts of a professional system.** The plan must answer a list of parts, from roles and backups to dashboards and an admin area. Plain code sends an incomplete plan back.
- **Six new people.** Ines, Ravi and Hanna build accounts, connections and the admin area. Nadia and Mateo take care of monitoring and delivery. Noor attacks backups and saved data.
- **Files for other tools**, such as Prometheus, Grafana, Docker and CI. Plain code finds missing files and dashboards with numbers that do not exist. Name your own tools with `--tools`.
- **Access to your systems.** The crew asks for what only you can give. Keys stay hidden, outside of the project, and no AI sees them: `proofcrew access` and `proofcrew live`.
- The free test team now uses `prime-intellect/intellect-4:free`, because its old model was mostly not available.

## 0.17.0

29 December 2026

- **Connect any AI.** `proofcrew connect` adds every model service that speaks like OpenAI or Anthropic, and every agent tool that runs in a terminal. 21 services and 12 tools need only a name.
- A gateway on your computer translates, counts the cost and keeps the key away from the agents.
- The office shows your connections in **Settings** and **This computer**, and warns when a cost is not counted.
- The locked room can now start programs in `~/.local/bin` that are only links to another folder.

## 0.16.0

29 December 2026

- A new look for the office, the same as the website. The green tick is stamped only on things that are proved or finished.
- The way to the release is on the wall of the office: research, plan, build, compare, clean up, exam, release. Click a station to open it.
- **Find** opens every section, person and action. Press Ctrl+K, or Command+K on a Mac.
- New in the office: **This computer** checks what is ready and tests your models. **Rules** also keeps rules for all projects. **Report** shows the result. **Live app** starts and stops the watcher.
- When failing project tests stop the crew, you can tell it in the office to go on without them.
- On a phone, tables are lists that you can read without moving sideways.

## 0.15.0

29 December 2026

- Files to download for every system: `.exe` for Windows, an app for the Mac, `.deb` for Ubuntu and Debian, and `.tgz` for all others. The website finds the right one for your computer.
- The Windows program prepares WSL2, installs ProofCrew inside it, and opens the office from the Start menu.
- `proofcrew setup` uses `sudo` for npm when the folder of npm belongs to the system.

## 0.14.0

28 December 2026

- `proofcrew setup` guides you through the computer, the AI, the key and a small test.
- A new website with its own warm look and an interactive tutorial. The docs use the same colors.
- `proofcrew follow` shows every new step in the terminal, and keeps a Codespace awake.
- In a Codespace or container without a locked room, projects can now begin in the office too, after you agreed in the setup. The plan always waits for your yes there.

## 0.13.0

28 December 2026

We attacked our own tool, compared it with professional ones, and repaired what we found.

**Repaired**

- Code of a project could read private files in your home folder. On Linux, the home folder is now hidden.
- The saved key was not hidden when `PROOFCREW_HOME` was another folder.
- The office stayed empty in GitHub Codespaces.
- The terminal accepted limits without sense, such as a note every 0.0001 minutes.
- `proofcrew support` failed when the project was damaged.
- One model that stopped working stopped the whole night. Now another one takes over.
- Large plans were sent in full with every job. Other phases are now sent in short form, which saves money.

**New**

- Begin a project in the office, without the terminal. Watch the research, read the plan, change it, and say yes.
- [Try the product](try-the-product.md) in a safe copy, and see pictures of its real screens. The reviewers get them too.
- [See every change and go back](go-back.md) to a checkpoint.
- [Rules](rules.md) for all projects, and `AGENTS.md`.
- A check for keys in the code and for packages with security holes. It can close the release gate.
- One command to install, from the download page.
- News on your phone with ntfy, Slack or Discord.
- `proofcrew doctor` warns about a full disk, little memory and a missing browser.

## 0.12.0

28 December 2026

**A finished product, not a basic app**

- The crew studies professional products first, and finds out which features people expect.
- Every plan must answer eight areas, from security to the future. Plain code sends an incomplete plan back.
- The finished product is compared with professional ones, and important gaps are built.
- A different model reviews the code, and careless AI work is removed.
- The complete test lab works in the last phase.
- You get a README, a user guide, a guide for running it and a guide for developers.
- `--simple` builds only what you asked for, like before.

**New**

- These docs, in the office under **Help**, with `proofcrew docs`, and as a website.
- Every error has a code. `proofcrew explain` shows the cause and the solution.
- `proofcrew support` writes a file for support without code and without keys.
- A JSON event log with a run ID, see [Logs and monitoring](monitoring.md).
- `proofcrew --version`.
- The office works in GitHub Codespaces. Not yet tested on a real one.

**Safer**

- Variables of the environment are checked at the start.
- Calls to OpenRouter and Ollama are tried again with growing pauses, and a service that is down is left alone for a while.
- The office has a limit for requests, checks the origin and the form of each request, and does not show details of unexpected errors.

**Changed**

- Exit codes are now 1 to 4 and not always 1. Check your scripts.
- Unknown requests to the office get exact status codes, for example 404 for a project that is not on the list.

## 0.11.0

- Each group can use its own AI tool and model: OpenRouter, Ollama, Claude Code, Antigravity, Cortex Code, Codex and Cursor.
- The free crew is the default.
- Developers leave notes and decisions for the next person.
- **Cost and control** shows the work of each model.

## Update from an older version

Projects from 0.2 and newer continue. Projects from 0.1 must be planned again, see [PC302](errors.md#pc302).
