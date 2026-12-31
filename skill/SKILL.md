---
name: proofcrew
description: Hand a whole project to ProofCrew, which plans, builds, attacks and fixes it in the background on this computer. Use when the user types /proofcrew or asks to build a complete project while they are away.
---

ProofCrew is a separate command line program named `proofcrew`. You start it and report on it. You do not build the project yourself.

1. Make sure the current folder is the right one. A new project needs its own empty folder.
2. Run `proofcrew doctor`. If it lists a problem, show it to the user and stop.
3. Tell the user that it works alone, with a limit of about $20 (estimate) and 12 hours, and that it never deploys. If the user already asked you to build, do not ask again. Use other limits if the user named them.
4. Run `proofcrew build "<the user's idea in their own words>"`.  By default it builds a complete product. Add `--level basic` or `--level standard` if the user wants something small, and `--level enterprise` only if they ask for it. It plans for a few minutes and then works in the background. If the user wants to see the plan first, run `proofcrew plan "<idea>"`, show it, and run `proofcrew start` after a yes.
5. Give the user the office link and tell them to keep the computer on.

When the user asks about progress, run `proofcrew status`. When it is finished, run `proofcrew report` and explain it in plain words. If it says "NOT ready for release", say that first.
If the user has a wish or a question for the team, run `proofcrew say "<their words>"`. For a problem or a change, run `proofcrew ticket "<text>"`.
Never use `--no-sandbox` or `--accept` unless the user asks for it.
Do not edit files in the project folder while the crew is running.
