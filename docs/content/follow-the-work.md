---
title: Follow the work in the office
description: The work panel, the board and the rooms, how to open the office again, and how to read it on another screen.
---
The office shows the real state of the project. The office opens before the plan exists, so you can watch the research too. People walk only when something really happens: a task goes to a colleague, a bug is reported, or a meeting begins.

## Open it

Run this in the project folder. In any other folder, it opens the list of all projects:

```sh
proofcrew office
```

The link has a secret key in it. Do not share it. An old link stops working after the office closes, so run the command again.

## Beside the office: the work panel

| Part | What it tells you |
|---|---|
| Now | Who works on what at this moment, in one sentence |
| Needs you | Only what waits for you, with a button. For example a question about your database, or a plan that needs your yes |
| Limits | Phases built, money left and time left |
| Your product | A real picture of the product as it is today. Go back to see how it grew, or press **Try it** |
| Latest | The last events. The work log has all of them |

The first picture comes when phase 1 is built. A product without screens has no pictures.

## Office or board

**Office** is for watching. Rooms where people work are bright, and quiet rooms are darker. Point at a person to see the job and the task.

**Board** is for working. It shows the same project as cards:

| Column | Cards in it |
|---|---|
| To do | Tasks of later phases, new tickets, and bugs that could not be fixed |
| Building | Tasks that somebody builds now, and bugs under repair |
| Testing | Built tasks of this phase that are still under attack |
| Done | Tasks of finished phases, fixed bugs and closed tickets |

The cards move by themselves. Click a card to see more. Your browser remembers which view you like.

## What you can open

Press **Menu** for all sections.

| Click on | You see |
|---|---|
| Projects | Every project on this computer. You can begin a new one here |
| Plan | What will be built. If you asked for it, the plan waits here for your yes |
| Decisions | What was decided, why, and what was not chosen |
| Product | Try the product, and see pictures of its real screens |
| Changes | Every step in the code, and points you can go back to |
| Release gate | All checks, and why the product is ready or not |
| From wish to proof | Every important point with its test, and what each department finished |
| Risks | What can still go wrong. You can close a risk with your reason |
| Cost and control | Cost by team, work by model, and the limits |
| Rules | What nobody may do, and your rules for this project and for all projects |
| Report | The result in words, also as a file |
| Live app | Watch your app after you put it online |
| This computer | What is ready, which AI tools are here, and a test of your models |
| Chat and team | Who does what now. You can write, but you never have to |
| Final exam | Edith's questions and her grade |
| All sections | Everything on one page, also needs, comparison, code review, bugs, meetings, ideas and tickets |
| Settings | Look of the office, limits, and the AI of each group |

At the top you see the way to the release, from research to release. A green tick means that a station is finished. Click it to open its section.

Press `Ctrl+K`, or `Command+K` on a Mac, to find a section, a person or an action.

The rooms are doors too. The test lab opens the bugs, and the meeting room opens the meetings. Press `Esc` to go back to the office.

## Without a browser

```sh
proofcrew status
proofcrew worklog
```

## On a phone

The page fits a phone, with **Now**, **Office**, **Board**, **Chat** and **Menu** at the bottom. But the office listens only on the computer where it runs. Remote access from a phone is not part of this version.
